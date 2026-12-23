import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { HoldStatus, PartialDisputeStatus, PaymentStatus, Prisma, RejectionReason, Role, ShipmentStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import { join } from 'path';
import { APP_ENV } from '../../config/app-env.module';
import { AppEnv } from '../../config/env.validation';
import { LeaderboardService } from '../../leaderboard/leaderboard.service';
import { partialSplit, percentSplit } from '../../payment/escrow-math';
import { moneyTx } from '../../payment/money-tx';
import { PaymentService } from '../../payment/payment.service';
import { PrismaService } from '../../prisma/prisma.service';
import { detectImageExt, UPLOADS_DIR } from '../../profile/profile.service';
import { NotificationService } from '../../telegram/notification.service';
import { restoreLtl } from '../ltl';
import { AgentNotifyService } from '../../agent/agent-notify.service';
import { ShipmentService } from '../shipment.service';
import { PartialAcceptDto, ResolveDisputeDto } from './partial.dto';

export const EVIDENCE_DIR = join(UPLOADS_DIR, 'evidence');
export const EVIDENCE_URL_PREFIX = '/uploads/evidence/';
export const MAX_EVIDENCE_PHOTOS = 5;
export const MAX_EVIDENCE_BYTES = 8 * 1024 * 1024;
export const PARTIAL_DEADLINE_MS = 24 * 3_600_000;
const MAX_PIN_ATTEMPTS = 5;
const SWEEP_MS = 5 * 60_000;

type Viewer = { id: string; role: Role; market?: { id: string } | null; farmer?: { id: string } | null; driver?: { id: string } | null };
const dec = (v: Prisma.Decimal | null | undefined) => (v === null || v === undefined ? null : v.toString());

@Injectable()
export class PartialService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('PartialEscrow');
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService, private readonly payments: PaymentService, private readonly notify: NotificationService,
    private readonly shipments: ShipmentService, private readonly leaderboard: LeaderboardService, @Inject(APP_ENV) private readonly env: AppEnv, private readonly agentNotify: AgentNotifyService,
  ) {}

  onModuleInit() {
    if (this.env.NODE_ENV === 'test') return; // testlarda sweepExpired() qo'lda chaqiriladi
    this.timer = setInterval(() => { void this.sweepExpired().catch((e) => this.logger.warn(`sweep: ${e.message}`)); }, SWEEP_MS);
    this.timer.unref?.();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  // ---------- Yordamchilar ----------

  /** :id — yuk (shipment) yoki bron (booking) identifikatori */
  private async find(id: string) {
    return this.prisma.shipment.findFirst({
      where: { OR: [{ id }, { bookingId: id }] },
      include: { booking: { select: { id: true, payment: true } } },
    });
  }

  private ownerOf(s: { marketId: string; farmerId: string; driverId: string | null }, v: Viewer): 'MARKET' | 'FARMER' | 'DRIVER' | 'STAFF' | null {
    if (v.role === Role.MARKET && v.market?.id === s.marketId) return 'MARKET';
    if (v.role === Role.FARMER && v.farmer?.id === s.farmerId) return 'FARMER';
    if (v.role === Role.DRIVER && v.driver?.id && v.driver.id === s.driverId) return 'DRIVER';
    if (v.role === Role.ADMIN || v.role === Role.DISPATCHER) return 'STAFF';
    return null;
  }

  private terms(s: NonNullable<Awaited<ReturnType<PartialService['find']>>>) {
    const p = s.booking?.payment;
    return p ? { totalQuantity: dec(s.weightKg)!, totalProductAmount: dec(p.amount)!, deliveryFee: dec(p.deliveryFee)!, serviceFee: dec(p.serviceFee)!, paymentStatus: p.status, currency: p.currency, driverHoldRate: '0.15' } : null;
  }

  // ---------- O'qish ----------

  /** To'liq holat: shartlar, foto-dalil, taqsimot. Begona foydalanuvchi uchun 404; haydovchi faqat o'z haqi va sababni ko'radi. */
  async view(viewer: Viewer, id: string) {
    const s = await this.find(id);
    const who = s ? this.ownerOf(s, viewer) : null;
    if (!s || !who) throw new NotFoundException('Yuk topilmadi');
    const base = {
      shipmentId: s.id, bookingId: s.bookingId, status: s.status, disputeStatus: s.disputeStatus, viewer: who,
      acceptedQuantity: dec(s.acceptedQuantity), rejectedQuantity: dec(s.rejectedQuantity), rejectionReason: s.rejectionReason, rejectionComment: s.rejectionComment,
      proposedAt: s.partialProposedAt, deadlineAt: s.partialDeadlineAt, resolvedAt: s.partialResolvedAt, resolvedBy: s.partialResolvedBy, disputeNote: s.partialDisputeNote,
      evidencePhotos: s.evidencePhotos, adminFarmerPercent: s.adminFarmerPercent,
    };
    if (who === 'DRIVER') {
      return { ...base, driverPayout: dec(s.driverPayout), driverHold: s.driverHoldAmount ? { amount: dec(s.driverHoldAmount), status: s.driverHoldStatus } : null };
    }
    return {
      ...base, terms: this.terms(s), fermerPayout: dec(s.fermerPayout), buyerRefund: dec(s.buyerRefund), driverPayout: dec(s.driverPayout),
      driverHold: s.driverHoldAmount ? { amount: dec(s.driverHoldAmount), status: s.driverHoldStatus } : null,
    };
  }

  /** Xaridor uchun hisob-kitob ko'rinishi (server formulasi bilan): qabul qilingan miqdor kiritilganda */
  async preview(viewer: Viewer, id: string, acceptedQuantity: number, reason: RejectionReason) {
    const s = await this.find(id);
    if (!s || this.ownerOf(s, viewer) !== 'MARKET') throw new NotFoundException('Yuk topilmadi');
    const t = this.terms(s);
    if (!t) throw new ConflictException("Bu yuk uchun escrow to'lov topilmadi");
    return { ...this.splitOrThrow(t, acceptedQuantity, reason, s.weightKg), terms: t };
  }

  private splitOrThrow(t: { totalProductAmount: string; deliveryFee: string }, accepted: number, reason: RejectionReason, total: Prisma.Decimal.Value) {
    try {
      const r = partialSplit({ totalProductAmount: t.totalProductAmount, totalQuantity: total, acceptedQuantity: accepted, deliveryFee: t.deliveryFee, reason });
      return { rejectedQuantity: r.rejectedQuantity.toString(), fermerPayout: r.fermerPayout.toString(), buyerRefund: r.buyerRefund.toString(), driverPayout: r.driverPayout.toString(), driverHold: r.driverHold.toString() };
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  // ---------- 1) Xaridor: qisman qabul qilish ----------

  /**
   * POST /orders/:id/partial-accept. Faqat buyurtma egasi (MARKET), yuk yo'lda (IN_TRANSIT), escrow HELD.
   * rejectedQuantity > 0 bo'lsa kamida 1 ta foto-dalil majburiy (400). PIN: xaridorning o'z qabul kodi (noto'g'ri urinishlar sanaladi).
   * Pul hali harakatlanmaydi: fermer tasdiqlaguncha (yoki moderator hal qilguncha) escrow'da qoladi.
   */
  async accept(viewer: Viewer, id: string, dto: PartialAcceptDto, files: Express.Multer.File[] = []) {
    const s = await this.find(id);
    if (!s || this.ownerOf(s, viewer) !== 'MARKET') throw new NotFoundException('Yuk topilmadi');
    if (!s.bookingId || !s.deliveryPin) throw new ConflictException("Bu yuk uchun qisman qabul mavjud emas (PIN-kodli bron yuki emas)");
    if (s.status !== ShipmentStatus.IN_TRANSIT) throw new ConflictException("Qisman qabul faqat yo'ldagi (YO'LDA) yuk uchun mumkin");
    if (s.disputeStatus !== PartialDisputeStatus.NONE) throw new ConflictException("Bu yuk bo'yicha qisman qabul so'rovi allaqachon yuborilgan");
    if (s.disputedAt) throw new ConflictException("Bu yuk bo'yicha nizo ochilgan: moderator qaroriga qadar qisman qabul qilib bo'lmaydi");
    // Bosqichli to'lovli bitimda pul escrow'da emas (bo'nak + qoldiq): qisman qabul «Nizo» orqali (nobud foizi, dalil rasmlari, qaytarish summasi)
    const stg = await this.prisma.booking.findUnique({ where: { id: s.bookingId }, select: { stagedPayment: true } });
    if (stg?.stagedPayment) throw new ConflictException("Bosqichli to'lovli bitimda qisman qabul «Nizo ochish» orqali amalga oshiriladi: yetkazilgach 2 soat ichida nobud foizi va foto-dalil bilan nizo oching, administrator qisman qaytarishni hal qiladi");
    const t = this.terms(s);
    if (!t || t.paymentStatus !== PaymentStatus.HELD) throw new ConflictException("Escrow'dagi (HELD) to'lov topilmadi");

    // Validatsiya (PIN urinishi sarflanmasdan oldin): miqdor, foto-dalil
    if (!(dto.acceptedQuantity < Number(s.weightKg))) throw new BadRequestException("Rad etilgan miqdor 0 dan katta bo'lishi kerak: to'liq qabul qilish uchun PIN-kod bilan topshiring");
    const split = this.splitOrThrow(t, dto.acceptedQuantity, dto.rejectionReason, s.weightKg);
    if (files.length < 1) throw new BadRequestException("Foto-dalil majburiy: kamida 1 ta rasm yuklang");
    if (files.length > MAX_EVIDENCE_PHOTOS) throw new BadRequestException(`Ko'pi bilan ${MAX_EVIDENCE_PHOTOS} ta rasm yuklash mumkin`);
    const exts = files.map((f) => detectImageExt(f.buffer));
    if (exts.some((e) => !e)) throw new BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');

    // PIN (xaridorning o'z kodi). Noto'g'ri urinish tranzaksiyadan tashqarida sanaladi.
    if (s.deliveryPinAttempts >= MAX_PIN_ATTEMPTS) throw new ConflictException("PIN-kod ko'p marta noto'g'ri kiritildi va bloklandi. Dispetcherga murojaat qiling");
    if (dto.pin !== s.deliveryPin) {
      await this.prisma.shipment.update({ where: { id: s.id }, data: { deliveryPinAttempts: { increment: 1 } } });
      throw new BadRequestException("PIN-kod noto'g'ri. Bu sizning qabul PIN-kodingiz bo'lishi kerak");
    }

    // Rasmlarni saqlash (tasodifiy nomlar), so'ng holatni atomik o'tkazish
    await fs.mkdir(EVIDENCE_DIR, { recursive: true });
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const name = `${randomBytes(12).toString('hex')}.${exts[i]}`;
      await fs.writeFile(join(EVIDENCE_DIR, name), files[i].buffer);
      urls.push(`${EVIDENCE_URL_PREFIX}${name}`);
    }
    const now = new Date();
    const moved = await this.prisma.shipment.updateMany({
      where: { id: s.id, status: ShipmentStatus.IN_TRANSIT, disputeStatus: PartialDisputeStatus.NONE, disputedAt: null },
      data: {
        disputeStatus: PartialDisputeStatus.PARTIAL_PROPOSED, acceptedQuantity: new Prisma.Decimal(dto.acceptedQuantity), rejectedQuantity: new Prisma.Decimal(split.rejectedQuantity),
        rejectionReason: dto.rejectionReason, rejectionComment: dto.comment || null, evidencePhotos: urls, partialProposedAt: now, partialDeadlineAt: new Date(now.getTime() + PARTIAL_DEADLINE_MS),
        fermerPayout: new Prisma.Decimal(split.fermerPayout), buyerRefund: new Prisma.Decimal(split.buyerRefund), driverPayout: new Prisma.Decimal(split.driverPayout),
        driverHoldAmount: new Prisma.Decimal(split.driverHold).gt(0) ? new Prisma.Decimal(split.driverHold) : null, driverHoldStatus: null, deliveryPinAttempts: 0,
      },
    });
    if (moved.count === 0) {
      await Promise.all(urls.map((u) => this.unlink(u)));
      throw new ConflictException("Yuk holati o'zgargan. Sahifani yangilang");
    }
    this.notify.partialEvent(s.id, 'PROPOSED');
    void this.agentNotify.partialProposed(s.id); // agent orqali joylangan e'lon: dehqonga SMS
    return this.view(viewer, s.id);
  }

  private unlink(url: string) { return fs.unlink(join(EVIDENCE_DIR, url.slice(EVIDENCE_URL_PREFIX.length).replace(/[\\/]/g, ''))).catch(() => undefined); }

  // ---------- 2) Fermer: tasdiqlash yoki e'tiroz ----------

  /** POST /orders/:id/partial-confirm — fermer «Roziman»: escrow shu zahoti taqsimlanadi, bitim PARTIALLY_COMPLETED */
  async confirm(viewer: Viewer, id: string) {
    const s = await this.find(id);
    if (!s || this.ownerOf(s, viewer) !== 'FARMER') throw new NotFoundException('Yuk topilmadi');
    if (s.disputeStatus !== PartialDisputeStatus.PARTIAL_PROPOSED) throw new ConflictException(s.disputeStatus === PartialDisputeStatus.DISPUTED ? "Bu bitim moderatorga yuborilgan" : "Tasdiqlash uchun qisman qabul so'rovi yo'q");
    await this.settle(s.id, { by: 'FARMER' });
    return this.view(viewer, s.id);
  }

  /** POST /orders/:id/partial-dispute — fermer «E'tiroz»: bitim DISPUTED, moderator paneliga tushadi */
  async dispute(viewer: Viewer, id: string, note?: string) {
    const s = await this.find(id);
    if (!s || this.ownerOf(s, viewer) !== 'FARMER') throw new NotFoundException('Yuk topilmadi');
    const moved = await this.prisma.shipment.updateMany({
      where: { id: s.id, disputeStatus: PartialDisputeStatus.PARTIAL_PROPOSED },
      data: { disputeStatus: PartialDisputeStatus.DISPUTED, partialDisputeNote: note?.trim() || null },
    });
    if (moved.count === 0) throw new ConflictException("E'tiroz bildirish uchun qisman qabul so'rovi yo'q yoki allaqachon ko'rib chiqilgan");
    this.notify.partialEvent(s.id, 'DISPUTED');
    return this.view(viewer, s.id);
  }

  /** 24 soat ichida javob bermagan fermerlarning so'rovlari avtomatik DISPUTED */
  async sweepExpired(now = new Date()): Promise<string[]> {
    const due = await this.prisma.shipment.findMany({ where: { disputeStatus: PartialDisputeStatus.PARTIAL_PROPOSED, partialDeadlineAt: { lte: now } }, select: { id: true } });
    const out: string[] = [];
    for (const d of due) {
      const c = await this.prisma.shipment.updateMany({ where: { id: d.id, disputeStatus: PartialDisputeStatus.PARTIAL_PROPOSED }, data: { disputeStatus: PartialDisputeStatus.DISPUTED, partialDisputeNote: 'Fermer 24 soat ichida javob bermadi' } });
      if (c.count === 1) { out.push(d.id); this.notify.partialEvent(d.id, 'EXPIRED'); }
    }
    return out;
  }

  // ---------- 3) Moderator ----------

  /** Moderator navbati: nizoli (DISPUTED) bitimlar va hal qilinmagan haydovchi ushlanmalari */
  async queue() {
    const rows = await this.prisma.shipment.findMany({
      where: { OR: [{ disputeStatus: PartialDisputeStatus.DISPUTED }, { driverHoldStatus: HoldStatus.HELD }] },
      orderBy: { partialProposedAt: 'asc' }, take: 100,
      include: { booking: { select: { payment: true } }, farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true } } } }, market: { select: { companyName: true, user: { select: { fullName: true, phone: true } } } }, driver: { select: { plateNumber: true, user: { select: { fullName: true } } } } },
    });
    return rows.map((s) => ({
      shipmentId: s.id, cargoName: s.cargoName, disputeStatus: s.disputeStatus, status: s.status, rejectionReason: s.rejectionReason, rejectionComment: s.rejectionComment, disputeNote: s.partialDisputeNote,
      totalQuantity: dec(s.weightKg), acceptedQuantity: dec(s.acceptedQuantity), rejectedQuantity: dec(s.rejectedQuantity), evidencePhotos: s.evidencePhotos, proposedAt: s.partialProposedAt,
      totalProductAmount: dec(s.booking?.payment?.amount), deliveryFee: dec(s.booking?.payment?.deliveryFee), proposal: { fermerPayout: dec(s.fermerPayout), buyerRefund: dec(s.buyerRefund) },
      driverHold: s.driverHoldAmount ? { amount: dec(s.driverHoldAmount), status: s.driverHoldStatus } : null,
      farmer: { name: s.farmer.farmName, fullName: s.farmer.user.fullName, phone: s.farmer.user.phone }, market: { name: s.market.companyName, fullName: s.market.user.fullName, phone: s.market.user.phone },
      driver: s.driver ? { name: s.driver.user.fullName, plate: s.driver.plateNumber } : null,
      needs: s.disputeStatus === PartialDisputeStatus.DISPUTED ? 'RESOLVE' : 'HOLD',
    }));
  }

  /**
   * POST /admin/disputes/:id/resolve. DISPUTED bitim: farmerPercent (0..100) majburiy — mahsulot summasi shu foizda fermerga, qolgani xaridorga.
   * Haydovchi ushlanmasi: driverFault=true — xaridorga qaytadi, aks holda haydovchiga o'tadi. Ushlanmasi bor RESOLVED bitim uchun faqat driverFault.
   */
  async resolve(admin: Viewer, id: string, dto: ResolveDisputeDto) {
    const s = await this.find(id);
    if (!s) throw new NotFoundException('Yuk topilmadi');
    if (s.disputeStatus === PartialDisputeStatus.DISPUTED) {
      if (dto.farmerPercent === undefined) throw new BadRequestException("Yakuniy foizni kiriting (farmerPercent: 0–100)");
      await this.settle(s.id, { by: 'ADMIN', percent: dto.farmerPercent, driverFault: dto.driverFault === true, note: dto.note, adminUserId: admin.id });
    } else if (s.disputeStatus === PartialDisputeStatus.RESOLVED && s.driverHoldStatus === HoldStatus.HELD && s.driverHoldAmount) {
      if (dto.driverFault === undefined) throw new BadRequestException("Haydovchi ushlanmasi bo'yicha qaror kiriting (driverFault: true/false)");
      await this.resolveHold(s.id, dto.driverFault, dto.note);
    } else throw new ConflictException("Bu yuk bo'yicha hal qilinadigan nizo yo'q");
    return this.view(admin, s.id);
  }

  private async resolveHold(shipmentId: string, driverFault: boolean, note?: string) {
    await moneyTx(this.prisma, async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Shipment" WHERE id = ${shipmentId} FOR UPDATE`;
      const s = await tx.shipment.findUniqueOrThrow({ where: { id: shipmentId }, select: { bookingId: true, driverHoldAmount: true, driverHoldStatus: true } });
      if (s.driverHoldStatus !== HoldStatus.HELD || !s.driverHoldAmount || !s.bookingId) throw new ConflictException("Ushlanma allaqachon hal qilingan");
      await this.payments.settleDriverHold(tx, s.bookingId, driverFault ? 'REFUND' : 'RELEASE', s.driverHoldAmount, 'ADMIN', note);
      await tx.shipment.update({ where: { id: shipmentId }, data: { driverHoldStatus: driverFault ? HoldStatus.REFUNDED : HoldStatus.RELEASED, ...(driverFault ? {} : { driverPayout: { increment: s.driverHoldAmount } }) } });
    });
    this.notify.partialEvent(shipmentId, 'HOLD_RESOLVED');
  }

  // ---------- Yakuniy taqsimot ----------

  /** Bitta tranzaksiyada: escrow taqsimoti + yuk holati PARTIALLY_COMPLETED + disputeStatus RESOLVED */
  private async settle(shipmentId: string, o: { by: 'FARMER' | 'ADMIN'; percent?: number; driverFault?: boolean; note?: string; adminUserId?: string }) {
    await moneyTx(this.prisma, async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Shipment" WHERE id = ${shipmentId} FOR UPDATE`;
      const s = await tx.shipment.findUniqueOrThrow({ where: { id: shipmentId }, include: { booking: { select: { payment: true } } } });
      const wantStatus = o.by === 'FARMER' ? PartialDisputeStatus.PARTIAL_PROPOSED : PartialDisputeStatus.DISPUTED;
      if (s.disputeStatus !== wantStatus || s.status !== ShipmentStatus.IN_TRANSIT || !s.bookingId || !s.rejectionReason || !s.acceptedQuantity) throw new ConflictException("Bitim holati o'zgargan. Sahifani yangilang");
      const pay = s.booking?.payment;
      if (!pay || pay.status !== PaymentStatus.HELD) throw new ConflictException("Escrow'dagi (HELD) to'lov topilmadi");
      const reason = s.rejectionReason;
      const calc = o.by === 'FARMER'
        ? partialSplit({ totalProductAmount: pay.amount, totalQuantity: s.weightKg, acceptedQuantity: s.acceptedQuantity, deliveryFee: pay.deliveryFee, reason })
        : percentSplit(pay.amount, o.percent!, pay.deliveryFee, reason);
      await this.payments.settlePartial(tx, s.bookingId, { fermerPayout: calc.fermerPayout, buyerRefund: calc.buyerRefund, driverHold: calc.driverHold, actor: o.by === 'FARMER' ? 'FARMER' : 'ADMIN', note: o.note });
      let holdStatus: HoldStatus | null = calc.driverHold.gt(0) ? HoldStatus.HELD : null;
      let driverPayout = calc.driverPayout;
      if (o.by === 'ADMIN' && calc.driverHold.gt(0)) {
        // Moderator qarori ushlanmani ham hal qiladi
        await this.payments.settleDriverHold(tx, s.bookingId, o.driverFault ? 'REFUND' : 'RELEASE', calc.driverHold, 'ADMIN', o.note);
        holdStatus = o.driverFault ? HoldStatus.REFUNDED : HoldStatus.RELEASED;
        if (!o.driverFault) driverPayout = driverPayout.add(calc.driverHold);
      }
      const now = new Date();
      await tx.shipment.update({
        where: { id: shipmentId },
        data: {
          status: ShipmentStatus.PARTIALLY_COMPLETED, deliveredAt: now, disputeStatus: PartialDisputeStatus.RESOLVED, partialResolvedAt: now, partialResolvedBy: o.by,
          fermerPayout: calc.fermerPayout, buyerRefund: calc.buyerRefund, driverPayout, driverHoldAmount: calc.driverHold.gt(0) ? calc.driverHold : null, driverHoldStatus: holdStatus,
          ...(o.by === 'ADMIN' && { adminFarmerPercent: o.percent, partialDisputeNote: [s.partialDisputeNote, o.note].filter(Boolean).join(' | ') || null }),
        },
      });
      await tx.shipmentEvent.create({ data: { shipmentId, status: ShipmentStatus.PARTIALLY_COMPLETED } });
      await restoreLtl(tx, shipmentId);
    });
    await this.shipments.invalidateTrust(shipmentId).catch(() => undefined);
    await this.leaderboard.recordDelivery(shipmentId).catch(() => null);
    const bk = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { bookingId: true } });
    if (bk?.bookingId) void this.agentNotify.flushForBooking(bk.bookingId); // agent orqali bitim: dehqonga "sotildi" SMS
    this.notify.partialEvent(shipmentId, o.by === 'FARMER' ? 'CONFIRMED' : 'RESOLVED');
  }
}
export type { Viewer as PartialViewer };
