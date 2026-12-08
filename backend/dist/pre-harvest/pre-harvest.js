"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PreHarvestError = exports.DEFAULT_PENALTY = exports.ADVANCE_MAX = exports.ADVANCE_MIN = void 0;
exports.preHarvestData = preHarvestData;
exports.splitAdvance = splitAdvance;
exports.paidSoFar = paidSoFar;
const client_1 = require("@prisma/client");
exports.ADVANCE_MIN = 10;
exports.ADVANCE_MAX = 30;
exports.DEFAULT_PENALTY = 1;
class PreHarvestError extends Error {
}
exports.PreHarvestError = PreHarvestError;
function preHarvestData(i, now = new Date()) {
    if (!i.isPreHarvest)
        return { isPreHarvest: false, expectedHarvestDate: null, advancePercent: null, lockedPricePerKg: null };
    const pct = Number(i.advancePercent);
    if (!Number.isInteger(pct) || pct < exports.ADVANCE_MIN || pct > exports.ADVANCE_MAX)
        throw new PreHarvestError(`Avans ${exports.ADVANCE_MIN}% dan ${exports.ADVANCE_MAX}% gacha bo'lishi kerak`);
    if (!i.expectedHarvestDate)
        throw new PreHarvestError('Kutilayotgan hosil sanasini kiriting');
    const d = new Date(i.expectedHarvestDate);
    if (Number.isNaN(d.getTime()))
        throw new PreHarvestError("Hosil sanasi noto'g'ri");
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    if (d.getTime() < today.getTime())
        throw new PreHarvestError("Kutilayotgan hosil sanasi o'tmishda bo'lishi mumkin emas");
    return { isPreHarvest: true, expectedHarvestDate: d, advancePercent: pct, lockedPricePerKg: new client_1.Prisma.Decimal(i.pricePerKg).toDecimalPlaces(2) };
}
function splitAdvance(total, percent) {
    const t = new client_1.Prisma.Decimal(total);
    const advance = t.mul(percent).div(100).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
    return { advance, balance: t.sub(advance) };
}
function paidSoFar(total, percent, balancePaid) {
    if (!percent || balancePaid)
        return new client_1.Prisma.Decimal(total);
    return splitAdvance(total, percent).advance;
}
//# sourceMappingURL=pre-harvest.js.map