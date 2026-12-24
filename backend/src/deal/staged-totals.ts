import { DealPaymentStatus, DealStage, PaymentStage, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * BOSQICHLI bitimlar aylanmasi (legacy escrow'dan ALOHIDA): tasdiqlangan (APPROVED) bo'nak (DEPOSIT) va qoldiq (FINAL) cheklari.
 * Ajratish mezoni: Booking.stagedPayment = true. Bunday bronning Payment yozuvi hech qachon HELD/RELEASED bo'lmaydi
 * (payment.service staged bronda escrow'ga o'tkazishni rad etadi), shuning uchun legacy summalar bilan ikki marta sanalmaydi.
 * Bekor qilingan (dealStage=CANCELLED) bitimlar aylanmaga kirmaydi: ularning bo'nagi qo'lda qaytariladi.
 * Summa asosi: xaridor to'lagan JAMI (mahsulot + yetkazish + xizmat), legacy `volume` esa faqat mahsulot summasi (Payment.amount).
 */
export interface StagedTurnover { deposit: Prisma.Decimal; final: Prisma.Decimal; total: Prisma.Decimal; deals: number }

export async function stagedTurnover(prisma: PrismaService, o: { from?: Date; to?: Date; toExclusive?: boolean; marketId?: string; farmerId?: string } = {}): Promise<StagedTurnover> {
  const deal: Prisma.BookingWhereInput = { stagedPayment: true, dealStage: { not: DealStage.CANCELLED },
    ...(o.marketId && { marketId: o.marketId }), ...(o.farmerId && { product: { farmerId: o.farmerId } }) };
  const where: Prisma.DealPaymentWhereInput = { status: DealPaymentStatus.APPROVED, deal,
    ...((o.from || o.to) && { verifiedAt: { ...(o.from && { gte: o.from }), ...(o.to && (o.toExclusive ? { lt: o.to } : { lte: o.to })) } }) };
  const [rows, deals] = await Promise.all([
    prisma.dealPayment.groupBy({ by: ['paymentStage'], where, _sum: { amount: true } }),
    prisma.booking.count({ where: { ...deal, dealPayments: { some: where } } }),
  ]);
  const sum = (st: PaymentStage) => rows.find((r) => r.paymentStage === st)?._sum.amount ?? new Prisma.Decimal(0);
  const deposit = sum(PaymentStage.DEPOSIT), final = sum(PaymentStage.FINAL);
  return { deposit, final, total: deposit.add(final), deals };
}
