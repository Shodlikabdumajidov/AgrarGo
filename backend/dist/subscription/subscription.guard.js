"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionGuard = void 0;
const common_1 = require("@nestjs/common");
const subscription_logic_1 = require("./subscription.logic");
let SubscriptionGuard = class SubscriptionGuard {
    canActivate(context) {
        const user = context.switchToHttp().getRequest().user;
        if (!user)
            return true;
        const info = (0, subscription_logic_1.computeSubscription)(user);
        if (info.hasAccess)
            return true;
        throw new common_1.HttpException({
            statusCode: common_1.HttpStatus.PAYMENT_REQUIRED,
            code: 'SUBSCRIPTION_REQUIRED',
            message: "Bepul sinov muddati tugadi. Davom etish uchun obunani uzaytiring",
            error: 'Payment Required',
            priceUzs: info.priceUzs,
        }, common_1.HttpStatus.PAYMENT_REQUIRED);
    }
};
exports.SubscriptionGuard = SubscriptionGuard;
exports.SubscriptionGuard = SubscriptionGuard = __decorate([
    (0, common_1.Injectable)()
], SubscriptionGuard);
//# sourceMappingURL=subscription.guard.js.map