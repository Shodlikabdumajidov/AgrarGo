import { TrustService, TrustSummary } from '../trust/trust.service';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { BookingStatus, OfferStatus, Prisma, ProductStatus } from '@prisma/client';
import { NotificationService } from '../telegram/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPaymentForBooking } from '../payment/payment.factory';
import { PricingService } from '../pricing/pricing.service';
import { paymentBreakdown } from '../pricing/pricing';
import { createShipmentForBooking } from '../shipment/shipment.factory';
import { CreateBookingDto } from './dto/create-booking.dto';
import { ListBookingsQuery } from './dto/list-bookings.query';
import { restoreStock } from './stock';
import { assertRiskAcknowledged } from '../complaint/risk';
import { genPassportCode } from '../product/metrology';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { assertKycForPayment } from '../kyc/kyc-gate';
import { allowedSpoilagePercent, splitDeposit } from '../deal/deal.rules';
import { DealStage } from '@prisma/client';

const BOOKING_INCLUDE = {
  product: {
    select: {
      id: true,
      name: true,
      category: true,
      status: true,
      qualityGrade: true, netWeightKg: true, grossWeightKg: true, packagingType: true, crateCount: true, isMetrologicallyVerified: true, passportCode: true, isPreHarvest: true, expectedHarvestDate: true,
      farmer: {
        select: { farmName: true, region: true, district: true, user: { select: { fullName: true, phone: true, penaltyPoints: true } } },
      },
    },
  },
  market: {
    select: { companyName: true, region: true, district: true, user: { select: { id: true, fullName: true, phone: true, penaltyPoints: true } } },
  },
  payment: { select: { id: true, status: true, amount: true, currency: true, provider: true, deliveryFee: true, serviceFee: true, distanceKm: true, deliveryPayer: true, advancePercent: true, balancePaidAt: true } },
} satisfies Prisma.BookingInclude;

type BookingRow = Prisma.BookingGetPayload<{ include: typeof BOOKING_INCLUDE }>;

@Injectable()
export class BookingService {
  constructor(private readonly prisma: PrismaService, private readonly notify: NotificationService, private readonly pricing: PricingService, private readonly trust: TrustService, @Inject(APP_ENV) private readonly env: AppEnv) {}

  /** Buyurtma uchun unikal pasport kodi (GS1 uslubidagi AGR-STD-YYYY-XXXX) */
  private async newPassportCode(tx: Prisma.TransactionClient): Promise<string> {
    for (let i = 0; i < 12; i++) {
      const code = genPassportCode();
      const [p, b] = await Promise.all([tx.product.findUnique({ where: { passportCode: code }, select: { id: true } }), tx.booking.findUnique({ where: { passportCode: code }, select: { id: true } })]);
      if (!p && !b) return code;
    }
    throw new ConflictException("Pasport kodi yaratilmadi, qayta urinib ko'ring");
  }

