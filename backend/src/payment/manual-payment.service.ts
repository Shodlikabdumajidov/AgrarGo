import { BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PaymentStatus, Prisma, Role } from '@prisma/client';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { detectImageExt } from '../profile/profile.service';
import { NotificationService } from '../telegram/notification.service';
import { escapeHtml, TELEGRAM_API, TelegramApi } from '../telegram/telegram-api';
import { splitAdvance } from '../pre-harvest/pre-harvest';
import { PaymentUser } from './payment.service';
import { createHash } from 'crypto';
import { StorageService } from '../storage/storage.service';
import { logEvent } from '../common/log';
import { assertKycForPayment } from '../kyc/kyc-gate';

export const MAX_PROOF_BYTES = 5 * 1024 * 1024;
export const MANUAL_PROVIDER = 'manual';
/** Telegram tugma ma'lumoti: mp:y:<paymentId> (tasdiqlash) / mp:n:<paymentId> (rad etish) */
export const MANUAL_CALLBACK = /^mp:([yn]):([0-9a-f-]{36})$/;

const som = (n: unknown) => `${Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} so'm`;
const label = (orderNo: number) => `#ARG-${orderNo}`;
const SELECT = {
  id: true, orderNo: true, status: true, amount: true, deliveryFee: true, serviceFee: true, hubFee: true, feeAmount: true, advancePercent: true, agentFarmerNet: true, agentCommissionAmount: true, currency: true,
  provider: true, proofSubmittedAt: true, rejectReason: true, reviewChatId: true, reviewMessageId: true, releasedAt: true, payoutPaidAt: true, payoutPaidBy: true, payoutNote: true, bookingId: true,
  booking: {
    select: {
      marketId: true, quantityKg: true,
      product: { select: { name: true, farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true } } } } } },
      market: { select: { companyName: true, user: { select: { fullName: true, phone: true } } } },
    },
  },
} satisfies Prisma.PaymentSelect;
type Row = Prisma.PaymentGetPayload<{ select: typeof SELECT }>;

/**
 * MVP: chek orqali qo'lda kafolatli to'lov (manual escrow).
 * Xaridor kartaga o'tkazadi va chek rasmini yuboradi -> rasm DISKKA/BAZAGA yozilmasdan, xotiradan to'g'ridan-to'g'ri Telegram admin chatiga ketadi ->
 * administrator «Tasdiqlash» (PAYMENT_REVIEW -> HELD) yoki «Rad etish» (-> PAYMENT_REJECTED) bosadi. Yetkazilgach (RELEASED) taqsimotni «To'landi» (PAID_OUT) deb belgilaydi.
 */
