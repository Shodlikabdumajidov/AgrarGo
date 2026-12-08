import { Prisma } from '@prisma/client';
import { PreHarvestError, paidSoFar, preHarvestData, splitAdvance } from './pre-harvest';
import { TareError, tareQuote, tareSettlement } from '../tare/tare';

const now = new Date('2026-05-01T10:00:00Z');
describe('Pre-Harvest va Tara ijarasi hisob-kitoblari', () => {
  it('Pre-Harvest: avans 10-30%, narx qotiriladi, o\'tmish sana rad etiladi', () => {
    const d = preHarvestData({ isPreHarvest: true, expectedHarvestDate: '2026-06-15', advancePercent: 20, pricePerKg: 4500 }, now);
    expect(d.advancePercent).toBe(20);
    expect(d.lockedPricePerKg!.toString()).toBe('4500');
    for (const p of [9, 31, 12.5]) expect(() => preHarvestData({ isPreHarvest: true, expectedHarvestDate: '2026-06-15', advancePercent: p, pricePerKg: 1 }, now)).toThrow(PreHarvestError);
    expect(() => preHarvestData({ isPreHarvest: true, expectedHarvestDate: '2026-04-01', advancePercent: 20, pricePerKg: 1 }, now)).toThrow(PreHarvestError);
    expect(preHarvestData({ isPreHarvest: false, advancePercent: 20, pricePerKg: 1 }).advancePercent).toBeNull();
  });
  it('Escrow: 20% avans + 80% qoldiq = jami; qoldiq to\'lanmaguncha escrow\'da faqat avans', () => {
    const { advance, balance } = splitAdvance('1000000.01', 20);
    expect(advance.toString()).toBe('200000'); // 200000.002 -> 200000.00
    expect(advance.add(balance).equals(new Prisma.Decimal('1000000.01'))).toBe(true);
    expect(paidSoFar(1_000_000, 20, false).toString()).toBe('200000');
    expect(paidSoFar(1_000_000, 20, true).toString()).toBe('1000000');
    expect(paidSoFar(1_000_000, null, false).toString()).toBe('1000000');
  });
  it('Tara: ijara va depozit (GOST 17812-72 / 21133-87)', () => {
    const p = tareQuote('PLASTIC_CRATE_600x400', 100, 5);
    expect(p.dailyRent.toString()).toBe('30000');
    expect(p.totalRentFee.toString()).toBe('150000');
    expect(p.depositAmount.toString()).toBe('2500000');
    expect(tareQuote('WOOD_CRATE_STD', 10, 3).totalRentFee.toString()).toBe('6000');
    const pal = tareQuote('EURO_PALLET_1200x800', 2, 10);
    expect([pal.totalRentFee.toString(), pal.depositAmount.toString()]).toEqual(['30000', '180000']);
    expect(() => tareQuote('BAG', 1, 1)).toThrow(TareError);
    expect(() => tareQuote('WOOD_CRATE_STD', 0, 1)).toThrow(TareError);
    expect(() => tareQuote('WOOD_CRATE_STD', 1, 400)).toThrow(TareError);
  });
  it('Tara depozit: butun qaytsa 100% qaytadi, shikastlansa ushlanadi', () => {
    expect(tareSettlement(25000, 'RETURNED').refund.toString()).toBe('25000');
    expect(tareSettlement(25000, 'DAMAGED').forfeit.toString()).toBe('25000');
  });
});
