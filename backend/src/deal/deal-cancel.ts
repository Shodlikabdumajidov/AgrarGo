import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { BookingStatus, DealPaymentStatus, DealStage, ManualRefundStatus, PaymentStatus, Prisma, ShipmentStatus } from '@prisma/client';
import { restoreStock } from '../booking/stock';
import { restoreLtl } from '../shipment/ltl';

export type CancelActor = 'MARKET' | 'FARMER' | 'ADMIN' | 'SYSTEM';

export interface CancelResult { cancelled: true; manualRefundAmount: number; alreadyCancelled?: boolean }

/**
 * BOSQICHLI bitimni bekor qilish (to'lov HELD emas, DealPayment cheklari orqali yuritiladi).
 *  - Yuk faqat hali yo'lga chiqmagan bo'lsa (OPEN/LOADING) bekor qilinadi; yo'lda/yetkazilgan bo'lsa nizo (dispute) orqali.
 *  - Xaridor: bo'nak to'lanmagan yoki to'langan-u, haydovchi biriktirilmagan (yuk OPEN) bo'lsa. Fermer: yuklanmagan bo'lsa.
 *    Admin: yuklangan (LOADED) bo'lsa ham. SYSTEM (muddati o'tgan bron sweep): faqat bo'nak to'lanmagan bitim.
 *  - Tasdiqlangan (APPROVED) cheklar summasi qo'lda qaytariladi: manualRefundStatus=PENDING (admin «Qo'lda qaytarildi» bilan yopadi).
 *  - Tekshiruvdagi (PENDING) chek bo'lsa: faqat admin bekor qiladi, chek REJECTED bo'ladi.
 * Hammasi chaqiruvchining tranzaksiyasida; takroriy chaqiruv xavfsiz (allaqachon bekor -> alreadyCancelled).
 */
export async function cancelStagedDeal(tx: Prisma.TransactionClient, o: { bookingId: string; actor: CancelActor; actorId?: string; reason?: string }): Promise<CancelResult> {
  await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${o.bookingId} FOR UPDATE`;
  const b = await tx.booking.findUnique({
    where: { id: o.bookingId },
    select: { id: true, status: true, stagedPayment: true, dealStage: true, productId: true, quantityKg: true, manualRefundAmount: true,
      shipment: { select: { id: true, status: true } }, dealPayments: { select: { id: true, status: true, amount: true } } },
  });
  if (!b) throw new NotFoundException('Bitim topilmadi');
  if (!b.stagedPayment || !b.dealStage) throw new ConflictException("Bu bitim bosqichli to'lovda emas");
  if (b.dealStage === DealStage.CANCELLED) return { cancelled: true, manualRefundAmount: b.manualRefundAmount.toNumber(), alreadyCancelled: true };
  const stage = b.dealStage;
  if (stage !== DealStage.DEPOSIT_PENDING && stage !== DealStage.DEPOSIT_PAID && stage !== DealStage.LOADED) {
    throw new ConflictException("Yuk yo'lga chiqqan yoki bitim yakunlangan: bekor qilib bo'lmaydi. Muammo bo'lsa «Nizo» orqali murojaat qiling");
  }
  const ship = b.shipment;
  if (ship && ship.status !== ShipmentStatus.OPEN && ship.status !== ShipmentStatus.LOADING) {
    throw new ConflictException("Yuk yo'lga chiqqan: bekor qilib bo'lmaydi. Muammo bo'lsa «Nizo» orqali murojaat qiling");
  }
  const review = b.dealPayments.filter((p) => p.status === DealPaymentStatus.PENDING);
  const paid = b.dealPayments.filter((p) => p.status === DealPaymentStatus.APPROVED);
  if (review.length && o.actor !== 'ADMIN') throw new ConflictException("Chek tekshirilmoqda: tasdiqlanishini kuting yoki administratorga murojaat qiling");
  if (o.actor === 'SYSTEM' && (stage !== DealStage.DEPOSIT_PENDING || paid.length)) throw new ConflictException("Bo'nak to'langan bitim avtomatik bekor qilinmaydi");
  if (stage === DealStage.LOADED && o.actor !== 'ADMIN') throw new ForbiddenException("Yuk yuklangan: bekor qilishni faqat administrator hal qiladi");
  if (o.actor === 'MARKET' && stage === DealStage.DEPOSIT_PAID && ship?.status !== ShipmentStatus.OPEN) {
    throw new ConflictException("Haydovchi biriktirilgandan keyin xaridor bekor qila olmaydi. Administratorga murojaat qiling");
  }

  // 1) holat: faqat hozirgi bosqichdan (parallel chaqiruvlarga qarshi)
  const moved = await tx.booking.updateMany({ where: { id: b.id, dealStage: stage }, data: { dealStage: DealStage.CANCELLED, status: BookingStatus.CANCELLED } });
  if (moved.count === 0) throw new ConflictException("Bitim holati o'zgargan. Sahifani yangilang");
  // 2) yuk
  if (ship) {
    const c = await tx.shipment.updateMany({ where: { id: ship.id, status: { in: [ShipmentStatus.OPEN, ShipmentStatus.LOADING] } }, data: { status: ShipmentStatus.CANCELLED } });
    if (c.count === 0) throw new ConflictException("Yuk holati o'zgargan. Qayta urinib ko'ring");
    await restoreLtl(tx, ship.id);
    await tx.shipmentEvent.create({ data: { shipmentId: ship.id, status: ShipmentStatus.CANCELLED } });
  }
  // 3) eski escrow yozuvi (hech qachon HELD bo'lmagan): PENDING -> CANCELLED
  await tx.payment.updateMany({ where: { bookingId: b.id, status: { in: [PaymentStatus.PENDING, PaymentStatus.PAYMENT_REJECTED] } }, data: { status: PaymentStatus.CANCELLED } });
  // 4) tekshiruvdagi cheklar rad etiladi
  if (review.length) await tx.dealPayment.updateMany({ where: { id: { in: review.map((p) => p.id) }, status: DealPaymentStatus.PENDING }, data: { status: DealPaymentStatus.REJECTED, rejectReason: 'Bitim bekor qilindi' } });
  // 5) miqdor e'longa qaytadi
  await restoreStock(tx, b.productId, b.quantityKg);
  // 6) tasdiqlangan to'lov bo'lsa — qo'lda qaytarish navbati
  const refund = paid.reduce((a, p) => a.add(p.amount), new Prisma.Decimal(0));
  const why = o.reason?.trim() || 'Bitim bekor qilindi';
  if (refund.gt(0)) {
    await tx.booking.update({ where: { id: b.id }, data: { manualRefundAmount: refund, manualRefundStatus: ManualRefundStatus.PENDING, manualRefundReason: `Bekor qilingan bitim: to'langan summani xaridorga qaytaring (${why})` } });
  }
  await tx.dealHistory.create({ data: { dealId: b.id, fromStatus: stage, toStatus: DealStage.CANCELLED, changedBy: o.actorId ? `${o.actor}:${o.actorId}` : o.actor, actorId: o.actorId ?? null, actorRole: o.actor,
    note: `${why}${refund.gt(0) ? ` · qo'lda qaytarilishi kerak: ${refund.toFixed(0)} so'm` : ''}` } });
  return { cancelled: true, manualRefundAmount: refund.toNumber() };
}
