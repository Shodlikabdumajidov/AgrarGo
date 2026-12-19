import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { generateOtp, hashOtp, hashResetToken } from '../auth/password/otp';
import { otpMessage } from './otp-messages';
import { TELEGRAM_API, TelegramApi } from './telegram-api';

export const hashLinkToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const LINK_TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/; // Telegram start parametri: A-Z a-z 0-9 _ -, 64 belgigacha

/** Telegram bergan telefon raqamni (+998901234567 yoki 998901234567) bazadagi formatga keltiradi */
export function normalizeUzPhone(raw: string): string | null {
  const d = String(raw ?? '').replace(/\D/g, '');
  return /^998\d{9}$/.test(d) ? '+' + d : null;
}

/** Botga `?start=otp_<token>` bilan kelgan ro'yxatdan o'tish kodi so'rovi */
export const OTP_START_PREFIX = 'otp_';
const OTP_REISSUE_COOLDOWN_MS = 15_000; // /start ni ketma-ket bosib kod "yog'dirib" yuborishdan himoya

export type OtpLinkResult =
  | { status: 'sent' }          // kod chatga yuborildi
  | { status: 'need_contact' }  // chat raqamga hali ulanmagan: «Raqamni yuborish» (request_contact) kerak
  | { status: 'cooldown' }      // kod hozirgina yuborilgan
  | { status: 'invalid' };      // token yaroqsiz yoki muddati o'tgan

export type OtpContactResult =
  | { status: 'sent' }
  | { status: 'not_own' }
  | { status: 'phone_mismatch' } // yuborilgan raqam saytda kiritilgan raqamdan boshqa
  | { status: 'cooldown' }
  | { status: 'none' };          // bu chat uchun kutilayotgan kod so'rovi yo'q (oddiy akkaunt ulash oqimi)

export type ContactLinkResult =
  | { status: 'linked'; fullName: string }
  | { status: 'not_own' }    // yuborilgan kontakt shu Telegram egasiniki emas
  | { status: 'not_found' }  // bu raqam AgrarGo'da ro'yxatdan o'tmagan
  | { status: 'chat_taken' };

export type LinkResult =
  | { status: 'linked'; fullName: string }
  | { status: 'invalid' }      // token noto'g'ri, ishlatilgan yoki muddati o'tgan
  | { status: 'chat_taken' };  // bu Telegram boshqa akkauntga ulangan

