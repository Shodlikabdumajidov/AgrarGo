"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramSmsProvider = void 0;
const common_1 = require("@nestjs/common");
const logger = new common_1.Logger('TelegramOtp');
class TelegramSmsProvider {
    constructor(prisma, api) {
        this.prisma = prisma;
        this.api = api;
        this.name = 'telegram';
    }
    async send(to, text) {
        const u = await this.prisma.user.findUnique({ where: { phone: to }, select: { telegramChatId: true, isActive: true } });
        if (!u?.telegramChatId || !u.isActive) {
            logger.warn(`${to.slice(0, 7)}*** uchun Telegram chat ulanmagan: kod yuborilmadi`);
            return { delivered: false };
        }
        await this.api.sendMessage(u.telegramChatId, `🔐 <b>AgrarGo</b>\n\n${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}`);
        return { delivered: true };
    }
}
exports.TelegramSmsProvider = TelegramSmsProvider;
//# sourceMappingURL=telegram-sms-provider.js.map