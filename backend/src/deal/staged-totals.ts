import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * BOSQICHLI bitimlar aylanmasi (legacy escrow'dan ALOHIDA): tasdiqlangan (APPROVED) bo'nak (DEPOSIT) va qoldiq (FINAL) cheklari.
 * Ajratish mezoni: Booking.stagedPayment = true. Bunday bronning Payment yozuvi hech qachon HELD/RELEASED bo'lmaydi
 * (payment.service staged bronda escrow'ga o'tkazishni rad etadi), shuning uchun legacy summalar bilan ikki marta sanalmaydi.
 * Bekor qilingan (dealStage=CANCELLED) bitimlar aylanmaga kirmaydi: ularning bo'nagi qo'lda qaytariladi.
 *
 * ASOS (legacy bilan bir xil): aylanma (`product`, `deposit`, `final`, `total`) faqat MAHSULOT summasi (Payment.amount).
 * Xaridor har chekda to'lagan jami (mahsulot + yetkazish + xizmat + hub) bronning to'lov tarkibiga mutanosib bo'linadi:
 *   ulush = chek summasi × (tarkib qismi / bron jami). Yetkazish va xizmat haqi alohida (`deliveryTotal`, `serviceFeeTotal`, `hubFeeTotal`).
 * Hisob PostgreSQL numeric'da (float yo'q).
 */
export interface StagedTurnover {
  deposit: Prisma.Decimal; final: Prisma.Decimal; total: Prisma.Decimal; // mahsulot summasi bo'yicha
  deliveryTotal: Prisma.Decimal; serviceFeeTotal: Prisma.Decimal; hubFeeTotal: Prisma.Decimal;
  grossPaid: Prisma.Decimal; // xaridor to'lagan jami (aylanma emas, ma'lumot uchun)
  deals: number;
}

export async function stagedTurnover(prisma: PrismaService, o: { from?: Date; to?: Date; toExclusive?: boolean; marketId?: string; farmerId?: string } = {}): Promise<StagedTurnover> {
  const conds: Prisma.Sql[] = [Prisma.sql`dp."status" = 'APPROVED'`, Prisma.sql`b."stagedPayment" = true`, Prisma.sql`b."dealStage" IS DISTINCT FROM 'CANCELLED'`];
  if (o.from) conds.push(Prisma.sql`dp."verifiedAt" >= ${o.from}`);
  if (o.to) conds.push(o.toExclusive ? Prisma.sql`dp."verifiedAt" < ${o.to}` : Prisma.sql`dp."verifiedAt" <= ${o.to}`);
  if (o.marketId) conds.push(Prisma.sql`b."marketId" = ${o.marketId}`);
  if (o.farmerId) conds.push(Prisma.sql`pr."farmerId" = ${o.farmerId}`);
  const share = (col: string) => Prisma.sql`dp."amount" * p.${Prisma.raw(`"${col}"`)} / NULLIF(p."amount" + p."deliveryFee" + p."serviceFee" + p."hubFee", 0)`;
  const rows = await prisma.$queryRaw<{ stage: string; product: Prisma.Decimal; delivery: Prisma.Decimal; service: Prisma.Decimal; hub: Prisma.Decimal; gross: Prisma.Decimal; deals: bigint }[]>(Prisma.sql`
    SELECT dp."paymentStage"::text AS stage,
      COALESCE(sum(${share('amount')}), 0) AS product, COALESCE(sum(${share('deliveryFee')}), 0) AS delivery,
      COALESCE(sum(${share('serviceFee')}), 0) AS service, COALESCE(sum(${share('hubFee')}), 0) AS hub,
      COALESCE(sum(dp."amount"), 0) AS gross, count(DISTINCT b.id) AS deals
    FROM "DealPayment" dp JOIN "Booking" b ON b.id = dp."dealId" JOIN "Payment" p ON p."bookingId" = b.id JOIN "Product" pr ON pr.id = b."productId"
    WHERE ${Prisma.join(conds, ' AND ')} GROUP BY 1`);
  const D = (v: Prisma.Decimal.Value | undefined) => new Prisma.Decimal(v ?? 0);
  const at = (st: string) => rows.find((r) => r.stage === st);
  const all = (k: 'product' | 'delivery' | 'service' | 'hub' | 'gross') => rows.reduce((a, r) => a.add(D(r[k])), D(0));
  const dealIds = await prisma.$queryRaw<{ c: bigint }[]>(Prisma.sql`
    SELECT count(DISTINCT b.id) AS c FROM "DealPayment" dp JOIN "Booking" b ON b.id = dp."dealId" JOIN "Product" pr ON pr.id = b."productId" WHERE ${Prisma.join(conds, ' AND ')}`);
  const r2 = (d: Prisma.Decimal) => d.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  return {
    deposit: r2(D(at('DEPOSIT')?.product)), final: r2(D(at('FINAL')?.product)), total: r2(all('product')),
    deliveryTotal: r2(all('delivery')), serviceFeeTotal: r2(all('service')), hubFeeTotal: r2(all('hub')), grossPaid: r2(all('gross')), deals: Number(dealIds[0]?.c ?? 0),
  };
}
