import { Prisma } from '@prisma/client';

/** Tara ijarasi (GOST 17812-72 yashiklar, GOST 21133-87 poddonlar): narxlar va hisob-kitob, sof funksiyalar. */
export type TareTypeKey = 'PLASTIC_CRATE_600x400' | 'WOOD_CRATE_STD' | 'EURO_PALLET_1200x800';

export const TARE_CATALOG: Record<TareTypeKey, { rentPerDay: number; deposit: number; gost: string; capacityKg?: number }> = {
  PLASTIC_CRATE_600x400: { rentPerDay: 300, deposit: 25_000, gost: 'GOST 17812-72', capacityKg: 20 },
  WOOD_CRATE_STD: { rentPerDay: 200, deposit: 15_000, gost: 'GOST 17812-72' },
  EURO_PALLET_1200x800: { rentPerDay: 1_500, deposit: 90_000, gost: 'GOST 21133-87' },
};

export class TareError extends Error {}

export function tareQuote(type: string, quantity: number, rentalDays: number) {
  const c = TARE_CATALOG[type as TareTypeKey];
  if (!c) throw new TareError("Noma'lum tara turi");
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100_000) throw new TareError("Miqdor 1 dan 100000 gacha butun son bo'lishi kerak");
  if (!Number.isInteger(rentalDays) || rentalDays < 1 || rentalDays > 365) throw new TareError("Ijara muddati 1 dan 365 kungacha bo'lishi kerak");
  const dailyRent = new Prisma.Decimal(c.rentPerDay).mul(quantity);
  return { dailyRent, totalRentFee: dailyRent.mul(rentalDays), depositAmount: new Prisma.Decimal(c.deposit).mul(quantity) };
}

/** Qaytarishda: butun tara qaytsa depozit 100% qaytadi; shikastlangan bo'lsa depozit ijarachidan ushlanadi (provayderga o'tadi). */
export function tareSettlement(depositAmount: Prisma.Decimal.Value, outcome: 'RETURNED' | 'DAMAGED') {
  const d = new Prisma.Decimal(depositAmount);
  return outcome === 'RETURNED' ? { refund: d, forfeit: new Prisma.Decimal(0) } : { refund: new Prisma.Decimal(0), forfeit: d };
}
