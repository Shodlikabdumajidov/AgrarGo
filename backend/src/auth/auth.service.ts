import { BadRequestException, ConflictException, Inject, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { roleTakenMessage, ROLE_LABEL } from '../common/role-labels';
import { publicUser } from '../common/public-user';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { verifyInitData } from '../telegram/webapp-auth';
import { TelegramService } from '../telegram/telegram.service';
import { OTP_REQUIRED_MESSAGE, PhoneOtpService } from './password/phone-otp.service';
import { LoginDto } from './dto/login.dto';
import { RegisterBaseDto } from './dto/register-base.dto';
import { offerAcceptData } from '../offer/offer';
import { trialEndsFromNow } from '../subscription/subscription.logic';
import { RegisterDriverDto } from './dto/register-driver.dto';
import { RegisterFarmerDto } from './dto/register-farmer.dto';
import { RegisterConsumerDto } from './dto/register-consumer.dto';
import { RegisterMarketDto } from './dto/register-market.dto';

// Foydalanuvchi topilmaganda ham bcrypt solishtirilishi uchun: javob vaqti orqali raqam mavjudligi bilinmasin
const TIMING_DUMMY_HASH = bcrypt.hashSync('timing-protection-dummy', 10);

export interface ClientMeta { ip?: string; userAgent?: string }
const OFFER_REQUIRED_MESSAGE = "Ro'yxatdan o'tish uchun Ommaviy offerta shartlarini qabul qilishingiz kerak";

export const USER_WITH_PROFILES = { farmer: true, driver: true, market: true, consumer: true } as const;

type RoleProfile = Pick<Prisma.UserCreateInput, 'farmer' | 'driver' | 'market' | 'consumer'>;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly phoneOtp: PhoneOtpService,
    private readonly telegram: TelegramService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  registerFarmer(dto: RegisterFarmerDto, meta?: ClientMeta) {
    const { phone, password, fullName, otpToken, acceptOffer, farmName, region, district, ...rest } = dto;
    // Soddalashtirilgan ro'yxat: yo'q maydonlar default: xo'jalik nomi = ism; hudud keyin to'ldiriladi; parol tasodifiy (SMS orqali tiklanadi)
    const base: RegisterBaseDto = this.withPassword(dto);
    return this.register(Role.FARMER, base, { farmer: { create: { ...rest, farmName: farmName?.trim() || fullName.trim(), region: region ?? '', district: district ?? '' } } }, meta);
  }

  /** Parol yuborilmasa tasodifiy parol qo'yiladi (keyin SMS kod bilan tiklanadi) */
  private withPassword<T extends { password?: string }>(dto: T): T & { password: string } {
    return { ...dto, password: dto.password ?? `Ag${randomBytes(12).toString('base64url')}9a` };
  }

  registerDriver(dto: RegisterDriverDto, meta?: ClientMeta) {
    const { phone, password, fullName, otpToken, acceptOffer, plateNumber, vehicleType, capacityKg, region, ...driver } = dto;
    // Davlat raqami unikal: kiritilmasa vaqtinchalik "NEW…" qiymat (profilda haqiqiysi yoziladi)
    const plate = plateNumber ? plateNumber.replace(/[\s-]/g, '').toUpperCase() : `NEW${randomBytes(6).toString('hex').toUpperCase()}`;
    return this.register(Role.DRIVER, this.withPassword(dto), {
      driver: { create: { ...driver, plateNumber: plate, vehicleType: vehicleType ?? '', capacityKg: capacityKg ?? 0, region: region ?? '' } },
    }, meta);
  }

  registerMarket(dto: RegisterMarketDto, meta?: ClientMeta) {
    const { phone, password, fullName, otpToken, acceptOffer, companyName, region, district, ...market } = dto;
    return this.register(Role.MARKET, this.withPassword(dto), { market: { create: { ...market, companyName: companyName?.trim() || fullName.trim(), region: region ?? '', district: district ?? '' } } }, meta);
  }

  /** Mahalliy aholi (chakana xaridor). Obuna talab qilinmaydi. */
  registerConsumer(dto: RegisterConsumerDto, meta?: ClientMeta) {
    const { phone, password, fullName, otpToken, acceptOffer, region, district, ...consumer } = dto;
    return this.register(Role.CONSUMER, this.withPassword(dto), { consumer: { create: { ...consumer, region: region ?? '', district: district ?? '' } } }, meta);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
      include: USER_WITH_PROFILES,
    });
    // Telefon yoki parol xato bo'lsa bir xil xabar va bir xil sarflangan vaqt (foydalanuvchi mavjudligini oshkor qilmaslik uchun)
    const passwordMatches = await bcrypt.compare(dto.password, user?.passwordHash ?? TIMING_DUMMY_HASH);
    if (user && passwordMatches && user.bannedAt) throw new UnauthorizedException(`Akkauntingiz qizil yulduzchalar (${user.penaltyPoints}/5) sababli BANNED qilindi. Murojaat uchun platforma qo'llab-quvvatlashiga yozing`);
    if (!user || !user.isActive || !passwordMatches) throw new UnauthorizedException("Telefon raqam yoki parol noto'g'ri");

    // Parol to'g'ri, lekin raqam boshqa rolda: bitta raqam — bitta rol
    if (dto.role && user.role !== dto.role) {
      throw new ConflictException(
        `${roleTakenMessage(user.role)}. ${ROLE_LABEL[dto.role]} sifatida kirib bo'lmaydi`,
      );
    }
    return this.buildResponse(user);
  }

  /** SMS kod bilan tasdiqlangan telefon uchun parolsiz kirish (kod PasswordService orqali tekshirilgan bo'lishi shart) */
  async loginVerifiedPhone(phone: string) {
    const user = await this.prisma.user.findUnique({ where: { phone }, include: USER_WITH_PROFILES });
    if (!user || !user.isActive) throw new UnauthorizedException("Kod noto'g'ri yoki muddati o'tgan. Yangi kod so'rang");
    if (user.bannedAt) throw new UnauthorizedException(`Akkauntingiz qizil yulduzchalar (${user.penaltyPoints}/5) sababli BANNED qilindi. Murojaat uchun platforma qo'llab-quvvatlashiga yozing`);
    return this.buildResponse(user);
  }

  /**
   * Telegram Mini App: parolsiz avtorizatsiya. initData imzosi (HMAC-SHA256, bot tokeni bilan) va muddati MAJBURIY tekshiriladi.
   * Telegram akkaunti AgrarGo foydalanuvchisiga ulangan bo'lsa JWT beriladi; ulanmagan bo'lsa `linked: false` (imzo to'g'ri, lekin akkaunt yo'q).
   */
  async loginByTelegramInitData(initData: string) {
    if (!this.env.TELEGRAM_BOT_TOKEN) throw new ServiceUnavailableException('Telegram bot hozircha sozlanmagan');
    const r = verifyInitData(initData, this.env.TELEGRAM_BOT_TOKEN, this.env.WEBAPP_AUTH_MAX_AGE_SEC);
    if (!r.ok) throw new UnauthorizedException('Telegram initData yaroqsiz yoki eskirgan');
    const user = await this.prisma.user.findUnique({ where: { telegramChatId: String(r.user.id) }, include: USER_WITH_PROFILES });
    if (!user || !user.isActive) {
      return { linked: false as const, telegramUser: { id: r.user.id, firstName: r.user.first_name ?? '', languageCode: r.user.language_code ?? null }, botUsername: this.env.TELEGRAM_BOT_USERNAME };
    }
    if (user.bannedAt) throw new UnauthorizedException(`Akkauntingiz qizil yulduzchalar (${user.penaltyPoints}/5) sababli BANNED qilindi`);
    return { linked: true as const, ...this.buildResponse(user) };
  }

  private async register(role: Role, base: RegisterBaseDto, profile: RoleProfile, meta?: ClientMeta) {
    // Ommaviy offerta aksepti (Fuqarolik kodeksi bo'yicha ofertani qabul qilish): belgilanmagan bo'lsa ro'yxatdan o'tish rad etiladi
    if (this.env.OFFER_ENFORCE && base.acceptOffer !== true) throw new BadRequestException(OFFER_REQUIRED_MESSAGE);
    const offer = base.acceptOffer === true ? offerAcceptData(meta?.ip) : null;
    const existing = await this.prisma.user.findUnique({
      where: { phone: base.phone },
      select: { role: true },
    });
    if (existing) throw new ConflictException(roleTakenMessage(existing.role));
    // Telefon SMS kod bilan tasdiqlangan bo'lishi kerak (REGISTER_OTP_ENFORCE); token berilgan bo'lsa har doim tekshiriladi
    if ((this.env.REGISTER_OTP_ENFORCE || base.otpToken) && !(await this.phoneOtp.isValid(base.phone, base.otpToken))) throw new BadRequestException(OTP_REQUIRED_MESSAGE);

    const passwordHash = await bcrypt.hash(base.password, 10);
    try {
      const user = await this.prisma.user.create({
        data: { phone: base.phone, passwordHash, fullName: base.fullName, role, trialEndsAt: trialEndsFromNow(), ...profile,
          ...(offer ? { ...offer, offerAcceptances: { create: { version: offer.offerVersion, context: 'REGISTER', ip: offer.offerAcceptedIp, userAgent: meta?.userAgent?.slice(0, 300), acceptedAt: offer.offerAcceptedAt } } } : {}) },
        include: USER_WITH_PROFILES,
      });
      await this.telegram.linkChatAfterRegister(user.id, base.otpToken); // kod olingan Telegram chat akkauntga ulanadi (xabarnomalar)
      await this.phoneOtp.consume(base.otpToken);
      return this.buildResponse(user);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        const target = String(e.meta?.target ?? '');
        if (target.includes('stir')) throw new ConflictException("Bu STIR allaqachon ro'yxatdan o'tgan");
        if (target.includes('plateNumber')) throw new ConflictException("Bu davlat raqami allaqachon ro'yxatdan o'tgan");
        // Bir vaqtda ikki marta yuborilgan so'rov (poyga holati)
        const again = await this.prisma.user.findUnique({ where: { phone: base.phone }, select: { role: true } });
        throw new ConflictException(again ? roleTakenMessage(again.role) : "Bu telefon raqam allaqachon ro'yxatdan o'tgan");
      }
      throw e;
    }
  }

  signAccessToken(user: { id: string; role: Role; tokenVersion: number }) {
    return this.jwt.sign({ sub: user.id, role: user.role, tv: user.tokenVersion });
  }

  private buildResponse(user: Prisma.UserGetPayload<{ include: typeof USER_WITH_PROFILES }>) {
    return { accessToken: this.signAccessToken(user), user: publicUser(user) };
  }
}
