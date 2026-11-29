import { Prisma } from '@prisma/client';

const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);
const part = (v: Prisma.Decimal.Value, num: number, den: number) => D(v).mul(num).div(den).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

export type DeliveryPolicy = 'KEEP' | 'PRORATE';

export interface DamageInput {
  amount: Prisma.Decimal.Value; // mahsulot summasi (fermerga tegishli)
  deliveryFee: Prisma.Decimal.Value;
  serviceFee: Prisma.Decimal.Value;
  feeAmount: Prisma.Decimal.Value; // omborxona xizmat haqi (mahsulot summasi ichida)
  cashbackUsed: Prisma.Decimal.Value;
  isLocal: boolean;
}

/**
 * Ziyon (OS&D) bo'yicha escrow qayta hisoblash: "50 ta qutidan 5 tasi yaroqsiz" -> mahsulot summasining 5/50 qismi xaridorga qaytadi,
 * fermerga qolgan 45/50 qismi tushadi.
 *  - yo'l haqi: PRORATE bo'lsa shu nisbatda qirqiladi (yuk hali tashilmagan), KEEP bo'lsa haydovchi to'liq oladi (yo'l bosib o'tilgan)
 *  - platforma komissiyasi: faqat tashqi (bron/ombor) to'lovlarda va keshbeksiz bo'lsa nisbatan qirqiladi; chakana buyurtmada Hub/platforma haqlari o'zgarmaydi
 *  - tiyingacha yaxlitlanadi; qaytariladigan jami = mahsulot + yo'l haqi + komissiya qismi
 */
export function damageRefund(i: DamageInput, damagedBoxes: number, totalBoxes: number, policy: DeliveryPolicy) {
  if (!Number.isInteger(damagedBoxes) || !Number.isInteger(totalBoxes) || damagedBoxes < 1 || totalBoxes < 2 || damagedBoxes >= totalBoxes) {
    throw new RangeError("Yaroqsiz qutilar soni 1 dan jami qutilar sonidan kam bo'lishi kerak");
  }
  const goods = part(i.amount, damagedBoxes, totalBoxes);
  const delivery = policy === 'PRORATE' && !i.isLocal ? part(i.deliveryFee, damagedBoxes, totalBoxes) : D(0);
  const service = !i.isLocal && D(i.cashbackUsed).lte(0) ? part(i.serviceFee, damagedBoxes, totalBoxes) : D(0);
  const fee = D(i.feeAmount).gt(0) ? part(i.feeAmount, damagedBoxes, totalBoxes) : D(0);
  return { goods, delivery, service, fee, refund: goods.add(delivery).add(service) };
}

/**
 * Qadoqlash (PaaS) haqini fermer ulushidan ushlab qolish: har bir topshirish bo'yicha qolgan qarz (haq - allaqachon ushlangan) navbat bilan,
 * fermer ulushidan oshmaydigan miqdorda. Natija: har bir topshirishdan ushlangan summa.
 */
export function packagingDeductions(farmerShare: Prisma.Decimal.Value, dues: { id: string; due: Prisma.Decimal.Value }[]) {
  let room = D(farmerShare);
  const out: { id: string; take: Prisma.Decimal }[] = [];
  for (const d of dues) {
    if (room.lte(0)) break;
    const take = Prisma.Decimal.min(room, D(d.due));
    if (take.gt(0)) { out.push({ id: d.id, take }); room = room.sub(take); }
  }
  return { items: out, total: out.reduce((a, x) => a.add(x.take), D(0)) };
}

// ---------- Qisman qabul qilish (Partial Escrow) ----------

export type RejectionReasonName = 'DAMAGED_IN_TRANSIT' | 'LOW_QUALITY' | 'SHORTAGE';
/** Yo'lda ezilgan/buzilgan yuk: haydovchi yo'l haqining shuncha qismi moderator qaroriga qadar muzlatiladi (kafolat ushlanmasi) */
export const DRIVER_HOLD_RATE = new Prisma.Decimal('0.15');

export interface PartialSplitInput {
  /** Escrow'dagi mahsulot summasi (Payment.amount) */
  totalProductAmount: Prisma.Decimal.Value;
  /** Buyurtmadagi jami miqdor (kg) */
  totalQuantity: Prisma.Decimal.Value;
  /** Xaridor haqiqatda qabul qilgan miqdor (kg), 0 <= accepted < total */
  acceptedQuantity: Prisma.Decimal.Value;
  deliveryFee: Prisma.Decimal.Value;
  reason: RejectionReasonName;
}