@Injectable()
export class ManualPaymentService {
  private readonly logger = new Logger('ManualPayment');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Inject(TELEGRAM_API) private readonly api: TelegramApi | null,
    private readonly notify: NotificationService,
    private readonly storage: StorageService,
  ) {}

  private get manual() { return this.env.PAYMENT_MODE === 'manual'; }
  private ensureManual() { if (!this.manual) throw new ConflictException("Chek orqali to'lov yoqilmagan"); }

  /** Xaridor to'laydigan summa: jami (mahsulot + yetkazish + xizmat haqi [+ hub]); Pre-Harvest bo'lsa avans qismi. */
  private payable(r: Row): Prisma.Decimal {
    const total = r.amount.add(r.deliveryFee).add(r.serviceFee).add(r.hubFee);
    return r.advancePercent ? splitAdvance(total, r.advancePercent).advance : total;
  }

  private async mine(user: PaymentUser, bookingId: string): Promise<Row> {
    if (user.role !== Role.MARKET || !user.market) throw new NotFoundException("To'lov topilmadi");
    const row = await this.prisma.payment.findUnique({ where: { bookingId }, select: SELECT });
    if (!row || row.booking?.marketId !== user.market.id) throw new NotFoundException("To'lov topilmadi");
    return row;
  }

  /** To'lov oynasi uchun: buyurtma raqami, aniq summa, karta rekvizitlari. */
  async info(user: PaymentUser, bookingId: string) {
    this.ensureManual();
    const r = await this.mine(user, bookingId);
    return {
      paymentId: r.id, orderNo: r.orderNo, orderLabel: label(r.orderNo), amount: this.payable(r).toNumber(), currency: r.currency, status: r.status,
      cardNumber: this.env.PAYMENT_CARD_NUMBER, cardHolder: this.env.PAYMENT_CARD_HOLDER,
      productName: r.booking?.product.name ?? null, rejectReason: r.status === PaymentStatus.PAYMENT_REJECTED ? r.rejectReason : null,
      canSubmit: r.status === PaymentStatus.PENDING || r.status === PaymentStatus.PAYMENT_REJECTED,
    };
  }

  /** Chek rasmini qabul qiladi: diskka yozmaydi, Telegram admin chatiga yuboradi, holatni PAYMENT_REVIEW qiladi. */
  async submitProof(user: PaymentUser, bookingId: string, file?: { buffer: Buffer; size: number; originalname?: string }) {
    this.ensureManual();
    if (!file?.buffer?.length) throw new BadRequestException("Chek rasmini yuklang (JPG, PNG yoki WEBP)");
    if (file.size > MAX_PROOF_BYTES) throw new BadRequestException('Chek rasmi 5 MB dan oshmasligi kerak');
    const ext = detectImageExt(file.buffer);
    if (!ext) throw new BadRequestException('Chek rasmi JPG, PNG yoki WEBP bo\'lishi kerak');
    if (!this.api?.sendPhoto) throw new ServiceUnavailableException("Chekni qabul qilish hozircha mavjud emas. Birozdan keyin urinib ko'ring");
    const r = await this.mine(user, bookingId);
    await assertKycForPayment(this.prisma, this.env, user.id);
    if ((await this.prisma.booking.findUnique({ where: { id: bookingId }, select: { stagedPayment: true } }))?.stagedPayment) throw new ConflictException("Bu bitimda bosqichli to'lov: bo'nak chekini Bitim bo'limidan yuboring");
    // Chek xeshi (SHA-256): bir xil rasm boshqa to'lov uchun (yoki qayta) ishlatilsa — 409
    const receiptHash = createHash('sha256').update(file.buffer).digest('hex');
    const dup = await this.prisma.payment.findFirst({ where: { receiptHash }, select: { id: true } });
    if (dup) {
      logEvent('receipt', 'duplicate', { paymentId: r.id, sameAs: dup.id, scope: 'escrow' });
      throw new ConflictException('Bu chek avval yuborilgan');
    }
    if (r.status !== PaymentStatus.PENDING && r.status !== PaymentStatus.PAYMENT_REJECTED) {
      throw new ConflictException(r.status === PaymentStatus.PAYMENT_REVIEW ? "Chekingiz allaqachon yuborilgan va tekshirilmoqda" : "Bu buyurtma uchun to'lov allaqachon qabul qilingan yoki yopilgan");
    }
    // Doimiy nusxa o'z saqlovimizda (Telegram xabari o'chsa ham dalil qoladi)
    let receiptImageUrl: string;
    try { receiptImageUrl = await this.storage.put(`receipts/escrow-${r.id}-${receiptHash.slice(0, 12)}.${ext}`, file.buffer, ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp'); }
    catch (e: any) { logEvent('receipt', 'storage_failed', { paymentId: r.id, error: String(e?.message ?? e).slice(0, 160) }, 'error'); throw new ServiceUnavailableException("Chekni saqlab bo'lmadi. Birozdan keyin qayta urinib ko'ring"); }
    // Atomik "egallash": takroriy bosish dublikat xabar yubormaydi
    const prev = r.status;
    const claimed = await this.prisma.payment.updateMany({ where: { id: r.id, status: prev }, data: { status: PaymentStatus.PAYMENT_REVIEW, proofSubmittedAt: new Date(), rejectReason: null, provider: MANUAL_PROVIDER, receiptHash, receiptImageUrl } }).catch((e) => {
      if (e?.code === 'P2002') throw new ConflictException('Bu chek avval yuborilgan'); // parallel dublikat
      throw e;
    });
    if (claimed.count === 0) throw new ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
    const mime = ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp';
    try {
      const messageId = await this.api.sendPhoto(
        this.env.ADMIN_PAYMENTS_CHAT_ID, { data: file.buffer, filename: `cheque-${label(r.orderNo).slice(1)}.${ext}`, mime }, this.caption(r, user),
        [[{ text: '✅ Tasdiqlash (Pul tushdi)', callback: `mp:y:${r.id}` }, { text: '❌ Rad etish', callback: `mp:n:${r.id}` }]],
      );
      await this.prisma.payment.update({
        where: { id: r.id },
        data: { reviewChatId: this.env.ADMIN_PAYMENTS_CHAT_ID, reviewMessageId: messageId, events: { create: { status: PaymentStatus.PAYMENT_REVIEW, actor: 'MARKET', note: `Chek yuborildi (${label(r.orderNo)}), administrator tekshirmoqda` } } },
      });
    } catch (e: any) {
      // Chek adminga yetib bormadi: holat qaytariladi, xaridor qayta urinadi (rasm hech qayerda saqlanmaydi)
      await this.prisma.payment.updateMany({ where: { id: r.id, status: PaymentStatus.PAYMENT_REVIEW }, data: { status: prev, proofSubmittedAt: null, receiptHash: null, receiptImageUrl: null } });
      logEvent('receipt', 'telegram_send_failed', { paymentId: r.id, error: String(e?.message ?? e).slice(0, 160) }, 'error');
      this.logger.warn(`chek yuborilmadi ${label(r.orderNo)}: ${String(e?.message ?? e).slice(0, 160)}`);
      throw new ServiceUnavailableException("Chekni yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring");
    }
    return { status: PaymentStatus.PAYMENT_REVIEW, orderLabel: label(r.orderNo), message: "Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi." };
  }

  private caption(r: Row, user: PaymentUser): string {
    const b = r.booking!;
    const farmerNet = r.advancePercent ? null : r.amount;
    const lines = [
      `🧾 <b>To'lov cheki ${label(r.orderNo)}</b>`,
      `💰 Summa: <b>${som(this.payable(r))}</b>`,
      `📦 ${escapeHtml(b.product.name)} · ${Number(b.quantityKg).toLocaleString('ru-RU')} kg`,
      `🛒 Xaridor: ${escapeHtml(b.market.user.fullName)} (${escapeHtml(b.market.companyName)}), ${escapeHtml(b.market.user.phone)}`,
      `🌾 Dehqon: ${escapeHtml(b.product.farmer.user.fullName)} (${escapeHtml(b.product.farmer.farmName)})`,
      `🚚 Haydovchi ulushi: ${som(r.deliveryFee)}`,
      `🏷 AgrarGo komissiyasi: ${som(r.serviceFee.add(r.feeAmount))}`,
      ...(farmerNet ? [`➡️ Dehqonga: ${som(farmerNet)}`] : []),
    ];
    void user;
    return lines.join('\n');
  }

  /** Telegram admin chatidagi tugma bosildi. Ruxsat: faqat ADMIN_PAYMENTS_CHAT_ID dan (va ro'yxat berilgan bo'lsa shu user ID lar). */
  async decideFromTelegram(chatId: string, fromId: number | undefined, approve: boolean, paymentId: string): Promise<string> {
    if (!this.manual || String(chatId) !== this.env.ADMIN_PAYMENTS_CHAT_ID) throw new ConflictException("Bu amal uchun ruxsat yo'q");
    const allow = this.env.ADMIN_PAYMENTS_USER_IDS;
    if (allow.length && !(fromId !== undefined && allow.includes(String(fromId)))) throw new ConflictException("Bu tugmani faqat ruxsat etilgan administrator bosa oladi");
    const actor = `TG:${fromId ?? '?'}`;
    const target = approve ? PaymentStatus.HELD : PaymentStatus.PAYMENT_REJECTED;
    const claimed = await this.prisma.payment.updateMany({
      where: { id: paymentId, status: PaymentStatus.PAYMENT_REVIEW, provider: MANUAL_PROVIDER },
      data: { status: target, reviewedAt: new Date(), reviewedBy: actor, ...(approve ? { heldAt: new Date(), providerRef: `MANUAL-${paymentId.slice(0, 8)}`, rejectReason: null } : { rejectReason: "Chek tasdiqlanmadi" }) },
    });
    if (claimed.count === 0) throw new ConflictException("Bu to'lov allaqachon ko'rib chiqilgan");
    const row = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, select: SELECT });
    await this.prisma.paymentEvent.create({ data: { paymentId, status: target, actor, note: approve ? "Administrator chekni tasdiqladi: pul tushdi, kafolatda" : "Administrator chekni rad etdi" } });
    if (approve) this.notify.manualPaymentApproved(paymentId); else this.notify.manualPaymentRejected(paymentId);
    if (row.reviewChatId && row.reviewMessageId && this.api?.editCaption) {
      const note = approve ? `✅ <b>Tasdiqlandi</b> (${actor})` : `❌ <b>Rad etildi</b> (${actor})`;
      await this.api.editCaption(row.reviewChatId, row.reviewMessageId, `${this.caption(row, { id: '', role: Role.MARKET })}\n\n${note}`).catch((e) => this.logger.warn(`editCaption: ${e.message}`));
    }
    return approve ? "✅ Tasdiqlandi" : "❌ Rad etildi";
  }

  // ---------- Taqsimot (payout) ----------

  private payoutView(r: Row) {
    const farmerNet = r.agentFarmerNet ?? r.amount; // hududiy agent bo'lsa dehqon sof ulushi
    const b = r.booking!;
    return {
      paymentId: r.id, bookingId: r.bookingId, orderNo: r.orderNo, orderLabel: label(r.orderNo), status: r.status, productName: b.product.name,
      totalPaid: this.payable(r).toNumber(), currency: r.currency,
      farmerNet: farmerNet.toNumber(), farmer: { name: b.product.farmer.user.fullName, farm: b.product.farmer.farmName, phone: b.product.farmer.user.phone },
      driverShare: r.deliveryFee.toNumber(), platformCommission: r.serviceFee.add(r.feeAmount).toNumber(), agentCommission: r.agentCommissionAmount.toNumber(),
      market: { name: b.market.companyName, phone: b.market.user.phone },
      releasedAt: r.releasedAt, payoutStatus: r.payoutPaidAt ? 'PAID_OUT' : 'AWAITING_PAYOUT', payoutPaidAt: r.payoutPaidAt, payoutPaidBy: r.payoutPaidBy, payoutNote: r.payoutNote,
    };
  }

  /** Yetkazilgan (pul RELEASED) qo'lda to'lovlar: to'lanishi kerak / to'langan. */
  async payouts(paid: boolean) {
    const rows = await this.prisma.payment.findMany({
      where: { provider: MANUAL_PROVIDER, status: PaymentStatus.RELEASED, bookingId: { not: null }, payoutPaidAt: paid ? { not: null } : null },
      select: SELECT, orderBy: { releasedAt: paid ? 'desc' : 'asc' }, take: 200,
    });
    return rows.map((r) => this.payoutView(r));
  }

  /** Administrator dehqon (va haydovchi) ga pulni o'tkazganini belgilaydi: PAID_OUT. */
  async markPaidOut(adminUserId: string, paymentId: string, note?: string) {
    const claimed = await this.prisma.payment.updateMany({
      where: { id: paymentId, provider: MANUAL_PROVIDER, status: PaymentStatus.RELEASED, payoutPaidAt: null },
      data: { payoutPaidAt: new Date(), payoutPaidBy: adminUserId, payoutNote: note?.trim().slice(0, 300) || null },
    });
    if (claimed.count === 0) {
      const ex = await this.prisma.payment.findUnique({ where: { id: paymentId }, select: { status: true, provider: true, payoutPaidAt: true } });
      if (!ex || ex.provider !== MANUAL_PROVIDER) throw new NotFoundException("Qo'lda to'lov topilmadi");
      throw new ConflictException(ex.payoutPaidAt ? "Bu to'lov allaqachon «To'landi» deb belgilangan" : "Taqsimot faqat yuk yetkazilib, pul chiqarilgandan keyin belgilanadi");
    }
    await this.prisma.paymentEvent.create({ data: { paymentId, status: PaymentStatus.RELEASED, actor: 'ADMIN', note: `Taqsimot to'landi (PAID_OUT)${note ? `: ${note.slice(0, 200)}` : ''}` } });
    const row = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, select: SELECT });
    return this.payoutView(row);
  }
}
