"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PasswordService = void 0;
const common_1 = require("@nestjs/common");
const bcrypt = __importStar(require("bcrypt"));
const app_env_module_1 = require("../../config/app-env.module");
const prisma_service_1 = require("../../prisma/prisma.service");
const sms_provider_1 = require("../../sms/sms-provider");
const auth_service_1 = require("../auth.service");
const log_1 = require("../../common/log");
const otp_daily_limit_1 = require("../../security/otp-daily-limit");
const otp_1 = require("./otp");
const logger = new common_1.Logger('Password');
const INVALID_CODE = "Kod noto'g'ri yoki muddati o'tgan. Yangi kod so'rang";
const INVALID_TOKEN = "Tiklash sessiyasi yaroqsiz yoki muddati o'tgan. Jarayonni qaytadan boshlang";
const DUMMY_HASH = '0'.repeat(64);
let PasswordService = class PasswordService {
    constructor(prisma, auth, env, sms) {
        this.prisma = prisma;
        this.auth = auth;
        this.env = env;
        this.sms = sms;
    }
    async changePassword(userId, dto) {
        const user = await this.prisma.user.findUniqueOrThrow({
            where: { id: userId },
            select: { id: true, phone: true, role: true, passwordHash: true },
        });
        if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
            throw new common_1.BadRequestException("Joriy parol noto'g'ri");
        }
        if (dto.newPassword === dto.currentPassword) {
            throw new common_1.BadRequestException('Yangi parol joriy paroldan farq qilishi kerak');
        }
        const updated = await this.prisma.user.update({
            where: { id: userId },
            data: { passwordHash: await bcrypt.hash(dto.newPassword, 10), tokenVersion: { increment: 1 } },
            select: { id: true, role: true, tokenVersion: true },
        });
        this.notify(user.phone, "AgrarGo: parolingiz o'zgartirildi. Bu siz bo'lmasangiz, darhol parolni tiklang.");
        return {
            accessToken: this.auth.signAccessToken(updated),
            message: "Parol yangilandi. Boshqa qurilmalardagi sessiyalar yopildi.",
        };
    }
    async forgotPassword(phone, purpose = 'reset') {
        const generic = {
            message: this.sms.name === 'telegram'
                ? "Agar raqam ro'yxatdan o'tgan va Telegram botga ulangan bo'lsa, tasdiqlash kodi botga yuborildi"
                : "Agar raqam ro'yxatdan o'tgan bo'lsa, tasdiqlash kodi SMS orqali yuborildi",
            channel: this.sms.name,
            expiresInSeconds: this.env.OTP_TTL_SECONDS,
            resendAfterSeconds: this.env.OTP_RESEND_COOLDOWN_SECONDS,
            otpLength: this.env.OTP_LENGTH,
        };
        await (0, otp_daily_limit_1.consumeDailyOtpQuota)(this.prisma, phone, this.env.OTP_DAILY_LIMIT);
        const code = (0, otp_1.generateOtp)(this.env.OTP_LENGTH);
        const codeHash = (0, otp_1.hashOtp)(this.env.JWT_SECRET, phone, code);
        const user = await this.prisma.user.findUnique({ where: { phone }, select: { id: true, isActive: true } });
        if (!user || !user.isActive)
            return generic;
        const now = new Date();
        await this.prisma.$transaction([
            this.prisma.passwordReset.updateMany({
                where: { userId: user.id, usedAt: null, OR: [{ expiresAt: { gt: now } }, { resetTokenExpiresAt: { gt: now } }] },
                data: { usedAt: now },
            }),
            this.prisma.passwordReset.create({
                data: { userId: user.id, codeHash, expiresAt: new Date(now.getTime() + this.env.OTP_TTL_SECONDS * 1000) },
            }),
            this.prisma.passwordReset.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 3_600_000) } } }),
        ]);
        this.notify(phone, `AgrarGo: ${purpose === 'login' ? 'kirish' : 'tasdiqlash'} kodi ${code}. Hech kimga bermang. ${Math.round(this.env.OTP_TTL_SECONDS / 60)} daqiqa amal qiladi.`);
        return this.env.NODE_ENV !== 'production' ? { ...generic, devCode: code } : generic;
    }
    async verifyResetCode(phone, code) {
        const expected = (0, otp_1.hashOtp)(this.env.JWT_SECRET, phone, code);
        const user = await this.prisma.user.findUnique({ where: { phone }, select: { id: true, isActive: true } });
        if (!user || !user.isActive) {
            (0, otp_1.safeEqualHex)(expected, DUMMY_HASH);
            throw new common_1.BadRequestException(INVALID_CODE);
        }
        const now = new Date();
        const row = await this.prisma.passwordReset.findFirst({
            where: { userId: user.id, usedAt: null, verifiedAt: null, expiresAt: { gt: now } },
            orderBy: { createdAt: 'desc' },
        });
        if (!row)
            throw new common_1.BadRequestException(INVALID_CODE);
        const slot = await this.prisma.passwordReset.updateMany({
            where: { id: row.id, usedAt: null, verifiedAt: null, attempts: { lt: this.env.OTP_MAX_ATTEMPTS } },
            data: { attempts: { increment: 1 } },
        });
        if (slot.count === 0)
            throw new common_1.BadRequestException(INVALID_CODE);
        if (!(0, otp_1.safeEqualHex)(row.codeHash, expected))
            throw new common_1.BadRequestException(INVALID_CODE);
        const resetToken = (0, otp_1.generateResetToken)();
        const ttl = this.env.RESET_TOKEN_TTL_SECONDS;
        const verified = await this.prisma.passwordReset.updateMany({
            where: { id: row.id, usedAt: null, verifiedAt: null, expiresAt: { gt: new Date() } },
            data: { verifiedAt: new Date(), resetTokenHash: (0, otp_1.hashResetToken)(resetToken), resetTokenExpiresAt: new Date(Date.now() + ttl * 1000) },
        });
        if (verified.count === 0)
            throw new common_1.BadRequestException(INVALID_CODE);
        return { resetToken, expiresInSeconds: ttl };
    }
    async consumeLoginCode(phone, code) {
        const { resetToken } = await this.verifyResetCode(phone, code);
        const claimed = await this.prisma.passwordReset.updateMany({ where: { resetTokenHash: (0, otp_1.hashResetToken)(resetToken), usedAt: null }, data: { usedAt: new Date() } });
        if (claimed.count === 0)
            throw new common_1.BadRequestException(INVALID_CODE);
    }
    async resetPassword(resetToken, newPassword) {
        const tokenHash = (0, otp_1.hashResetToken)(resetToken);
        const passwordHash = await bcrypt.hash(newPassword, 10);
        const phone = await this.prisma.$transaction(async (tx) => {
            const claimed = await tx.passwordReset.updateMany({
                where: { resetTokenHash: tokenHash, verifiedAt: { not: null }, usedAt: null, resetTokenExpiresAt: { gt: new Date() } },
                data: { usedAt: new Date() },
            });
            if (claimed.count === 0)
                throw new common_1.BadRequestException(INVALID_TOKEN);
            const row = await tx.passwordReset.findUniqueOrThrow({ where: { resetTokenHash: tokenHash }, select: { userId: true } });
            const user = await tx.user.findUniqueOrThrow({ where: { id: row.userId }, select: { id: true, phone: true, isActive: true } });
            if (!user.isActive)
                throw new common_1.BadRequestException(INVALID_TOKEN);
            await tx.user.update({ where: { id: user.id }, data: { passwordHash, tokenVersion: { increment: 1 } } });
            await tx.passwordReset.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
            return user.phone;
        });
        this.notify(phone, "AgrarGo: parolingiz tiklandi. Bu siz bo'lmasangiz, darhol qo'llab-quvvatlashga murojaat qiling.");
        return { message: "Parol yangilandi. Yangi parol bilan tizimga kiring." };
    }
    notify(phone, text) {
        void this.sms.send(phone, text).catch((e) => { logger.error(`SMS yuborilmadi (${phone.slice(0, 7)}***): ${e.message}`); (0, log_1.logEvent)('sms', 'send_failed', { phone: `${phone.slice(0, 7)}***`, error: e.message.slice(0, 160) }, 'error'); });
    }
};
exports.PasswordService = PasswordService;
exports.PasswordService = PasswordService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __param(3, (0, common_1.Inject)(sms_provider_1.SMS_PROVIDER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        auth_service_1.AuthService, Object, Object])
], PasswordService);
//# sourceMappingURL=password.service.js.map