export interface PartialSplit {
  rejectedQuantity: Prisma.Decimal;
  fermerPayout: Prisma.Decimal;
  buyerRefund: Prisma.Decimal;
  driverPayout: Prisma.Decimal;
  driverHold: Prisma.Decimal;
}

const half = (v: Prisma.Decimal) => v.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

/** Haydovchi yo'l haqi: DAMAGED_IN_TRANSIT bo'lmasa 100%; aks holda 15% ushlanma, qolgani darhol */
function driverSplit(deliveryFee: Prisma.Decimal.Value, reason: RejectionReasonName) {
  const fee = D(deliveryFee);
  const driverHold = reason === 'DAMAGED_IN_TRANSIT' ? half(fee.mul(DRIVER_HOLD_RATE)) : D(0);
  return { driverHold, driverPayout: fee.sub(driverHold) };
}

/**
 * Zero-leakage taqsimot: fermerPayout = amount * accepted / total (tiyingacha, HALF_UP);
 * buyerRefund = amount - fermerPayout (ayirma, shuning uchun fermerPayout + buyerRefund === amount, 1 tiyin ham farq qilmaydi).
 */
export function partialSplit(i: PartialSplitInput): PartialSplit {
  const total = D(i.totalQuantity), accepted = D(i.acceptedQuantity), amount = D(i.totalProductAmount);
  if (!total.gt(0)) throw new RangeError("Jami miqdor 0 dan katta bo'lishi kerak");
  if (accepted.lt(0) || accepted.gte(total)) throw new RangeError("Qabul qilingan miqdor 0 dan jami miqdordan kam bo'lishi kerak");
  if (accepted.decimalPlaces() > 2) throw new RangeError("Miqdor ko'pi bilan 2 xonali kasr bo'lishi mumkin");
  const fermerPayout = half(amount.mul(accepted).div(total));
  return { rejectedQuantity: total.sub(accepted), fermerPayout, buyerRefund: amount.sub(fermerPayout), ...driverSplit(i.deliveryFee, i.reason) };
}

/** Moderator qarori: fermer ulushi foizi (0..100) — mahsulot summasidan; qolgani xaridorga */
export function percentSplit(totalProductAmount: Prisma.Decimal.Value, farmerPercent: number, deliveryFee: Prisma.Decimal.Value, reason: RejectionReasonName) {
  if (!Number.isInteger(farmerPercent) || farmerPercent < 0 || farmerPercent > 100) throw new RangeError("Foiz 0 dan 100 gacha butun son bo'lishi kerak");
  const amount = D(totalProductAmount);
  const fermerPayout = half(amount.mul(farmerPercent).div(100));
  return { fermerPayout, buyerRefund: amount.sub(fermerPayout), ...driverSplit(deliveryFee, reason) };
}

// ---- Hududiy Agent (Proxy-Listing): uch tomonlama zero-leakage taqsimot ----
export const AGENT_RATE_MIN = 0.005;
export const AGENT_RATE_MAX = 0.05;
export const AGENT_RATE_DEFAULT = 0.02;

export interface AgentSplit { agentPayout: Prisma.Decimal; farmerNetPayout: Prisma.Decimal }

/**
 * agentPayout = round(fermerGrossPayout * rate) — butun so'mgacha (HALF_UP), farmerNetPayout = fermerGrossPayout - agentPayout (ayirma).
 * Shuning uchun agentPayout + farmerNetPayout === fermerGrossPayout har doim aniq (1 tiyin ham yo'qolmaydi).
 */
export function agentSplit(fermerGrossPayout: Prisma.Decimal.Value, rate: Prisma.Decimal.Value): AgentSplit {
  const gross = D(fermerGrossPayout), r = D(rate);
  if (gross.lt(0)) throw new RangeError("Fermer ulushi manfiy bo'lishi mumkin emas");
  if (r.lt(0) || r.gt(AGENT_RATE_MAX)) throw new RangeError('Komissiya ulushi 0 dan 5% gacha bo\'lishi kerak');
  const agentPayout = gross.mul(r).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);
  return { agentPayout, farmerNetPayout: gross.sub(agentPayout) };
}
