import { BadRequestException, ConflictException, Inject, Injectable, Logger } from '@nestjs/common';
import { APP_ENV } from '../../config/app-env.module';
import { AppEnv } from '../../config/env.validation';
import { roleTakenMessage } from '../../common/role-labels';
import { PrismaService } from '../../prisma/prisma.service';
import { SMS_PROVIDER, SmsProvider } from '../../sms/sms-provider';
import { otpMessage } from '../../telegram/otp-messages';
import { TELEGRAM_API, TelegramApi } from '../../telegram/telegram-api';
import { hashLinkToken } from '../../telegram/telegram.service';
import { randomBytes } from 'crypto';
import { logEvent } from '../../common/log';
import { consumeDailyOtpQuota } from '../../security/otp-daily-limit';
import { generateOtp, generateResetToken, hashOtp, hashResetToken, safeEqualHex } from './otp';

const logger = new Logger('PhoneOtp');
const INVALID_CODE = "Kod noto'g'ri yoki muddati o'tgan. Yangi kod so'rang";
export const OTP_REQUIRED_MESSAGE = "Telefon raqam SMS kod bilan tasdiqlanmagan. Avval «Kodni yuborish» orqali raqamni tasdiqlang";

/** Ro'yxatdan o'tishda telefonni SMS kod bilan tasdiqlash (akkaunt hali yo'q, shuning uchun raqam bo'yicha) */
@Injectable()
export class PhoneOtpService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    @Inject(TELEGRAM_API) private readonly tg: TelegramApi | null,
  ) {}

  /**
   * Kod yuboriladi. Raqam allaqachon ro'yxatdan o'tgan bo'lsa 409 (ro'yxatdan o'tishning o'zi ham shunday javob beradi).
   *
   * SMS_PROVIDER=telegram (bepul): kod Telegram bot orqali yetkaziladi.
   *  - raqam shu chatga avval tasdiqlangan bo'lsa kod darhol botdan keladi (delivery='telegram');
   *  - aks holda kod yaratilmaydi: javobda `botUrl` (?start=otp_<linkToken>) qaytadi, foydalanuvchi botda raqamini
   *    yuborgach (request_contact) kod chatga keladi (delivery='telegram_link'). Kod production'da API javobida hech qachon qaytmaydi.
   */
  async send(phone: string) {
    const existing = await this.prisma.user.findUnique({ where: { phone }, select: { role: true } });
    if (existing) throw new ConflictException(roleTakenMessage(existing.role));
    await consumeDailyOtpQuota(this.prisma, phone, this.env.OTP_DAILY_LIMIT); // sutkasiga ko'pi bilan OTP_DAILY_LIMIT (3) ta kod

    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.env.OTP_TTL_SECONDS * 1000);
    const base = {
      message: 'Tasdiqlash kodi yuborildi',
      expiresInSeconds: this.env.OTP_TTL_SECONDS,
      resendAfterSeconds: this.env.OTP_RESEND_COOLDOWN_SECONDS,
      otpLength: this.env.OTP_LENGTH,
    };
    const cleanup = this.prisma.phoneVerification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 3_600_000) } } });
    const closeOld = this.prisma.phoneVerification.updateMany({ where: { phone, usedAt: null }, data: { usedAt: now } }); // bir vaqtda bitta kod

    if (this.sms.name === 'telegram' && this.tg) {
      const linkToken = randomBytes(24).toString('base64url'); // 32 belgi, start parametriga sig'adi
      const botUrl = `https://t.me/${this.env.TELEGRAM_BOT_USERNAME}?start=otp_${linkToken}`;
      const knownChat = (await this.prisma.phoneVerification.findFirst({ where: { phone, chatVerified: true, chatId: { not: null } }, orderBy: { createdAt: 'desc' }, select: { chatId: true } }))?.chatId ?? null;
      const code = knownChat ? generateOtp(this.env.OTP_LENGTH) : null;
      // Chat hali ulanmagan: kod botda yaratiladi; shu paytgacha hech qanday kod mos kelmaydi (tasodifiy xesh)
      const codeHash = hashOtp(this.env.JWT_SECRET, phone, code ?? randomBytes(16).toString('hex'));
      await this.prisma.$transaction([
        closeOld,
        this.prisma.phoneVerification.create({ data: { phone, codeHash, expiresAt, linkTokenHash: hashLinkToken(linkToken), ...(knownChat ? { chatId: knownChat, chatVerified: true, codeIssuedAt: now } : {}) } }),
        cleanup,
      ]);
      if (knownChat && code) {
        try {
          await this.tg.sendMessage(knownChat, otpMessage(code, this.env.OTP_TTL_SECONDS));
          return { ...base, delivery: 'telegram' as const, botUrl };
        } catch (e) {
          logger.warn(`Telegram kodi yetkazilmadi (${phone.slice(0, 7)}***): ${(e as Error).message}`); // bot bloklangan bo'lishi mumkin: havola orqali qayta ulanadi
        }
      }
      return { ...base, message: 'Kodni olish uchun Telegram botni oching', delivery: 'telegram_link' as const, botUrl };
    }

    // Simulyatsiya (faqat demo/test): kod hech qayerga yuborilmaydi
    const code = generateOtp(this.env.OTP_LENGTH);
    await this.prisma.$transaction([closeOld, this.prisma.phoneVerification.create({ data: { phone, codeHash: hashOtp(this.env.JWT_SECRET, phone, code), expiresAt } }), cleanup]);
    void this.sms
      .send(phone, `AgrarGo: ro'yxatdan o'tish kodi ${code}. Hech kimga bermang. ${Math.round(this.env.OTP_TTL_SECONDS / 60)} daqiqa amal qiladi.`)
      .catch((e: Error) => { logger.error(`Kod yuborilmadi (${phone.slice(0, 7)}***): ${e.message}`); logEvent('sms', 'send_failed', { phone: `${phone.slice(0, 7)}***`, error: e.message.slice(0, 160) }, 'error'); });
    // devCode FAQAT production bo'lmaganda (development/test). Production'da SMS_ALLOW_SIMULATION bilan ham hech qachon.
    return this.env.NODE_ENV !== 'production' ? { ...base, delivery: 'simulated' as const, simulated: true, devCode: code } : { ...base, delivery: 'simulated' as const };
  }

  /** Kodni tasdiqlaydi va bir martalik otpToken beradi (ro'yxatdan o'tish so'roviga qo'shiladi) */
  async verify(phone: string, code: string) {
    const expected = hashOtp(this.env.JWT_SECRET, phone, code);
    const now = new Date();
    const row = await this.prisma.phoneVerification.findFirst({
      where: { phone, usedAt: null, verifiedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    if (!row) throw new BadRequestException(INVALID_CODE);
    // Urinish solishtirishdan oldin atomik band qilinadi (parallel so'rovlar bilan ham OTP_MAX_ATTEMPTS dan ortiq taxmin yo'q)
    const slot = await this.prisma.phoneVerification.updateMany({
      where: { id: row.id, usedAt: null, verifiedAt: null, attempts: { lt: this.env.OTP_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    if (slot.count === 0 || !safeEqualHex(row.codeHash, expected)) throw new BadRequestException(INVALID_CODE);

    const otpToken = generateResetToken();
    const ttl = this.env.RESET_TOKEN_TTL_SECONDS;
    const ok = await this.prisma.phoneVerification.updateMany({
      where: { id: row.id, usedAt: null, verifiedAt: null, expiresAt: { gt: new Date() } },
      data: { verifiedAt: new Date(), tokenHash: hashResetToken(otpToken), tokenExpiresAt: new Date(Date.now() + ttl * 1000) },
    });
    if (ok.count === 0) throw new BadRequestException(INVALID_CODE);
    return { verified: true, otpToken, expiresInSeconds: ttl };
  }

  /** Token shu raqam uchun tasdiqlangan va hali ishlatilmaganmi (ishlatmasdan tekshiradi) */
  async isValid(phone: string, otpToken: string | undefined): Promise<boolean> {
    if (!otpToken) return false;
    const row = await this.prisma.phoneVerification.findUnique({ where: { tokenHash: hashResetToken(otpToken) } });
    return !!row && row.phone === phone && !!row.verifiedAt && !row.usedAt && !!row.tokenExpiresAt && row.tokenExpiresAt > new Date();
  }

  /** Token bir martalik: foydalanuvchi yaratilgach sarflanadi */
  async consume(otpToken: string | undefined) {
    if (!otpToken) return;
    await this.prisma.phoneVerification.updateMany({ where: { tokenHash: hashResetToken(otpToken), usedAt: null }, data: { usedAt: new Date() } });
  }
}