  /** Supermarket e'londan kerakli miqdorni bron qiladi; e'lon qoldig'i darhol kamayadi. */
  async create(marketId: string, dto: CreateBookingDto) {
    const qty = new Prisma.Decimal(dto.quantityKg);
    const farmerUser = await this.prisma.product.findFirst({ where: { id: dto.productId, status: ProductStatus.ACTIVE }, select: { farmer: { select: { user: { select: { penaltyPoints: true } } } } } });
    assertRiskAcknowledged(farmerUser?.farmer.user.penaltyPoints, dto.acknowledgeRisk);

    const booking = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: dto.productId, status: ProductStatus.ACTIVE },
      });
      if (!product) throw new NotFoundException("E'lon topilmadi yoki hozir faol emas");

      // Shartli atomik kamaytirish: ikki supermarket bir vaqtda bron qilsa ham qoldiq manfiy bo'lmaydi
      const reserved = await tx.product.updateMany({
        where: { id: product.id, status: ProductStatus.ACTIVE, quantityKg: { gte: qty } },
        data: { quantityKg: { decrement: qty } },
      });
      if (reserved.count === 0) {
        const fresh = await tx.product.findUnique({ where: { id: product.id }, select: { quantityKg: true, status: true } });
        if (!fresh || fresh.status !== ProductStatus.ACTIVE) throw new NotFoundException("E'lon topilmadi yoki hozir faol emas");
        throw new ConflictException(`Yetarli miqdor yo'q. Mavjud: ${fresh.quantityKg} kg`);
      }

      // Qoldiq tugasa, e'lon bozordan chiqadi (BOOKED)
      await tx.product.updateMany({
        where: { id: product.id, quantityKg: { lte: 0 } },
        data: { status: ProductStatus.BOOKED },
      });

      const kindPrice = dto.packagingKind === 'BAG' ? product.priceBagPerKg : dto.packagingKind === 'CRATE' ? product.priceCratePerKg : dto.packagingKind === 'STANDARD_CRATE' ? product.priceStdCratePerKg : null;
      if (dto.packagingKind && !kindPrice) throw new ConflictException("Bu e'londa tanlangan qadoq turi uchun narx belgilanmagan");
      return tx.booking.create({
        data: {
          productId: product.id,
          marketId,
          quantityKg: qty,
          packagingKind: kindPrice ? dto.packagingKind : null,
          pricePerKg: kindPrice ?? (product.isPreHarvest && product.lockedPricePerKg ? product.lockedPricePerKg : product.pricePerKg), // narx bron paytida qotiriladi (Pre-Harvest: kelishilgan qotirilgan narx)
          message: dto.message?.trim() || null,
          urgent: !!dto.urgent,
          deliveryPayer: product.deliveryPayer, // yetkazish kimning hisobidan — e'lon paytidagi shart qotiriladi
          passportCode: await this.newPassportCode(tx), // raqamli yuk yorlig'i (QR-pasport)
          allowedSpoilagePercent: allowedSpoilagePercent(product.category, product.name), // nobud chegarasi bron paytida qotiriladi
        },
        include: BOOKING_INCLUDE,
      });
    });

    this.notify.bookingCreated(booking.id);
    return this.forMarket(booking);
  }

  /**
   * Kelishilgan taklif bo'yicha bron: zaxira band qilinadi, bron DARHOL tasdiqlanadi (kelishilgan narxda),
   * yuk tashish buyurtmasi va escrow to'lovi yaratiladi. Taklif holati shu tranzaksiyada ACCEPTED ga o'tadi.
   */
  async createFromOffer(offerId: string, o: { productId: string; marketId: string; quantityKg: Prisma.Decimal; pricePerKg: Prisma.Decimal; message?: string | null }, from: OfferStatus[]) {
    const bookingId = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.priceOffer.updateMany({ where: { id: offerId, status: { in: from } }, data: { status: OfferStatus.ACCEPTED, decidedAt: new Date() } });
      if (claimed.count === 0) throw new ConflictException("Bu taklif allaqachon ko'rib chiqilgan");
      const product = await tx.product.findFirst({ where: { id: o.productId, status: ProductStatus.ACTIVE } });
      if (!product) throw new NotFoundException("E'lon topilmadi yoki hozir faol emas");
      const reserved = await tx.product.updateMany({ where: { id: product.id, status: ProductStatus.ACTIVE, quantityKg: { gte: o.quantityKg } }, data: { quantityKg: { decrement: o.quantityKg } } });
      if (reserved.count === 0) throw new ConflictException("Yetarli miqdor qolmadi: taklifni qabul qilib bo'lmaydi");
      await tx.product.updateMany({ where: { id: product.id, quantityKg: { lte: 0 } }, data: { status: ProductStatus.BOOKED } });
      const booking = await tx.booking.create({
        data: {
          productId: product.id, marketId: o.marketId, quantityKg: o.quantityKg, pricePerKg: o.pricePerKg, message: o.message ?? null,
          status: BookingStatus.APPROVED, decidedAt: new Date(), deliveryPayer: product.deliveryPayer, passportCode: await this.newPassportCode(tx), allowedSpoilagePercent: allowedSpoilagePercent(product.category, product.name),
        },
      });
      await tx.priceOffer.update({ where: { id: offerId }, data: { bookingId: booking.id } });
      await createShipmentForBooking(tx, booking.id);
      await createPaymentForBooking(tx, booking.id, this.pricing);
      await this.applyStagedDefault(tx, booking.id);
      return booking.id;
    });
    this.notify.bookingApproved(bookingId);
    return bookingId;
  }

  /** Yangi bitimlar uchun bosqichli to'lov sukut bo'yicha (STAGED_PAYMENT_DEFAULT): bo'nak -> yuklash -> qabul -> qoldiq. Eski escrow oqimi faqat o'chirilganda / eski bronlarda. */
  private async applyStagedDefault(tx: Prisma.TransactionClient, bookingId: string) {
    if (!this.env.STAGED_PAYMENT_DEFAULT) return;
    const pay = await tx.payment.findUnique({ where: { bookingId }, select: { amount: true, deliveryFee: true, serviceFee: true, hubFee: true } });
    if (!pay) return;
    const percent = this.env.DEFAULT_DEPOSIT_PERCENT;
    const { depositAmount, remainingAmount } = splitDeposit(pay.amount.add(pay.deliveryFee).add(pay.serviceFee).add(pay.hubFee), percent);
    await tx.booking.update({ where: { id: bookingId }, data: { stagedPayment: true, depositPercent: percent, depositAmount, remainingAmount, dealStage: DealStage.DEPOSIT_PENDING } });
    await tx.dealHistory.create({ data: { dealId: bookingId, fromStatus: null, toStatus: DealStage.DEPOSIT_PENDING, changedBy: 'SYSTEM', note: `Bosqichli to'lov (sukut): bo'nak ${percent}%` } });
  }

  async listForMarket(marketId: string, query: ListBookingsQuery) {
    const rows = await this.prisma.booking.findMany({
      where: { marketId, ...(query.status && { status: query.status }) },
      orderBy: { createdAt: 'desc' },
      include: BOOKING_INCLUDE,
    });
    return rows.map((b) => this.forMarket(b));
  }

  async listForFarmer(farmerId: string, query: ListBookingsQuery) {
    const rows = await this.prisma.booking.findMany({
      where: { product: { farmerId }, ...(query.status && { status: query.status }) },
      orderBy: { createdAt: 'desc' },
      include: BOOKING_INCLUDE,
    });
    const tr = await this.marketTrust(rows);
    return rows.map((b) => this.forFarmer(b, tr));
  }

  /** Fermer xaridorga ishonishi uchun: xaridorning ommaviy ishonch ko'rsatkichlari (bo'nak to'lagan soni, bitimlar, status) */
  private async marketTrust(rows: BookingRow[]) {
    return this.trust.summaries(rows.map((b) => b.market.user.id));
  }

  async approve(farmerId: string, id: string) {
    const farmer = await this.prisma.farmer.findUnique({ where: { id: farmerId }, select: { userId: true } });
    if (farmer) await assertKycForPayment(this.prisma, this.env, farmer.userId); // bitimni birinchi tasdiqlashda KYC
    // Tasdiqlangach shu tranzaksiyada yuk tashish buyurtmasi ham yaratiladi
    await this.decide(id, { product: { farmerId } }, BookingStatus.APPROVED, false, async (tx) => {
      await createShipmentForBooking(tx, id);
      await createPaymentForBooking(tx, id, this.pricing); // kutilayotgan (PENDING) escrow to'lovi
      await this.applyStagedDefault(tx, id);
    });
    this.notify.bookingApproved(id);
    return this.reload(id, 'farmer');
  }

  async reject(farmerId: string, id: string) {
    await this.decide(id, { product: { farmerId } }, BookingStatus.REJECTED, true);
    this.notify.bookingRejected(id);
    return this.reload(id, 'farmer');
  }

  async cancel(marketId: string, id: string) {
    await this.decide(id, { marketId }, BookingStatus.CANCELLED, true);
    return this.reload(id, 'market');
  }

  /** Faqat PENDING holatdagi bronni o'zgartiradi; rad/bekor qilinsa miqdor e'longa qaytadi. */
  private async decide(
    id: string,
    owner: Prisma.BookingWhereInput,
    next: BookingStatus,
    restore: boolean,
    afterUpdate?: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const changed = await tx.booking.updateMany({
        where: { id, status: BookingStatus.PENDING, ...owner },
        data: { status: next, decidedAt: new Date() },
      });
      if (changed.count === 0) {
        const exists = await tx.booking.findFirst({ where: { id, ...owner }, select: { status: true } });
        if (!exists) throw new NotFoundException('Bron topilmadi');
        throw new ConflictException("Bu bron allaqachon ko'rib chiqilgan");
      }
      if (afterUpdate) await afterUpdate(tx);
      if (restore) {
        const booking = await tx.booking.findUniqueOrThrow({ where: { id }, select: { productId: true, quantityKg: true } });
        await restoreStock(tx, booking.productId, booking.quantityKg);
      }
    });
  }

  private async reload(id: string, side: 'farmer' | 'market') {
    const row = await this.prisma.booking.findUniqueOrThrow({ where: { id }, include: BOOKING_INCLUDE });
    return side === 'farmer' ? this.forFarmer(row, await this.marketTrust([row])) : this.forMarket(row);
  }

  // ---- Javob shakllari: telefon raqam faqat APPROVED bronda ochiladi ----

  private base(b: BookingRow) {
    return {
      id: b.id,
      status: b.status,
      quantityKg: b.quantityKg,
      pricePerKg: b.pricePerKg,
      totalPrice: b.quantityKg.mul(b.pricePerKg),
      message: b.message,
      createdAt: b.createdAt,
      decidedAt: b.decidedAt,
      passportCode: b.passportCode, // raqamli yuk yorlig'i (QR-pasport) kodi
      packagingKind: b.packagingKind,
      deal: { stagedPayment: b.stagedPayment, dealStage: b.dealStage, depositPercent: b.depositPercent, depositAmount: b.depositAmount, remainingAmount: b.remainingAmount, disputeStatus: b.disputeStatus, receiptAcceptedAt: b.receiptAcceptedAt, loadedAt: b.loadedAt, allowedSpoilagePercent: b.allowedSpoilagePercent },
      product: { id: b.product.id, name: b.product.name, category: b.product.category, status: b.product.status, isPreHarvest: b.product.isPreHarvest, expectedHarvestDate: b.product.expectedHarvestDate },
      payment: b.payment,
      // To'lov tarkibi (fermer / haydovchi / xizmat haqi). To'lov yaratilgan bo'lsa u, aks holda taxminiy hisob (estimated: true).
      // Eslatma: yuqoridagi totalPrice — faqat mahsulot summasi (eski maydon); market to'laydigan umumiy summa breakdown.totalPrice.
      breakdown: this.breakdown(b),
    };
  }

  private breakdown(b: BookingRow) {
    const productPrice = b.quantityKg.mul(b.pricePerKg);
    if (b.payment) return { ...paymentBreakdown({ productPrice: b.payment.amount, deliveryFee: b.payment.deliveryFee, serviceFee: b.payment.serviceFee, distanceKm: b.payment.distanceKm, currency: b.payment.currency, deliveryPayer: b.payment.deliveryPayer }), formula: this.pricing.formula(b.payment.distanceKm, b.quantityKg, b.payment.deliveryFee), estimated: false };
    const q = this.pricing.quote(b.product.farmer.region, b.market.region, productPrice, b.quantityKg);
    const net = b.deliveryPayer === 'FARMER' ? productPrice.sub(q.deliveryFee) : productPrice;
    return { ...paymentBreakdown({ ...q, productPrice: net, deliveryPayer: b.deliveryPayer }), formula: this.pricing.formula(q.distanceKm, b.quantityKg, q.deliveryFee), estimated: true };
  }

  /** Supermarket ko'radi: fermer ma'lumoti (tasdiqlangach telefon bilan). */
  private forMarket(b: BookingRow) {
    const f = b.product.farmer;
    return {
      ...this.base(b),
      farmer: {
        farmName: f.farmName,
        fullName: f.user.fullName,
        region: f.region,
        district: f.district,
        phone: b.status === BookingStatus.APPROVED ? f.user.phone : null,
        penaltyPoints: f.user.penaltyPoints,
      },
    };
  }

  /** Fermer ko'radi: xaridor ma'lumoti (tasdiqlangach telefon bilan). */
  private forFarmer(b: BookingRow, trust?: Map<string, TrustSummary>) {
    const t = trust?.get(b.market.user.id);
    return {
      ...this.base(b),
      market: {
        trust: t ? { depositPaidCount: t.depositPaidCount, deals: t.deals, status: t.status, verified: t.verified } : null,
        companyName: b.market.companyName,
        fullName: b.market.user.fullName,
        penaltyPoints: b.market.user.penaltyPoints,
        region: b.market.region,
        district: b.market.district,
        phone: b.status === BookingStatus.APPROVED ? b.market.user.phone : null,
      },
    };
  }
}