/** Foydalanuvchi akkauntini Telegram chat bilan bog'lash (bir martalik token orqali). */
@Injectable()
export class TelegramService {

  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Inject(TELEGRAM_API) private readonly api: TelegramApi | null,
  ) {}

  get enabled() {
    return !!this.api;
  }

  async status(userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramChatId: true, telegramLinkedAt: true } });
    return { enabled: this.enabled, linked: !!u?.telegramChatId, linkedAt: u?.telegramChatId ? u.telegramLinkedAt : null, botUsername: this.env.TELEGRAM_BOT_USERNAME };
  }

  /** Yangi bir martalik token: avvalgisi bekor bo'ladi. Bazada faqat xeshi saqlanadi. */
  async createLinkToken(userId: string) {
    if (!this.enabled) throw new ServiceUnavailableException('Telegram bot hozircha sozlanmagan');
    const token = randomBytes(24).toString('base64url'); // 32 belgi, 192 bit entropiya
    const expiresAt = new Date(Date.now() + this.env.TELEGRAM_LINK_TTL_SECONDS * 1000);
    await this.prisma.user.update({ where: { id: userId }, data: { telegramAuthToken: hashLinkToken(token), telegramAuthTokenExpiresAt: expiresAt } });
    return { token, url: `https://t.me/${this.env.TELEGRAM_BOT_USERNAME}?start=${token}`, expiresAt };
  }

  async unlink(userId: string) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramChatId: true } });
    await this.prisma.user.update({
      where: { id: userId },
      data: { telegramChatId: null, telegramLinkedAt: null, telegramAuthToken: null, telegramAuthTokenExpiresAt: null },
    });
    if (u?.telegramChatId && this.api) {
      await this.api.sendMessage(u.telegramChatId, "🔕 AgrarGo akkauntingiz bu chatdan uzildi. Xabarnomalar endi kelmaydi.").catch(() => undefined);
    }
    return this.status(userId);
  }

  // ---------- Ro'yxatdan o'tishda telefonni Telegram bot orqali tasdiqlash (bepul OTP) ----------

  /** Yangi kod yaratadi, xeshini yozadi (muddat qayta 5 daqiqa, urinishlar nolga) va chatga yuboradi. Kod bazada ochiq saqlanmaydi. */
  private async issueOtp(row: { id: string; phone: string }, chatId: string): Promise<void> {
    const code = generateOtp(this.env.OTP_LENGTH);
    const now = new Date();
    await this.prisma.phoneVerification.update({
      where: { id: row.id },
      data: { codeHash: hashOtp(this.env.JWT_SECRET, row.phone, code), expiresAt: new Date(now.getTime() + this.env.OTP_TTL_SECONDS * 1000), attempts: 0, chatId, chatVerified: true, codeIssuedAt: now },
    });
    await this.api!.sendMessage(chatId, otpMessage(code, this.env.OTP_TTL_SECONDS));
  }

  /** Bu chat shu raqamga avval request_contact bilan tasdiqlanganmi (yoki raqam egasi akkauntiga ulanganmi) */
  private async chatKnownForPhone(chatId: string, phone: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { phone }, select: { telegramChatId: true } });
    if (user?.telegramChatId === chatId) return true;
    return !!(await this.prisma.phoneVerification.findFirst({ where: { phone, chatId, chatVerified: true }, select: { id: true } }));
  }

  /** Bot: `/start otp_<token>`. Chat shu raqamga tasdiqlangan bo'lsa kod darhol yuboriladi, aks holda kontakt so'raladi. */
  async otpStart(chatId: string, token: string): Promise<OtpLinkResult> {
    if (!this.api || !LINK_TOKEN_RE.test(token)) return { status: 'invalid' };
    const row = await this.prisma.phoneVerification.findUnique({ where: { linkTokenHash: hashLinkToken(token) } });
    if (!row || row.usedAt || row.verifiedAt || row.expiresAt <= new Date()) return { status: 'invalid' };
    if (row.codeIssuedAt && Date.now() - row.codeIssuedAt.getTime() < OTP_REISSUE_COOLDOWN_MS) return { status: 'cooldown' };
    if (await this.chatKnownForPhone(chatId, row.phone)) {
      await this.issueOtp(row, chatId);
      return { status: 'sent' };
    }
    // Hali tasdiqlanmagan da'vo: chat shu so'rovga bog'lanadi, lekin kod faqat raqam request_contact bilan tasdiqlangach beriladi
    await this.prisma.phoneVerification.update({ where: { id: row.id }, data: { chatId, chatVerified: false } });
    return { status: 'need_contact' };
  }

  /**
   * Bot: «📱 Raqamni yuborish» (request_contact). Kontakt shu Telegram egasiniki bo'lishi (contact.user_id === from.id)
   * va saytda kiritilgan raqam bilan bir xil bo'lishi shart: aks holda boshqa odamning raqamini o'z Telegram'i bilan tasdiqlab bo'lmaydi.
   */
  async otpByContact(chatId: string, fromId: number | undefined, contact: { phone_number: string; user_id?: number }): Promise<OtpContactResult> {
    const row = await this.prisma.phoneVerification.findFirst({
      where: { chatId, usedAt: null, verifiedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' },
    });
    if (!row || !this.api) return { status: 'none' };
    if (!fromId || contact.user_id !== fromId || String(fromId) !== chatId) return { status: 'not_own' };
    if (normalizeUzPhone(contact.phone_number) !== row.phone) return { status: 'phone_mismatch' };
    if (row.codeIssuedAt && Date.now() - row.codeIssuedAt.getTime() < OTP_REISSUE_COOLDOWN_MS) return { status: 'cooldown' };
    await this.issueOtp(row, chatId);
    return { status: 'sent' };
  }

  /** Ro'yxatdan o'tgach: kod olingan chat yangi akkauntga ulanadi (xabarnomalar uchun). Chat band bo'lsa jim o'tkazib yuboriladi. */
  async linkChatAfterRegister(userId: string, otpToken: string | undefined): Promise<void> {
    if (!otpToken) return;
    const row = await this.prisma.phoneVerification.findUnique({ where: { tokenHash: hashResetToken(otpToken) }, select: { chatId: true, chatVerified: true } });
    if (!row?.chatId || !row.chatVerified) return;
    await this.prisma.user.updateMany({ where: { id: userId, telegramChatId: null }, data: { telegramChatId: row.chatId, telegramLinkedAt: new Date() } }).catch(() => undefined); // @unique: boshqa akkaunt egallagan bo'lsa e'tibor berilmaydi
  }

  /** Bot: `/start <token>`. Token bir martalik: muvaffaqiyatli ishlatilgach o'chiriladi. */
  async linkByToken(chatId: string, token: string): Promise<LinkResult> {
    if (!LINK_TOKEN_RE.test(token)) return { status: 'invalid' };
    const hash = hashLinkToken(token);
    const now = new Date();
    const user = await this.prisma.user.findFirst({
      where: { telegramAuthToken: hash, telegramAuthTokenExpiresAt: { gt: now }, isActive: true },
      select: { id: true, fullName: true },
    });
    if (!user) return { status: 'invalid' };
    const other = await this.prisma.user.findUnique({ where: { telegramChatId: chatId }, select: { id: true } });
    if (other && other.id !== user.id) return { status: 'chat_taken' };
    try {
      // Atomik "egallash": parallel ikki /start dan faqat biri tokenni ishlata oladi
      const claimed = await this.prisma.user.updateMany({
        where: { id: user.id, telegramAuthToken: hash, telegramAuthTokenExpiresAt: { gt: now } },
        data: { telegramChatId: chatId, telegramLinkedAt: now, telegramAuthToken: null, telegramAuthTokenExpiresAt: null },
      });
      return claimed.count === 1 ? { status: 'linked', fullName: user.fullName } : { status: 'invalid' };
    } catch (e: any) {
      if (e?.code === 'P2002') return { status: 'chat_taken' }; // parallel boshqa akkaunt shu chatni oldi
      throw e;
    }
  }

  /**
   * Bot: foydalanuvchi «Telefon raqamni ulashish» (request_contact) tugmasini bosdi. Telegram raqamni o'zi tasdiqlaydi;
   * faqat kontakt egasi (contact.user_id === from.id) bo'lsa qabul qilinadi. Raqam bo'yicha akkaunt topilsa chat ulanadi.
   */
  async linkByContact(chatId: string, fromId: number | undefined, contact: { phone_number: string; user_id?: number }): Promise<ContactLinkResult> {
    if (!fromId || contact.user_id !== fromId || String(fromId) !== chatId) return { status: 'not_own' };
    const phone = normalizeUzPhone(contact.phone_number);
    const user = phone ? await this.prisma.user.findUnique({ where: { phone }, select: { id: true, fullName: true, isActive: true } }) : null;
    if (!user || !user.isActive) return { status: 'not_found' };
    const other = await this.prisma.user.findUnique({ where: { telegramChatId: chatId }, select: { id: true } });
    if (other && other.id !== user.id) return { status: 'chat_taken' };
    try {
      await this.prisma.user.update({ where: { id: user.id }, data: { telegramChatId: chatId, telegramLinkedAt: new Date(), telegramAuthToken: null, telegramAuthTokenExpiresAt: null } });
      return { status: 'linked', fullName: user.fullName };
    } catch (e: any) {
      if (e?.code === 'P2002') return { status: 'chat_taken' };
      throw e;
    }
  }

  /** Bot: `/unlink`. Chat bog'langan akkauntni topib uzadi. */
  async unlinkByChat(chatId: string): Promise<boolean> {
    const r = await this.prisma.user.updateMany({
      where: { telegramChatId: chatId },
      data: { telegramChatId: null, telegramLinkedAt: null, telegramAuthToken: null, telegramAuthTokenExpiresAt: null },
    });
    return r.count > 0;
  }
}
