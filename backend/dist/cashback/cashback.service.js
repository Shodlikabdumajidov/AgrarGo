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
exports.CashbackService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const cashback_math_1 = require("./cashback.math");
const D = (v) => new client_1.Prisma.Decimal(v);
let CashbackService = class CashbackService {
    constructor(prisma, env) {
        this.prisma = prisma;
        this.env = env;
    }
    get rates() {
        return { buyer: this.env.CASHBACK_BUYER_PERCENT, farmer: this.env.CASHBACK_FARMER_PERCENT, driver: this.env.CASHBACK_DRIVER_PERCENT, maxSpendPercent: this.env.CASHBACK_MAX_SPEND_PERCENT };
    }
    async spendable(db, userId, serviceFee) {
        const u = await db.user.findUnique({ where: { id: userId }, select: { cashbackBalance: true } });
        return (0, cashback_math_1.maxSpendable)(u?.cashbackBalance ?? 0, serviceFee, this.env.CASHBACK_MAX_SPEND_PERCENT);
    }
    async credit(tx, userId, amount, type, source, description) {
        if (amount.lte(0))
            return false;
        const made = await tx.cashbackTransaction.createMany({ data: [{ userId, amount, type, sourceType: source.type, sourceId: source.id, description }], skipDuplicates: true });
        if (made.count === 0)
            return false;
        await tx.user.update({ where: { id: userId }, data: { cashbackBalance: { increment: amount } } });
        return true;
    }
    earn(tx, userId, base, percent, source, description) {
        if (!userId)
            return Promise.resolve(false);
        return this.credit(tx, userId, (0, cashback_math_1.cashbackAmount)(base, percent), client_1.CashbackType.EARNED, source, description);
    }
    async spend(tx, userId, amount, source, description) {
        if (amount.lte(0))
            return;
        const made = await tx.cashbackTransaction.createMany({ data: [{ userId, amount, type: client_1.CashbackType.SPENT, sourceType: source.type, sourceId: source.id, description }], skipDuplicates: true });
        if (made.count === 0)
            return;
        const rows = await tx.$queryRaw `UPDATE "User" SET "cashbackBalance" = "cashbackBalance" - ${amount} WHERE "id" = ${userId} AND "cashbackBalance" >= ${amount} RETURNING "id"`;
        if (!rows.length)
            throw new common_1.ConflictException("Keshbek balansi yetarli emas. Sahifani yangilang");
    }
    async restore(tx, userId, source) {
        const spent = await tx.cashbackTransaction.findUnique({ where: { userId_type_sourceType_sourceId: { userId, type: client_1.CashbackType.SPENT, sourceType: source.type, sourceId: source.id } } });
        if (!spent)
            return;
        await this.credit(tx, userId, spent.amount, client_1.CashbackType.REFUNDED, source, 'Bekor qilingan buyurtma: keshbek qaytdi');
    }
    async earnForPayment(tx, paymentId) {
        const p = await tx.payment.findUnique({
            where: { id: paymentId },
            select: {
                amount: true, feeAmount: true, deliveryFee: true,
                booking: { select: { id: true, market: { select: { userId: true } }, product: { select: { farmer: { select: { userId: true } } } }, shipment: { select: { id: true, driver: { select: { userId: true } } } } } },
                warehouseOrder: { select: { id: true, market: { select: { userId: true } }, item: { select: { farmer: { select: { userId: true } } } }, driver: { select: { userId: true } } } },
                localOrder: { select: { id: true, farmerId: true, consumer: { select: { userId: true } }, courier: { select: { userId: true } } } },
            },
        });
        if (!p)
            return;
        let src, buyer, farmer, driver;
        if (p.localOrder) {
            src = { type: 'LOCAL_ORDER', id: p.localOrder.id };
            buyer = p.localOrder.consumer.userId;
            driver = p.localOrder.courier?.userId;
            farmer = (await tx.farmer.findUnique({ where: { id: p.localOrder.farmerId }, select: { userId: true } }))?.userId;
        }
        else if (p.warehouseOrder) {
            src = { type: 'WAREHOUSE_ORDER', id: p.warehouseOrder.id };
            buyer = p.warehouseOrder.market.userId;
            farmer = p.warehouseOrder.item.farmer.userId;
            driver = p.warehouseOrder.driver?.userId;
        }
        else if (p.booking) {
            src = p.booking.shipment ? { type: 'SHIPMENT', id: p.booking.shipment.id } : { type: 'BOOKING', id: p.booking.id };
            buyer = p.booking.market.userId;
            farmer = p.booking.product.farmer.userId;
            driver = p.booking.shipment?.driver?.userId;
        }
        else
            return;
        const r = this.rates;
        await this.earn(tx, buyer, p.amount, r.buyer, src, 'Xarid uchun keshbek');
        await this.earn(tx, farmer, D(p.amount).sub(p.feeAmount), r.farmer, src, 'Sotuv uchun keshbek');
        await this.earn(tx, driver, p.deliveryFee, r.driver, src, "Yetkazib berish uchun keshbek");
    }
    async summary(userId, page = 1, limit = 30) {
        const [u, items, total] = await Promise.all([
            this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { cashbackBalance: true } }),
            this.prisma.cashbackTransaction.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
            this.prisma.cashbackTransaction.count({ where: { userId } }),
        ]);
        const sums = await this.prisma.cashbackTransaction.groupBy({ by: ['type'], where: { userId }, _sum: { amount: true } });
        const sum = (t) => Number(sums.find((x) => x.type === t)?._sum.amount ?? 0);
        return {
            balance: Number(u.cashbackBalance), currency: 'UZS', rates: this.rates,
            totals: { earned: sum(client_1.CashbackType.EARNED), spent: sum(client_1.CashbackType.SPENT), refunded: sum(client_1.CashbackType.REFUNDED) },
            total, page, limit,
            items: items.map((t) => ({ id: t.id, type: t.type, amount: Number(t.amount), sourceType: t.sourceType, sourceId: t.sourceId, description: t.description, createdAt: t.createdAt })),
        };
    }
};
exports.CashbackService = CashbackService;
exports.CashbackService = CashbackService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], CashbackService);
//# sourceMappingURL=cashback.service.js.map