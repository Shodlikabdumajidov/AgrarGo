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
exports.SubscriptionService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const payment_provider_1 = require("../payment/provider/payment-provider");
const subscription_logic_1 = require("./subscription.logic");
let SubscriptionService = class SubscriptionService {
    constructor(prisma, provider) {
        this.prisma = prisma;
        this.provider = provider;
    }
    plans() {
        return {
            trialDays: subscription_logic_1.TRIAL_DAYS,
            periodDays: subscription_logic_1.PERIOD_DAYS,
            months: subscription_logic_1.ALLOWED_MONTHS,
            plans: [client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.MARKET].map((role) => ({ role, monthlyUzs: subscription_logic_1.MONTHLY_PRICE_UZS[role] })),
        };
    }
    status(user) {
        return (0, subscription_logic_1.computeSubscription)(user);
    }
    async pay(user, months) {
        const monthly = subscription_logic_1.MONTHLY_PRICE_UZS[user.role];
        if (!monthly)
            throw new common_1.ForbiddenException("Bu rol uchun obuna talab qilinmaydi");
        const amount = monthly * months;
        const charge = await this.provider.charge({ paymentId: `sub-${user.id}`, amount: String(amount), currency: 'UZS' });
        const payment = await this.prisma.$transaction(async (tx) => {
            const fresh = await tx.user.findUniqueOrThrow({ where: { id: user.id }, select: { role: true, trialEndsAt: true, subscriptionEndsAt: true } });
            const now = new Date();
            const info = (0, subscription_logic_1.computeSubscription)(fresh, now);
            const periodStart = info.accessEndsAt && info.accessEndsAt > now ? info.accessEndsAt : now;
            const periodEnd = (0, subscription_logic_1.addDays)(periodStart, subscription_logic_1.PERIOD_DAYS * months);
            await tx.user.update({ where: { id: user.id }, data: { subscriptionEndsAt: periodEnd } });
            return tx.subscriptionPayment.create({
                data: { userId: user.id, role: user.role, months, amount, provider: this.provider.name, providerRef: charge.ref, periodStart, periodEnd },
            });
        });
        const fresh = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
        return { payment: this.present(payment), subscription: this.status(fresh) };
    }
    async history(userId) {
        const rows = await this.prisma.subscriptionPayment.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50 });
        return rows.map((r) => this.present(r));
    }
    present(p) {
        return {
            id: p.id, months: p.months, amountUzs: Number(p.amount),
            breakdown: { productPrice: 0, deliveryFee: 0, serviceFee: Number(p.amount), totalPrice: Number(p.amount), currency: 'UZS' }, provider: p.provider, providerRef: p.providerRef,
            periodStart: p.periodStart, periodEnd: p.periodEnd, createdAt: p.createdAt,
        };
    }
};
exports.SubscriptionService = SubscriptionService;
exports.SubscriptionService = SubscriptionService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(payment_provider_1.PAYMENT_PROVIDER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], SubscriptionService);
//# sourceMappingURL=subscription.service.js.map