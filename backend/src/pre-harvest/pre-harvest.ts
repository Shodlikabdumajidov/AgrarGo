import { Prisma } from '@prisma/client';

/** Pre-Harvest (forvard shartnoma) hisob-kitoblari: sof funksiyalar, DB'siz. */
export const ADVANCE_MIN = 10;
export const ADVANCE_MAX = 30;
export const DEFAULT_PENALTY = 1; // asossiz yetkazmagan fermerga reyting jarimasi (penaltyPoints)

export class PreHarvestError extends Error {}

export interface PreHarvestInput {
  isPreHarvest?: boolean;
  expectedHarvestDate?: string | Date | null;
  advancePercent?: number | null;
  pricePerKg: number | string;
}

/** Validatsiya + e'lon maydonlari: narx qotiriladi (lockedPricePerKg). Pre-Harvest bo'lmasa hammasi tozalanadi. */
export function preHarvestData(i: PreHarvestInput, now = new Date()) {
  if (!i.isPreHarvest) return { isPreHarvest: false, expectedHarvestDate: null, advancePercent: null, lockedPricePerKg: null };
  const pct = Number(i.advancePercent);
  if (!Number.isInteger(pct) || pct < ADVANCE_MIN || pct > ADVANCE_MAX) throw new PreHarvestError(`Avans ${ADVANCE_MIN}% dan ${ADVANCE_MAX}% gacha bo'lishi kerak`);
  if (!i.expectedHarvestDate) throw new PreHarvestError('Kutilayotgan hosil sanasini kiriting');
  const d = new Date(i.expectedHarvestDate);
  if (Number.isNaN(d.getTime())) throw new PreHarvestError("Hosil sanasi noto'g'ri");
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (d.getTime() < today.getTime()) throw new PreHarvestError("Kutilayotgan hosil sanasi o'tmishda bo'lishi mumkin emas");
  return { isPreHarvest: true, expectedHarvestDate: d, advancePercent: pct, lockedPricePerKg: new Prisma.Decimal(i.pricePerKg).toDecimalPlaces(2) };
}

/** Avans va qoldiq: avans = jami x %, qoldiq = jami - avans (yaxlitlash xatosi yo'q). */
export function splitAdvance(total: Prisma.Decimal.Value, percent: number) {
  const t = new Prisma.Decimal(total);
  const advance = t.mul(percent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  return { advance, balance: t.sub(advance) };
}

/** Escrow'da hozir turgan (to'langan) summa: faqat avans yoki to'liq summa. */
export function paidSoFar(total: Prisma.Decimal.Value, percent: number | null | undefined, balancePaid: boolean) {
  if (!percent || balancePaid) return new Prisma.Decimal(total);
  return splitAdvance(total, percent).advance;
}
