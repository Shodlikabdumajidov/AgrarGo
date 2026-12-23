"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PhoneOtpService = exports.OTP_REQUIRED_MESSAGE = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../../config/app-env.module");
const role_labels_1 = require("../../common/role-labels");
const prisma_service_1 = require("../../prisma/prisma.service");
const sms_provider_1 = require("../../sms/sms-provider");
const otp_messages_1 = require("../../telegram/otp-messages");
const telegram_api_1 = require("../../telegram/telegram-api");
const telegram_service_1 = require("../../telegram/telegram.service");
const crypto_1 = require("crypto");
const log_1 = require("../../common/log");
const otp_daily_limit_1 = require("../../security/otp-daily-limit");
const otp_1 = require("./otp");
const logger = new common_1.Logger('PhoneOtp');
const INVALID_CODE = "Kod noto'g'ri yoki muddati o'tgan. Yangi kod so'rang";
exports.OTP_REQUIRED_MESSAGE = "Telefon raqam SMS kod bilan tasdiqlanmagan. Avval «Kodni yuborish» orqali raqamni tasdiqlang";
let PhoneOtpService = class PhoneOtpService {
    constructor(prisma, env, sms, tg) {
        this.prisma = prisma;
        this.env = env;
        this.sms = sms;
        this.tg = tg;
    }
    async send(phone) {
        const existing = await this.prisma.user.findUnique({ where: { phone }, select: { role: true } });
        if (existing)
            throw new common_1.ConflictException((0, role_labels_1.roleTakenMessage)(existing.role));
        await (0, otp_daily_limit_1.consumeDailyOtpQuota)(this.prisma, phone, this.env.OTP_DAILY_LIMIT);
        const now = new Date();
        const expiresAt = new Date(now.getTime() + this.env.OTP_TTL_SECONDS * 1000);
        const base = {
            message: 'Tasdiqlash kodi yuborildi',
            expiresInSeconds: this.env.OTP_TTL_SECONDS,
            resendAfterSeconds: this.env.OTP_RESEND_COOLDOWN_SECONDS,
            otpLength: this.env.OTP_LENGTH,
        };
        const cleanup = this.prisma.phoneVerification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 3_600_000) } } });
        const closeOld = this.prisma.phoneVerification.updateMany({ where: { phone, usedAt: null }, data: { usedAt: now } });
        if (this.sms.name === 'telegram' && this.tg) {
            const linkToken = (0, crypto_1.randomBytes)(24).toString('base64url');
            const botUrl = `https://t.me/${this.env.TELEGRAM_BOT_USERNAME}?start=otp_${linkToken}`;
            const knownChat = (await this.prisma.phoneVerification.findFirst({ where: { phone, chatVerified: true, chatId: { not: null } }, orderBy: { createdAt: 'desc' }, select: { chatId: true } }))?.chatId ?? null;
            const code = knownChat ? (0, otp_1.generateOtp)(this.env.OTP_LENGTH) : null;
            const codeHash = (0, otp_1.hashOtp)(this.env.JWT_SECRET, phone, code ?? (0, crypto_1.randomBytes)(16).toString('hex'));
            await this.prisma.$transaction([
                closeOld,
                this.prisma.phoneVerification.create({ data: { phone, codeHash, expiresAt, linkTokenHash: (0, telegram_service_1.hashLinkToken)(linkToken), ...(knownChat ? { chatId: knownChat, chatVerified: true, codeIssuedAt: now } : {}) } }),
                cleanup,
            ]);
            if (knownChat && code) {
                try {
                    await this.tg.sendMessage(knownChat, (0, otp_messages_1.otpMessage)(code, this.env.OTP_TTL_SECONDS));
                    return { ...base, delivery: 'telegram', botUrl };
                }
                catch (e) {
                    logger.warn(`Telegram kodi yetkazilmadi (${phone.slice(0, 7)}***): ${e.message}`);
                }
            }
            return { ...base, message: 'Kodni olish uchun Telegram botni oching', delivery: 'telegram_link', botUrl };
        }
        const code = (0, otp_1.generateOtp)(this.env.OTP_LENGTH);
        await this.prisma.$transaction([closeOld, this.prisma.phoneVerification.create({ data: { phone, codeHash: (0, otp_1.hashOtp)(this.env.JWT_SECRET, phone, code), expiresAt } }), cleanup]);
        void this.sms
            .send(phone, `AgrarGo: ro'yxatdan o'tish kodi ${code}. Hech kimga bermang. ${Math.round(this.env.OTP_TTL_SECONDS / 60)} daqiqa amal qiladi.`)
            .catch((e) => { logger.error(`Kod yuborilmadi (${phone.slice(0, 7)}***): ${e.message}`); (0, log_1.logEvent)('sms', 'send_failed', { phone: `${phone.slice(0, 7)}***`, error: e.message.slice(0, 160) }, 'error'); });
        return this.env.NODE_ENV !== 'production' ? { ...base, delivery: 'simulated', simulated: true, devCode: code } : { ...base, delivery: 'simulated' };
    }
    async verify(phone, code) {
        const expected = (0, otp_1.hashOtp)(this.env.JWT_SECRET, phone, code);
        const now = new Date();
        const row = await this.prisma.phoneVerification.findFirst({
            where: { phone, usedAt: null, verifiedAt: null, expiresAt: { gt: now } },
            orderBy: { createdAt: 'desc' },
        });
        if (!row)
            throw new common_1.BadRequestException(INVALID_CODE);
        const slot = await this.prisma.phoneVerification.updateMany({
            where: { id: row.id, usedAt: null, verifiedAt: null, attempts: { lt: this.env.OTP_MAX_ATTEMPTS } },
            data: { attempts: { increment: 1 } },
        });
        if (slot.count === 0 || !(0, otp_1.safeEqualHex)(row.codeHash, expected))
            throw new common_1.BadRequestException(INVALID_CODE);
        const otpToken = (0, otp_1.generateResetToken)();
        const ttl = this.env.RESET_TOKEN_TTL_SECONDS;
        const ok = await this.prisma.phoneVerification.updateMany({
            where: { id: row.id, usedAt: null, verifiedAt: null, expiresAt: { gt: new Date() } },
            data: { verifiedAt: new Date(), tokenHash: (0, otp_1.hashResetToken)(otpToken), tokenExpiresAt: new Date(Date.now() + ttl * 1000) },
        });
        if (ok.count === 0)
            throw new common_1.BadRequestException(INVALID_CODE);
        return { verified: true, otpToken, expiresInSeconds: ttl };
    }
    async isValid(phone, otpToken) {
        if (!otpToken)
            return false;
        const row = await this.prisma.phoneVerification.findUnique({ where: { tokenHash: (0, otp_1.hashResetToken)(otpToken) } });
        return !!row && row.phone === phone && !!row.verifiedAt && !row.usedAt && !!row.tokenExpiresAt && row.tokenExpiresAt > new Date();
    }
    async consume(otpToken) {
        if (!otpToken)
            return;
        await this.prisma.phoneVerification.updateMany({ where: { tokenHash: (0, otp_1.hashResetToken)(otpToken), usedAt: null }, data: { usedAt: new Date() } });
    }
};
exports.PhoneOtpService = PhoneOtpService;
exports.PhoneOtpService = PhoneOtpService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __param(2, (0, common_1.Inject)(sms_provider_1.SMS_PROVIDER)),
    __param(3, (0, common_1.Inject)(telegram_api_1.TELEGRAM_API)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object, Object])
], PhoneOtpService);
//# sourceMappingURL=phone-otp.service.js.map