"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.payDecision = payDecision;
exports.releaseDecision = releaseDecision;
exports.refundDecision = refundDecision;
const client_1 = require("@prisma/client");
const HOUR = 3_600_000;
const deny = (reason) => ({ allowed: false, reason });
function payDecision(actor, ctx) {
    if (actor !== 'MARKET')
        return deny("To'lovni faqat xaridor (market) amalga oshiradi");
    if (ctx.paymentStatus !== client_1.PaymentStatus.PENDING && ctx.paymentStatus !== client_1.PaymentStatus.PAYMENT_REJECTED)
        return deny(`To'lov allaqachon amalga oshirilgan yoki yopilgan (holati: ${ctx.paymentStatus})`);
    if (ctx.shipmentStatus === client_1.ShipmentStatus.CANCELLED)
        return deny('Buyurtma bekor qilingan');
    return { allowed: true };
}
function releaseDecision(actor, ctx) {
    if (ctx.paymentStatus !== client_1.PaymentStatus.HELD) {
        return deny(`Pul escrow'da emas (to'lov holati: ${ctx.paymentStatus})`);
    }
    if (actor === 'ADMIN')
        return { allowed: true };
    if (ctx.shipmentStatus !== client_1.ShipmentStatus.DELIVERED) {
        return deny('Pul faqat yuk yetkazib berilgandan keyin chiqariladi');
    }
    if (actor === 'MARKET')
        return { allowed: true };
    const deliveredAt = ctx.deliveredAt?.getTime();
    if (deliveredAt === undefined)
        return deny('Yetkazib berilgan vaqt noma\'lum');
    const readyAt = deliveredAt + ctx.graceHours * HOUR;
    if (ctx.now.getTime() < readyAt) {
        const left = Math.ceil((readyAt - ctx.now.getTime()) / HOUR);
        return deny(`Xaridor tasdiqlashi uchun ${ctx.graceHours} soat kutiladi (qolgan: taxminan ${left} soat)`);
    }
    return { allowed: true };
}
function refundDecision(actor, ctx) {
    const ship = ctx.shipmentStatus;
    const notDeparted = ship === client_1.ShipmentStatus.OPEN || ship === client_1.ShipmentStatus.LOADING;
    if (ctx.paymentStatus === client_1.PaymentStatus.PENDING || ctx.paymentStatus === client_1.PaymentStatus.PAYMENT_REJECTED) {
        return { allowed: true, effect: 'CANCEL_ORDER', target: client_1.PaymentStatus.CANCELLED };
    }
    if (ctx.paymentStatus === client_1.PaymentStatus.PAYMENT_REVIEW) {
        return actor === 'ADMIN' ? { allowed: true, effect: 'CANCEL_ORDER', target: client_1.PaymentStatus.CANCELLED } : deny("Chekingiz tekshirilmoqda. Tasdiqlanishini kuting yoki administratorga murojaat qiling");
    }
    if (ctx.paymentStatus !== client_1.PaymentStatus.HELD) {
        return deny(`Qaytarib bo'lmaydi (to'lov holati: ${ctx.paymentStatus})`);
    }
    if (actor === 'ADMIN') {
        return { allowed: true, effect: notDeparted ? 'CANCEL_ORDER' : 'MONEY_ONLY', target: client_1.PaymentStatus.REFUNDED };
    }
    if (actor === 'FARMER') {
        if (notDeparted)
            return { allowed: true, effect: 'CANCEL_ORDER', target: client_1.PaymentStatus.REFUNDED };
        return deny("Yuk yo'lga chiqqandan keyin pulni faqat administrator qaytara oladi");
    }
    if (ship === client_1.ShipmentStatus.OPEN)
        return { allowed: true, effect: 'CANCEL_ORDER', target: client_1.PaymentStatus.REFUNDED };
    return deny("Haydovchi biriktirilgandan keyin xaridor bekor qila olmaydi. Administratorga murojaat qiling");
}
//# sourceMappingURL=payment.policy.js.map