"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CURRENCY = void 0;
exports.computeAmount = computeAmount;
exports.createPaymentForBooking = createPaymentForBooking;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
exports.CURRENCY = 'UZS';
function computeAmount(quantityKg, pricePerKg) {
    return new client_1.Prisma.Decimal(quantityKg).mul(pricePerKg).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
}
async function createPaymentForBooking(tx, bookingId, pricing) {
    const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: { quantityKg: true, pricePerKg: true, deliveryPayer: true, product: { select: { isPreHarvest: true, advancePercent: true, farmer: { select: { region: true } } } }, market: { select: { region: true } } },
    });
    const gross = computeAmount(booking.quantityKg, booking.pricePerKg);
    const q = pricing.quote(booking.product.farmer.region, booking.market.region, gross, booking.quantityKg);
    const farmerPays = booking.deliveryPayer === client_1.DeliveryPayer.FARMER;
    if (farmerPays && q.deliveryFee.gte(gross))
        throw new common_1.ConflictException("Yetkazib berish haqi mahsulot narxidan kam bo'lishi kerak (yetkazish fermer hisobidan). Narxni oshiring yoki yetkazishni xaridorga o'tkazing");
    const amount = farmerPays ? gross.sub(q.deliveryFee) : gross;
    return tx.payment.create({
        data: {
            bookingId,
            amount,
            advancePercent: booking.product.isPreHarvest ? booking.product.advancePercent : null,
            deliveryPayer: booking.deliveryPayer,
            deliveryFee: q.deliveryFee,
            serviceFee: q.serviceFee,
            distanceKm: q.distanceKm,
            currency: exports.CURRENCY,
            status: client_1.PaymentStatus.PENDING,
            provider: 'simulated',
            events: { create: { status: client_1.PaymentStatus.PENDING, actor: 'SYSTEM', note: 'Bron tasdiqlandi, to\'lov kutilmoqda' } },
        },
    });
}
//# sourceMappingURL=payment.factory.js.map