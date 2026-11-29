"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.localQuote = localQuote;
exports.localSplits = localSplits;
exports.codesMatch = codesMatch;
exports.splitCourierFee = splitCourierFee;
exports.withCourierFee = withCourierFee;
const client_1 = require("@prisma/client");
const D = (v) => new client_1.Prisma.Decimal(v);
const roundUp100 = (v) => v.div(100).ceil().mul(100);
function localQuote(cfg, quantityKg, pricePerKg) {
    const productAmount = D(quantityKg).mul(pricePerKg).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
    const hubFee = roundUp100(client_1.Prisma.Decimal.max(D(cfg.hubMin), productAmount.mul(cfg.hubPercent).div(100)));
    const courierFee = D(cfg.courierFee);
    const serviceFee = roundUp100(client_1.Prisma.Decimal.max(D(cfg.serviceMin), productAmount.mul(cfg.servicePercent).div(100)));
    return { productAmount, hubFee, courierFee, serviceFee, total: productAmount.add(hubFee).add(courierFee).add(serviceFee) };
}
function localSplits(q, cashbackUsed = 0) {
    return [
        { party: 'FARMER', amount: q.productAmount },
        { party: 'HUB', amount: q.hubFee },
        { party: 'COURIER', amount: q.courierFee },
        { party: 'PLATFORM', amount: q.serviceFee.sub(cashbackUsed) },
    ];
}
function codesMatch(a, b) {
    if (a.length !== b.length)
        return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++)
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}
function splitCourierFee(fee, n) {
    const total = D(fee);
    if (n <= 1)
        return [total];
    const cents = total.mul(100).toDecimalPlaces(0, client_1.Prisma.Decimal.ROUND_HALF_UP);
    const base = cents.div(n).floor();
    const rem = cents.minus(base.mul(n)).toNumber();
    return Array.from({ length: n }, (_, i) => base.plus(i < rem ? 1 : 0).div(100));
}
function withCourierFee(q, courierFee) {
    return { ...q, courierFee, total: q.productAmount.add(q.hubFee).add(courierFee).add(q.serviceFee) };
}
//# sourceMappingURL=local-pricing.js.map