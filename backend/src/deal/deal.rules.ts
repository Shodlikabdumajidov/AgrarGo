import { Prisma } from '@prisma/client';
import { DealStage } from '@prisma/client';

/** Ruxsat etilgan nobud (%): pomidor 12, kartoshka 3, qolganlari 5. Toifa va e'lon nomi bo'yicha aniqlanadi (uz/ru/en). */
export function allowedSpoilagePercent(category?: string | null, name?: string | null): number {
  const t = `${category ?? ''} ${name ?? ''}`.toLowerCase();
  if (/pomidor|tomat|помидор|томат/.test(t)) return 12;
  if (/kartoshk|картош|картоф|potato/.test(t)) return 3;
  return 5;
}

export const DEPOSIT_MIN = 10;
export const DEPOSIT_MAX = 20;
export const DISPUTE_WINDOW_MS = 2 * 3_600_000;
export const REQUIRED_LOADING_PHOTOS = 3;
/** Yuklash dalillari tartibi: umumiy ko'rinish, yaqin plan, tarozi */
export const LOADING_PHOTO_FIELDS = ['overview', 'closeup', 'scale'] as const;

/** Bosqichli bitimda ruxsat etilgan o'tishlar (faqat oldinga; bekor qilish istalgan faol bosqichdan) */
const NEXT: Record<DealStage, DealStage[]> = {
  DEPOSIT_PENDING: ['DEPOSIT_PAID', 'CANCELLED'],
  DEPOSIT_PAID: ['LOADED', 'CANCELLED'],
  LOADED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: ['FINAL_PENDING', 'COMPLETED', 'CANCELLED'],
  FINAL_PENDING: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
export const canTransition = (from: DealStage, to: DealStage) => NEXT[from].includes(to);

/**
 * Bo'nak va qoldiq summalari: HAMMASI Decimal'da (float yo'q). Bo'nak butun so'mga yaxlitlanadi (ROUND_HALF_UP), qoldiq = jami - bo'nak
 * (tiyin aniqligi saqlanadi), shuning uchun deposit + remaining = total aniq tenglik.
 */
export function splitDeposit(total: Prisma.Decimal.Value, percent: number) {
  const t = new Prisma.Decimal(total);
  const depositAmount = t.mul(percent).div(100).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
  return { depositAmount, remainingAmount: t.sub(depositAmount) };
}

/** E'tiroz oynasi: yetkazilgandan +2 soat */
export const disputeDeadlineOf = (deliveredAt: Date) => new Date(deliveredAt.getTime() + DISPUTE_WINDOW_MS);

/**
 * Nizo ochish mumkinmi: oyna yopilgan (muddat o'tgan yoki xaridor qabulni tasdiqlagan) bo'lsa — yo'q;
 * ko'rsatilgan nobud ruxsat etilgan foizdan oshmasa — yo'q (rad etiladi).
 */
export function disputeVerdict(o: { now: Date; deadline: Date | null; receiptAcceptedAt: Date | null; spoilagePercent: number; allowedPercent: number }):
  { ok: true } | { ok: false; reason: 'NOT_DELIVERED' | 'CLOSED_ACCEPTED' | 'CLOSED_DEADLINE' | 'WITHIN_ALLOWED' } {
  if (!o.deadline) return { ok: false, reason: 'NOT_DELIVERED' };
  if (o.receiptAcceptedAt) return { ok: false, reason: 'CLOSED_ACCEPTED' };
  if (o.now.getTime() > o.deadline.getTime()) return { ok: false, reason: 'CLOSED_DEADLINE' };
  if (o.spoilagePercent <= o.allowedPercent) return { ok: false, reason: 'WITHIN_ALLOWED' };
  return { ok: true };
}
