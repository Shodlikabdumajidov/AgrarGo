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
const otp_1 = require("./otp");
const logger = new common_1.Logger('PhoneOtp');
const INVALID_CODE = "Kod noto'g'ri yoki muddati o'tgan. Yangi kod so'rang";
exports.OTP_REQUIRED_MESSAGE = "Telefon raqam SMS kod bilan tasdiqlanmagan. Avval «Kodni yuborish» orqali raqamni tasdiqlang";
let PhoneOtpService = class PhoneOtpService {
    constructor(prisma, env, sms) {
        this.prisma = prisma;
        this.env = env;
        this.sms = sms;
    }
    async send(phone) {
        const existing = await this.prisma.user.findUnique({ where: { phone }, select: { role: true } });
        if (existing)
            throw new common_1.ConflictException((0, role_labels_1.roleTakenMessage)(existing.role));
        const code = (0, otp_1.generateOtp)(this.env.OTP_LENGTH);
        const now = new Date();
        await this.prisma.$transaction([
            this.prisma.phoneVerification.updateMany({ where: { phone, usedAt: null }, data: { usedAt: now } }),
            this.prisma.phoneVerification.create({
                data: { phone, codeHash: (0, otp_1.hashOtp)(this.env.JWT_SECRET, phone, code), expiresAt: new Date(now.getTime() + this.env.OTP_TTL_SECONDS * 1000) },
            }),
            this.prisma.phoneVerification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 3_600_000) } } }),
        ]);
        void this.sms
            .send(phone, `AgrarGo: ro'yxatdan o'tish kodi ${code}. Hech kimga bermang. ${Math.round(this.env.OTP_TTL_SECONDS / 60)} daqiqa amal qiladi.`)
            .catch((e) => logger.error(`SMS yuborilmadi (${phone.slice(0, 7)}***): ${e.message}`));
        const generic = {
            message: 'Tasdiqlash kodi SMS orqali yuborildi',
            expiresInSeconds: this.env.OTP_TTL_SECONDS,
            resendAfterSeconds: this.env.OTP_RESEND_COOLDOWN_SECONDS,
            otpLength: this.env.OTP_LENGTH,
        };
        const simulated = this.sms.name === 'simulated' || this.env.NODE_ENV !== 'production';
        return simulated && this.env.NODE_ENV !== 'production' ? { ...generic, simulated: true, devCode: code } : generic;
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
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object])
], PhoneOtpService);
//# sourceMappingURL=phone-otp.service.js.map