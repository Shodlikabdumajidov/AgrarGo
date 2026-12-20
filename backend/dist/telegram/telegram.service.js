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
exports.TelegramService = exports.OTP_START_PREFIX = exports.LINK_TOKEN_RE = exports.hashLinkToken = void 0;
exports.normalizeUzPhone = normalizeUzPhone;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const otp_1 = require("../auth/password/otp");
const otp_messages_1 = require("./otp-messages");
const telegram_api_1 = require("./telegram-api");
const hashLinkToken = (token) => (0, crypto_1.createHash)('sha256').update(token).digest('hex');
exports.hashLinkToken = hashLinkToken;
exports.LINK_TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
function normalizeUzPhone(raw) {
    const d = String(raw ?? '').replace(/\D/g, '');
    return /^998\d{9}$/.test(d) ? '+' + d : null;
}
exports.OTP_START_PREFIX = 'otp_';
const OTP_REISSUE_COOLDOWN_MS = 15_000;
let TelegramService = class TelegramService {
    constructor(prisma, env, api) {
        this.prisma = prisma;
        this.env = env;
        this.api = api;
    }
    get enabled() {
        return !!this.api;
    }
    async status(userId) {
        const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { telegramChatId: true, telegramLinkedAt: true } });
        return { enabled: this.enabled, linked: !!u?.telegramChatId, linkedAt: u?.telegramChatId ? u.telegramLinkedAt : null, botUsername: this.env.TELEGRAM_BOT_USERNAME };
    }
    async createLinkToken(userId) {
        if (!this.enabled)
            throw new common_1.ServiceUnavailableException('Telegram bot hozircha sozlanmagan');
        const token = (0, crypto_1.randomBytes)(24).toString('base64url');
        const expiresAt = new Date(Date.now() + this.env.TELEGRAM_LINK_TTL_SECONDS * 1000);
        await this.prisma.user.update({ where: { id: userId }, data: { telegramAuthToken: (0, exports.hashLinkToken)(token), telegramAuthTokenExpiresAt: expiresAt } });
        return { token, url: `https://t.me/${this.env.TELEGRAM_BOT_USERNAME}?start=${token}`, expiresAt };
    }
    async unlink(userId) {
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
    async issueOtp(row, chatId) {
        const code = (0, otp_1.generateOtp)(this.env.OTP_LENGTH);
        const now = new Date();
        await this.prisma.phoneVerification.update({
            where: { id: row.id },
            data: { codeHash: (0, otp_1.hashOtp)(this.env.JWT_SECRET, row.phone, code), expiresAt: new Date(now.getTime() + this.env.OTP_TTL_SECONDS * 1000), attempts: 0, chatId, chatVerified: true, codeIssuedAt: now },
        });
        await this.api.sendMessage(chatId, (0, otp_messages_1.otpMessage)(code, this.env.OTP_TTL_SECONDS));
    }
    async chatKnownForPhone(chatId, phone) {
        const user = await this.prisma.user.findUnique({ where: { phone }, select: { telegramChatId: true } });
        if (user?.telegramChatId === chatId)
            return true;
        return !!(await this.prisma.phoneVerification.findFirst({ where: { phone, chatId, chatVerified: true }, select: { id: true } }));
    }
    async otpStart(chatId, token) {
        if (!this.api || !exports.LINK_TOKEN_RE.test(token))
            return { status: 'invalid' };
        const row = await this.prisma.phoneVerification.findUnique({ where: { linkTokenHash: (0, exports.hashLinkToken)(token) } });
        if (!row || row.usedAt || row.verifiedAt || row.expiresAt <= new Date())
            return { status: 'invalid' };
        if (row.codeIssuedAt && Date.now() - row.codeIssuedAt.getTime() < OTP_REISSUE_COOLDOWN_MS)
            return { status: 'cooldown' };
        if (await this.chatKnownForPhone(chatId, row.phone)) {
            await this.issueOtp(row, chatId);
            return { status: 'sent' };
        }
        await this.prisma.phoneVerification.update({ where: { id: row.id }, data: { chatId, chatVerified: false } });
        return { status: 'need_contact' };
    }
    async otpByContact(chatId, fromId, contact) {
        const row = await this.prisma.phoneVerification.findFirst({
            where: { chatId, usedAt: null, verifiedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' },
        });
        if (!row || !this.api)
            return { status: 'none' };
        if (!fromId || contact.user_id !== fromId || String(fromId) !== chatId)
            return { status: 'not_own' };
        if (normalizeUzPhone(contact.phone_number) !== row.phone)
            return { status: 'phone_mismatch' };
        if (row.codeIssuedAt && Date.now() - row.codeIssuedAt.getTime() < OTP_REISSUE_COOLDOWN_MS)
            return { status: 'cooldown' };
        await this.issueOtp(row, chatId);
        return { status: 'sent' };
    }
    async linkChatAfterRegister(userId, otpToken) {
        if (!otpToken)
            return;
        const row = await this.prisma.phoneVerification.findUnique({ where: { tokenHash: (0, otp_1.hashResetToken)(otpToken) }, select: { chatId: true, chatVerified: true } });
        if (!row?.chatId || !row.chatVerified)
            return;
        await this.prisma.user.updateMany({ where: { id: userId, telegramChatId: null }, data: { telegramChatId: row.chatId, telegramLinkedAt: new Date() } }).catch(() => undefined);
    }
    async linkByToken(chatId, token) {
        if (!exports.LINK_TOKEN_RE.test(token))
            return { status: 'invalid' };
        const hash = (0, exports.hashLinkToken)(token);
        const now = new Date();
        const user = await this.prisma.user.findFirst({
            where: { telegramAuthToken: hash, telegramAuthTokenExpiresAt: { gt: now }, isActive: true },
            select: { id: true, fullName: true },
        });
        if (!user)
            return { status: 'invalid' };
        const other = await this.prisma.user.findUnique({ where: { telegramChatId: chatId }, select: { id: true } });
        if (other && other.id !== user.id)
            return { status: 'chat_taken' };
        try {
            const claimed = await this.prisma.user.updateMany({
                where: { id: user.id, telegramAuthToken: hash, telegramAuthTokenExpiresAt: { gt: now } },
                data: { telegramChatId: chatId, telegramLinkedAt: now, telegramAuthToken: null, telegramAuthTokenExpiresAt: null },
            });
            return claimed.count === 1 ? { status: 'linked', fullName: user.fullName } : { status: 'invalid' };
        }
        catch (e) {
            if (e?.code === 'P2002')
                return { status: 'chat_taken' };
            throw e;
        }
    }
    async linkByContact(chatId, fromId, contact) {
        if (!fromId || contact.user_id !== fromId || String(fromId) !== chatId)
            return { status: 'not_own' };
        const phone = normalizeUzPhone(contact.phone_number);
        const user = phone ? await this.prisma.user.findUnique({ where: { phone }, select: { id: true, fullName: true, isActive: true } }) : null;
        if (!user || !user.isActive)
            return { status: 'not_found' };
        const other = await this.prisma.user.findUnique({ where: { telegramChatId: chatId }, select: { id: true } });
        if (other && other.id !== user.id)
            return { status: 'chat_taken' };
        try {
            await this.prisma.user.update({ where: { id: user.id }, data: { telegramChatId: chatId, telegramLinkedAt: new Date(), telegramAuthToken: null, telegramAuthTokenExpiresAt: null } });
            return { status: 'linked', fullName: user.fullName };
        }
        catch (e) {
            if (e?.code === 'P2002')
                return { status: 'chat_taken' };
            throw e;
        }
    }
    async unlinkByChat(chatId) {
        const r = await this.prisma.user.updateMany({
            where: { telegramChatId: chatId },
            data: { telegramChatId: null, telegramLinkedAt: null, telegramAuthToken: null, telegramAuthTokenExpiresAt: null },
        });
        return r.count > 0;
    }
};
exports.TelegramService = TelegramService;
exports.TelegramService = TelegramService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __param(2, (0, common_1.Inject)(telegram_api_1.TELEGRAM_API)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object])
], TelegramService);
//# sourceMappingURL=telegram.service.js.map