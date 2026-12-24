"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stagedTurnover = stagedTurnover;
const client_1 = require("@prisma/client");
async function stagedTurnover(prisma, o = {}) {
    const deal = { stagedPayment: true, dealStage: { not: client_1.DealStage.CANCELLED },
        ...(o.marketId && { marketId: o.marketId }), ...(o.farmerId && { product: { farmerId: o.farmerId } }) };
    const where = { status: client_1.DealPaymentStatus.APPROVED, deal,
        ...((o.from || o.to) && { verifiedAt: { ...(o.from && { gte: o.from }), ...(o.to && (o.toExclusive ? { lt: o.to } : { lte: o.to })) } }) };
    const [rows, deals] = await Promise.all([
        prisma.dealPayment.groupBy({ by: ['paymentStage'], where, _sum: { amount: true } }),
        prisma.booking.count({ where: { ...deal, dealPayments: { some: where } } }),
    ]);
    const sum = (st) => rows.find((r) => r.paymentStage === st)?._sum.amount ?? new client_1.Prisma.Decimal(0);
    const deposit = sum(client_1.PaymentStage.DEPOSIT), final = sum(client_1.PaymentStage.FINAL);
    return { deposit, final, total: deposit.add(final), deals };
}
//# sourceMappingURL=staged-totals.js.map