"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cancelStagedDeal = cancelStagedDeal;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const stock_1 = require("../booking/stock");
const ltl_1 = require("../shipment/ltl");
async function cancelStagedDeal(tx, o) {
    await tx.$queryRaw `SELECT id FROM "Booking" WHERE id = ${o.bookingId} FOR UPDATE`;
    const b = await tx.booking.findUnique({
        where: { id: o.bookingId },
        select: { id: true, status: true, stagedPayment: true, dealStage: true, productId: true, quantityKg: true, manualRefundAmount: true,
            shipment: { select: { id: true, status: true } }, dealPayments: { select: { id: true, status: true, amount: true } } },
    });
    if (!b)
        throw new common_1.NotFoundException('Bitim topilmadi');
    if (!b.stagedPayment || !b.dealStage)
        throw new common_1.ConflictException("Bu bitim bosqichli to'lovda emas");
    if (b.dealStage === client_1.DealStage.CANCELLED)
        return { cancelled: true, manualRefundAmount: b.manualRefundAmount.toNumber(), alreadyCancelled: true };
    const stage = b.dealStage;
    if (stage !== client_1.DealStage.DEPOSIT_PENDING && stage !== client_1.DealStage.DEPOSIT_PAID && stage !== client_1.DealStage.LOADED) {
        throw new common_1.ConflictException("Yuk yo'lga chiqqan yoki bitim yakunlangan: bekor qilib bo'lmaydi. Muammo bo'lsa «Nizo» orqali murojaat qiling");
    }
    const ship = b.shipment;
    if (ship && ship.status !== client_1.ShipmentStatus.OPEN && ship.status !== client_1.ShipmentStatus.LOADING) {
        throw new common_1.ConflictException("Yuk yo'lga chiqqan: bekor qilib bo'lmaydi. Muammo bo'lsa «Nizo» orqali murojaat qiling");
    }
    const review = b.dealPayments.filter((p) => p.status === client_1.DealPaymentStatus.PENDING);
    const paid = b.dealPayments.filter((p) => p.status === client_1.DealPaymentStatus.APPROVED);
    if (review.length && o.actor !== 'ADMIN')
        throw new common_1.ConflictException("Chek tekshirilmoqda: tasdiqlanishini kuting yoki administratorga murojaat qiling");
    if (o.actor === 'SYSTEM' && (stage !== client_1.DealStage.DEPOSIT_PENDING || paid.length))
        throw new common_1.ConflictException("Bo'nak to'langan bitim avtomatik bekor qilinmaydi");
    if (stage === client_1.DealStage.LOADED && o.actor !== 'ADMIN')
        throw new common_1.ForbiddenException("Yuk yuklangan: bekor qilishni faqat administrator hal qiladi");
    if (o.actor === 'MARKET' && stage === client_1.DealStage.DEPOSIT_PAID && ship?.status !== client_1.ShipmentStatus.OPEN) {
        throw new common_1.ConflictException("Haydovchi biriktirilgandan keyin xaridor bekor qila olmaydi. Administratorga murojaat qiling");
    }
    const moved = await tx.booking.updateMany({ where: { id: b.id, dealStage: stage }, data: { dealStage: client_1.DealStage.CANCELLED, status: client_1.BookingStatus.CANCELLED } });
    if (moved.count === 0)
        throw new common_1.ConflictException("Bitim holati o'zgargan. Sahifani yangilang");
    if (ship) {
        const c = await tx.shipment.updateMany({ where: { id: ship.id, status: { in: [client_1.ShipmentStatus.OPEN, client_1.ShipmentStatus.LOADING] } }, data: { status: client_1.ShipmentStatus.CANCELLED } });
        if (c.count === 0)
            throw new common_1.ConflictException("Yuk holati o'zgargan. Qayta urinib ko'ring");
        await (0, ltl_1.restoreLtl)(tx, ship.id);
        await tx.shipmentEvent.create({ data: { shipmentId: ship.id, status: client_1.ShipmentStatus.CANCELLED } });
    }
    await tx.payment.updateMany({ where: { bookingId: b.id, status: { in: [client_1.PaymentStatus.PENDING, client_1.PaymentStatus.PAYMENT_REJECTED] } }, data: { status: client_1.PaymentStatus.CANCELLED } });
    if (review.length)
        await tx.dealPayment.updateMany({ where: { id: { in: review.map((p) => p.id) }, status: client_1.DealPaymentStatus.PENDING }, data: { status: client_1.DealPaymentStatus.REJECTED, rejectReason: 'Bitim bekor qilindi' } });
    await (0, stock_1.restoreStock)(tx, b.productId, b.quantityKg);
    const refund = paid.reduce((a, p) => a.add(p.amount), new client_1.Prisma.Decimal(0));
    const why = o.reason?.trim() || 'Bitim bekor qilindi';
    if (refund.gt(0)) {
        await tx.booking.update({ where: { id: b.id }, data: { manualRefundAmount: refund, manualRefundStatus: client_1.ManualRefundStatus.PENDING, manualRefundReason: `Bekor qilingan bitim: to'langan summani xaridorga qaytaring (${why})` } });
    }
    await tx.dealHistory.create({ data: { dealId: b.id, fromStatus: stage, toStatus: client_1.DealStage.CANCELLED, changedBy: o.actorId ? `${o.actor}:${o.actorId}` : o.actor, actorId: o.actorId ?? null, actorRole: o.actor,
            note: `${why}${refund.gt(0) ? ` · qo'lda qaytarilishi kerak: ${refund.toFixed(0)} so'm` : ''}` } });
    return { cancelled: true, manualRefundAmount: refund.toNumber() };
}
//# sourceMappingURL=deal-cancel.js.map