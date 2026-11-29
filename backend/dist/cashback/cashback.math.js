"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cashbackAmount = cashbackAmount;
exports.maxSpendable = maxSpendable;
exports.allocateCashback = allocateCashback;
const client_1 = require("@prisma/client");
const D = (v) => new client_1.Prisma.Decimal(v);
function cashbackAmount(base, percent) {
    if (percent <= 0)
        return D(0);
    return D(base).mul(percent).div(100).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_DOWN);
}
function maxSpendable(balance, serviceFee, maxPercent) {
    const cap = D(serviceFee).mul(maxPercent).div(100).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_DOWN);
    return client_1.Prisma.Decimal.min(D(balance).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_DOWN), cap).clamp(0, cap);
}
function allocateCashback(total, caps) {
    const capD = caps.map(D);
    const capSum = capD.reduce((a, c) => a.add(c), D(0));
    const want = client_1.Prisma.Decimal.min(D(total), capSum);
    if (want.lte(0) || capSum.lte(0))
        return capD.map(() => D(0));
    const parts = capD.map((c) => want.mul(c).div(capSum).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_DOWN));
    let rest = want.sub(parts.reduce((a, p) => a.add(p), D(0)));
    for (let i = 0; i < parts.length && rest.gt(0); i++) {
        const room = capD[i].sub(parts[i]);
        const add = client_1.Prisma.Decimal.min(room, rest);
        if (add.gt(0)) {
            parts[i] = parts[i].add(add);
            rest = rest.sub(add);
        }
    }
    return parts;
}
//# sourceMappingURL=cashback.math.js.map