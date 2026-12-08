"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TareError = exports.TARE_CATALOG = void 0;
exports.tareQuote = tareQuote;
exports.tareSettlement = tareSettlement;
const client_1 = require("@prisma/client");
exports.TARE_CATALOG = {
    PLASTIC_CRATE_600x400: { rentPerDay: 300, deposit: 25_000, gost: 'GOST 17812-72', capacityKg: 20 },
    WOOD_CRATE_STD: { rentPerDay: 200, deposit: 15_000, gost: 'GOST 17812-72' },
    EURO_PALLET_1200x800: { rentPerDay: 1_500, deposit: 90_000, gost: 'GOST 21133-87' },
};
class TareError extends Error {
}
exports.TareError = TareError;
function tareQuote(type, quantity, rentalDays) {
    const c = exports.TARE_CATALOG[type];
    if (!c)
        throw new TareError("Noma'lum tara turi");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100_000)
        throw new TareError("Miqdor 1 dan 100000 gacha butun son bo'lishi kerak");
    if (!Number.isInteger(rentalDays) || rentalDays < 1 || rentalDays > 365)
        throw new TareError("Ijara muddati 1 dan 365 kungacha bo'lishi kerak");
    const dailyRent = new client_1.Prisma.Decimal(c.rentPerDay).mul(quantity);
    return { dailyRent, totalRentFee: dailyRent.mul(rentalDays), depositAmount: new client_1.Prisma.Decimal(c.deposit).mul(quantity) };
}
function tareSettlement(depositAmount, outcome) {
    const d = new client_1.Prisma.Decimal(depositAmount);
    return outcome === 'RETURNED' ? { refund: d, forfeit: new client_1.Prisma.Decimal(0) } : { refund: new client_1.Prisma.Decimal(0), forfeit: d };
}
//# sourceMappingURL=tare.js.map