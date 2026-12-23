"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.consumeDailyOtpQuota = consumeDailyOtpQuota;
const common_1 = require("@nestjs/common");
const log_1 = require("../common/log");
const DAY_MS = 24 * 3_600_000;
async function consumeDailyOtpQuota(prisma, phone, limit) {
    const since = new Date(Date.now() - DAY_MS);
    const used = await prisma.otpSend.count({ where: { phone, createdAt: { gte: since } } });
    if (used >= limit) {
        (0, log_1.logEvent)('sms', 'daily_limit', { phone: `${phone.slice(0, 7)}***`, limit });
        throw new common_1.HttpException(`Bugungi SMS kodlar limiti tugadi (kuniga ${limit} ta). Ertaga qayta urinib ko'ring`, common_1.HttpStatus.TOO_MANY_REQUESTS);
    }
    await prisma.otpSend.create({ data: { phone } });
    if (Math.random() < 0.02)
        await prisma.otpSend.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 2 * DAY_MS) } } });
}
//# sourceMappingURL=otp-daily-limit.js.map