"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const pre_harvest_1 = require("./pre-harvest");
const tare_1 = require("../tare/tare");
const now = new Date('2026-05-01T10:00:00Z');
describe('Pre-Harvest va Tara ijarasi hisob-kitoblari', () => {
    it('Pre-Harvest: avans 10-30%, narx qotiriladi, o\'tmish sana rad etiladi', () => {
        const d = (0, pre_harvest_1.preHarvestData)({ isPreHarvest: true, expectedHarvestDate: '2026-06-15', advancePercent: 20, pricePerKg: 4500 }, now);
        expect(d.advancePercent).toBe(20);
        expect(d.lockedPricePerKg.toString()).toBe('4500');
        for (const p of [9, 31, 12.5])
            expect(() => (0, pre_harvest_1.preHarvestData)({ isPreHarvest: true, expectedHarvestDate: '2026-06-15', advancePercent: p, pricePerKg: 1 }, now)).toThrow(pre_harvest_1.PreHarvestError);
        expect(() => (0, pre_harvest_1.preHarvestData)({ isPreHarvest: true, expectedHarvestDate: '2026-04-01', advancePercent: 20, pricePerKg: 1 }, now)).toThrow(pre_harvest_1.PreHarvestError);
        expect((0, pre_harvest_1.preHarvestData)({ isPreHarvest: false, advancePercent: 20, pricePerKg: 1 }).advancePercent).toBeNull();
    });
    it('Escrow: 20% avans + 80% qoldiq = jami; qoldiq to\'lanmaguncha escrow\'da faqat avans', () => {
        const { advance, balance } = (0, pre_harvest_1.splitAdvance)('1000000.01', 20);
        expect(advance.toString()).toBe('200000');
        expect(advance.add(balance).equals(new client_1.Prisma.Decimal('1000000.01'))).toBe(true);
        expect((0, pre_harvest_1.paidSoFar)(1_000_000, 20, false).toString()).toBe('200000');
        expect((0, pre_harvest_1.paidSoFar)(1_000_000, 20, true).toString()).toBe('1000000');
        expect((0, pre_harvest_1.paidSoFar)(1_000_000, null, false).toString()).toBe('1000000');
    });
    it('Tara: ijara va depozit (GOST 17812-72 / 21133-87)', () => {
        const p = (0, tare_1.tareQuote)('PLASTIC_CRATE_600x400', 100, 5);
        expect(p.dailyRent.toString()).toBe('30000');
        expect(p.totalRentFee.toString()).toBe('150000');
        expect(p.depositAmount.toString()).toBe('2500000');
        expect((0, tare_1.tareQuote)('WOOD_CRATE_STD', 10, 3).totalRentFee.toString()).toBe('6000');
        const pal = (0, tare_1.tareQuote)('EURO_PALLET_1200x800', 2, 10);
        expect([pal.totalRentFee.toString(), pal.depositAmount.toString()]).toEqual(['30000', '180000']);
        expect(() => (0, tare_1.tareQuote)('BAG', 1, 1)).toThrow(tare_1.TareError);
        expect(() => (0, tare_1.tareQuote)('WOOD_CRATE_STD', 0, 1)).toThrow(tare_1.TareError);
        expect(() => (0, tare_1.tareQuote)('WOOD_CRATE_STD', 1, 400)).toThrow(tare_1.TareError);
    });
    it('Tara depozit: butun qaytsa 100% qaytadi, shikastlansa ushlanadi', () => {
        expect((0, tare_1.tareSettlement)(25000, 'RETURNED').refund.toString()).toBe('25000');
        expect((0, tare_1.tareSettlement)(25000, 'DAMAGED').forfeit.toString()).toBe('25000');
    });
});
//# sourceMappingURL=pre-harvest-tare.spec.js.map