"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppThrottlerGuard = void 0;
exports.formatWait = formatWait;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
function formatWait(seconds) {
    const s = Math.max(1, Math.ceil(seconds));
    if (s < 60)
        return `${s} soniya`;
    const m = Math.ceil(s / 60);
    if (m < 60)
        return `${m} daqiqa`;
    return `${Math.ceil(m / 60)} soat`;
}
let AppThrottlerGuard = class AppThrottlerGuard extends throttler_1.ThrottlerGuard {
    async throwThrottlingException(context, detail) {
        const res = context.switchToHttp().getResponse();
        const wait = Math.max(1, detail.isBlocked ? detail.timeToBlockExpire : detail.timeToExpire);
        res.setHeader('Retry-After', String(wait));
        throw new common_1.HttpException({
            statusCode: common_1.HttpStatus.TOO_MANY_REQUESTS,
            error: 'Too Many Requests',
            message: `Juda ko'p urinish. ${formatWait(wait)}dan keyin qayta urinib ko'ring.`,
        }, common_1.HttpStatus.TOO_MANY_REQUESTS);
    }
};
exports.AppThrottlerGuard = AppThrottlerGuard;
exports.AppThrottlerGuard = AppThrottlerGuard = __decorate([
    (0, common_1.Injectable)()
], AppThrottlerGuard);
//# sourceMappingURL=app-throttler.guard.js.map