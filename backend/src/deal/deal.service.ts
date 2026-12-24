import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DealPaymentStatus, DealStage, DisputeStatus, ManualRefundStatus, PaymentStage, Prisma, ShipmentStatus } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import { join } from 'path';
import { logEvent } from '../common/log';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { assertKycForPayment } from '../kyc/kyc-gate';
import { TrustService } from '../trust/trust.service';
import { StorageService } from '../storage/storage.service';
import { NotificationService } from '../telegram/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { detectImageExt, UPLOADS_DIR } from '../profile/profile.service';
import { escapeHtml, TELEGRAM_API, TelegramApi } from '../telegram/telegram-api';
import {
  canTransition, DEPOSIT_MAX, DEPOSIT_MIN, disputeDeadlineOf, disputeVerdict, LOADING_PHOTO_FIELDS, REQUIRED_LOADING_PHOTOS, splitDeposit,
} from './deal.rules';

export const DEAL_CALLBACK = /^dp:([yn]):([0-9a-f-]{36})$/;
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const DEAL_DIR = join(UPLOADS_DIR, 'deals');
const DEAL_URL = '/uploads/deals/';
const som = (n: unknown) => `${Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 0 })} so'm`;

export interface DealUser { id: string; role: string; market?: { id: string } | null; farmer?: { id: string } | null }
type File = { buffer: Buffer; size: number; originalname?: string };

const BOOKING_SEL = {
  id: true, status: true, marketId: true, quantityKg: true, pricePerKg: true, allowedSpoilagePercent: true, loadingPhotos: true, loadingWeightKg: true, loadedAt: true,
  deliveryPhotos: true, deliveredAt: true, disputeDeadline: true, disputeStatus: true, disputeSpoilagePercent: true, disputeNote: true, receiptAcceptedAt: true,
  stagedPayment: true, depositPercent: true, depositAmount: true, remainingAmount: true, dealStage: true,
  product: { select: { name: true, farmerId: true, farmer: { select: { userId: true } } } },
  market: { select: { userId: true, companyName: true, user: { select: { fullName: true, phone: true } } } },
  payment: { select: { id: true, status: true, amount: true, deliveryFee: true, serviceFee: true, hubFee: true, currency: true } },
  shipment: { select: { status: true, deliveredAt: true, driver: { select: { userId: true } } } },
} satisfies Prisma.BookingSelect;
type Deal = Prisma.BookingGetPayload<{ select: typeof BOOKING_SEL }>;

/**
 * Bitim (Deal = Booking) oqimi: bosqichli to'lov (bo'nak 10-20% -> yuklash dalili -> qabul -> qoldiq), chek xavfsizligi (SHA-256, dublikat 409),
 * DealHistory auditi va sifat nizosi qoidalari (ruxsat etilgan nobud, 2 soatlik e'tiroz oynasi).
 */
@Injectable()
export class DealService {
  private readonly logger = new Logger('Deal');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Inject(TELEGRAM_API) private readonly api: TelegramApi | null,
    private readonly storage: StorageService,
    private readonly notify: NotificationService,
    private readonly trust: TrustService,
  ) {}

  /** Bo'nak/qoldiq tasdiqlangach ishonch balli keshi yangilanadi (bosqichli bitim metrikalari o'zgardi) */
  private async refreshTrust(dealId: string) {
    const d = await this.prisma.booking.findUnique({ where: { id: dealId }, select: { market: { select: { userId: true } }, product: { select: { farmer: { select: { userId: true } } } } } });
    if (d) this.trust.invalidate(d.market.userId, d.product.farmer.userId);
  }

  // ---------- Yordamchilar ----------

  private async load(id: string): Promise<Deal> {
    const d = await this.prisma.booking.findUnique({ where: { id }, select: BOOKING_SEL });
    if (!d) throw new NotFoundException('Bitim topilmadi');
    return d;
  }

  private asMarket(u: DealUser, d: Deal) {
    if (u.role !== 'MARKET' || !u.market || d.marketId !== u.market.id) throw new NotFoundException('Bitim topilmadi');
  }
  private asFarmer(u: DealUser, d: Deal) {
    if (u.role !== 'FARMER' || !u.farmer || d.product.farmerId !== u.farmer.id) throw new NotFoundException('Bitim topilmadi');
  }

  private asDriver(u: DealUser, d: Deal) {
    if (u.role !== 'DRIVER' || !d.shipment?.driver || d.shipment.driver.userId !== u.id) throw new NotFoundException('Bitim topilmadi');
  }

  /** Holat o'zgarishi: atomik (from -> to) + DealHistory yozuvi. Holat faqat shu funksiya orqali o'zgaradi. */
  private async transition(tx: Prisma.TransactionClient, dealId: string, from: DealStage, to: DealStage, by: string, note?: string) {
    if (!canTransition(from, to)) throw new ConflictException(`Bitim holatini ${from} dan ${to} ga o'tkazib bo'lmaydi`);
    const moved = await tx.booking.updateMany({ where: { id: dealId, dealStage: from }, data: { dealStage: to } });
    if (moved.count === 0) throw new ConflictException("Bitim holati allaqachon o'zgargan. Sahifani yangilang");
    await tx.dealHistory.create({ data: { dealId, fromStatus: from, toStatus: to, changedBy: by, note: note ?? null } });
  }

  private async saveImages(files: File[], prefix: string): Promise<string[]> {
    const exts = files.map((f) => detectImageExt(f.buffer));
    if (exts.some((e) => !e)) throw new BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
    await fs.mkdir(DEAL_DIR, { recursive: true });
    const urls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const name = `${prefix}-${randomBytes(10).toString('hex')}.${exts[i]}`;
      await fs.writeFile(join(DEAL_DIR, name), files[i].buffer);
      urls.push(`${DEAL_URL}${name}`);
    }
    return urls;
  }

  private total(d: Deal): Prisma.Decimal {
    if (!d.payment) throw new ConflictException("Bu bitim uchun to'lov hisob-kitobi hali yaratilmagan (fermer bronni tasdiqlashi kerak)");
    return d.payment.amount.add(d.payment.deliveryFee).add(d.payment.serviceFee).add(d.payment.hubFee);
  }

  // ---------- Ko'rish ----------

  async view(user: DealUser, id: string) {
    const d = await this.load(id);
    const isAdmin = user.role === 'ADMIN';
    if (!isAdmin) { if (user.role === 'MARKET') this.asMarket(user, d); else if (user.role === 'DRIVER') this.asDriver(user, d); else this.asFarmer(user, d); }
    const [payments, history] = await Promise.all([
      this.prisma.dealPayment.findMany({ where: { dealId: id }, orderBy: { createdAt: 'asc' }, select: { id: true, paymentStage: true, amount: true, status: true, verifiedAt: true, rejectReason: true, createdAt: true } }),
      this.prisma.dealHistory.findMany({ where: { dealId: id }, orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, changedBy: true, note: true, createdAt: true } }),
    ]);
    const kyc = await this.prisma.user.findUnique({ where: { id: user.id }, select: { kycStatus: true } });
    const kycWarning = !isAdmin && !!kyc && kyc.kycStatus !== 'VERIFIED' && kyc.kycStatus !== 'PENDING' && this.env.KYC_ENFORCE_MODE === 'warn';
    const deadline = d.disputeDeadline ?? (d.shipment?.deliveredAt ? disputeDeadlineOf(d.shipment.deliveredAt) : null);
    const windowOpen = !!deadline && !d.receiptAcceptedAt && d.disputeStatus === DisputeStatus.NONE && Date.now() <= deadline.getTime();
    return {
      id: d.id, productName: d.product.name, quantityKg: d.quantityKg, pricePerKg: d.pricePerKg, stagedPayment: d.stagedPayment, dealStage: d.dealStage,
      depositPercent: d.depositPercent, depositAmount: d.depositAmount, remainingAmount: d.remainingAmount,
      allowedSpoilagePercent: d.allowedSpoilagePercent, loadingPhotos: d.loadingPhotos, loadingWeightKg: d.loadingWeightKg, loadedAt: d.loadedAt,
      deliveryPhotos: d.deliveryPhotos, deliveredAt: d.shipment?.deliveredAt ?? d.deliveredAt, disputeDeadline: deadline, disputeWindowOpen: windowOpen,
      disputeStatus: d.disputeStatus, disputeSpoilagePercent: d.disputeSpoilagePercent, receiptAcceptedAt: d.receiptAcceptedAt,
      payments, history, kycWarning,
      card: user.role === 'MARKET' && d.stagedPayment ? { cardNumber: this.env.PAYMENT_CARD_NUMBER, cardHolder: this.env.PAYMENT_CARD_HOLDER } : undefined,
    };
  }

  // ---------- Bosqichli to'lovni boshlash (bo'nak) ----------

  async startStaged(user: DealUser, id: string, depositPercent: number) {
    const d = await this.load(id);
    this.asMarket(user, d);
    const kycOk = await assertKycForPayment(this.prisma, this.env, user.id);
    if (!Number.isInteger(depositPercent) || depositPercent < DEPOSIT_MIN || depositPercent > DEPOSIT_MAX) throw new BadRequestException(`Bo'nak ${DEPOSIT_MIN}% dan ${DEPOSIT_MAX}% gacha bo'lishi kerak`);
    if (d.status !== 'APPROVED') throw new ConflictException("Bosqichli to'lov faqat fermer tasdiqlagan bronda boshlanadi");
    if (d.stagedPayment && (d.dealStage !== DealStage.DEPOSIT_PENDING || (await this.prisma.dealPayment.count({ where: { dealId: id } })) > 0)) throw new ConflictException("Bu bitimda bo'nak allaqachon to'langan yoki chek yuborilgan: foizni o'zgartirib bo'lmaydi");
    if (d.payment && d.payment.status !== 'PENDING') throw new ConflictException("Bu bitim uchun to'lov allaqachon boshlangan (kafolatli to'lov)");
    const { depositAmount, remainingAmount } = splitDeposit(this.total(d), depositPercent);
    await this.prisma.$transaction(async (tx) => {
      const set = await tx.booking.updateMany({
        where: { id, OR: [{ stagedPayment: false }, { dealStage: DealStage.DEPOSIT_PENDING }] },
        data: { stagedPayment: true, depositPercent, depositAmount, remainingAmount, dealStage: DealStage.DEPOSIT_PENDING },
      });
      if (set.count === 0) throw new ConflictException("Bu bitimda bosqichli to'lov allaqachon boshlangan");
      await tx.dealHistory.create({ data: { dealId: id, fromStatus: d.stagedPayment ? DealStage.DEPOSIT_PENDING : null, toStatus: DealStage.DEPOSIT_PENDING, changedBy: `MARKET:${user.id}`, note: `Bo'nak ${depositPercent}% = ${som(depositAmount)}, qoldiq ${som(remainingAmount)}` } });
    });
    return { ...(await this.view(user, id)), kycWarning: !kycOk };
  }

  // ---------- Chek (bo'nak / qoldiq) ----------

  async submitReceipt(user: DealUser, id: string, stage: PaymentStage, file?: File) {
    if (!file?.buffer?.length) throw new BadRequestException("Chek rasmini yuklang (JPG, PNG yoki WEBP)");
    if (file.size > MAX_RECEIPT_BYTES) throw new BadRequestException('Chek rasmi 5 MB dan oshmasligi kerak');
    const ext = detectImageExt(file.buffer);
    if (!ext) throw new BadRequestException("Chek rasmi JPG, PNG yoki WEBP bo'lishi kerak");
    if (!this.api?.sendPhoto) throw new ServiceUnavailableException("Chekni qabul qilish hozircha mavjud emas. Birozdan keyin urinib ko'ring");
    const d = await this.load(id);
    this.asMarket(user, d);
    const kycOk = await assertKycForPayment(this.prisma, this.env, user.id);
    if (!d.stagedPayment || !d.dealStage) throw new ConflictException("Avval bosqichli to'lovni boshlang (bo'nak foizini tanlang)");
    const want = stage === PaymentStage.DEPOSIT ? DealStage.DEPOSIT_PENDING : DealStage.FINAL_PENDING;
    if (d.dealStage !== want) throw new ConflictException(stage === PaymentStage.DEPOSIT ? "Bo'nak bosqichi allaqachon o'tgan" : "Qoldiq to'lov faqat yuk qabul qilinganidan keyin to'lanadi");
    if (stage === PaymentStage.FINAL && d.disputeStatus === DisputeStatus.OPEN) throw new ConflictException("Ochiq nizo hal bo'lguncha qoldiq to'lov qabul qilinmaydi");

    const receiptHash = createHash('sha256').update(file.buffer).digest('hex');
    const dup = (await this.prisma.dealPayment.findUnique({ where: { receiptHash }, select: { id: true } })) ?? (await this.prisma.payment.findUnique({ where: { receiptHash }, select: { id: true } }));
    if (dup) {
      logEvent('receipt', 'duplicate', { dealId: id, stage, sameAs: dup.id });
      throw new ConflictException('Bu chek avval yuborilgan');
    }
    if (await this.prisma.dealPayment.count({ where: { dealId: id, paymentStage: stage, status: DealPaymentStatus.PENDING } })) throw new ConflictException('Chekingiz allaqachon yuborilgan va tekshirilmoqda');
    const amount = stage === PaymentStage.DEPOSIT ? d.depositAmount! : d.remainingAmount!;
    let receiptImageUrl: string;
    try { receiptImageUrl = await this.storage.put(`receipts/deal-${id}-${stage.toLowerCase()}-${receiptHash.slice(0, 12)}.${ext}`, file.buffer, ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp'); }
    catch (e: any) { logEvent('receipt', 'storage_failed', { dealId: id, stage, error: String(e?.message ?? e).slice(0, 160) }, 'error'); throw new ServiceUnavailableException("Chekni saqlab bo'lmadi. Birozdan keyin qayta urinib ko'ring"); }
    let row;
    try {
      row = await this.prisma.dealPayment.create({ data: { dealId: id, payerId: user.id, amount, paymentStage: stage, receiptHash, receiptImageUrl } });
    } catch (e: any) {
      if (e?.code === 'P2002') throw new ConflictException('Bu chek avval yuborilgan'); // parallel dublikat
      throw e;
    }
    try {
      const messageId = await this.api.sendPhoto(
        this.env.ADMIN_PAYMENTS_CHAT_ID, { data: file.buffer, filename: `deal-${id.slice(0, 8)}-${stage}.${ext}`, mime: ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp' },
        this.caption(d, row.paymentStage, row.amount),
        [[{ text: '✅ Tasdiqlash (Pul tushdi)', callback: `dp:y:${row.id}` }, { text: '❌ Rad etish', callback: `dp:n:${row.id}` }]],
      );
      await this.prisma.dealPayment.update({ where: { id: row.id }, data: { receiptImage: `tg:${this.env.ADMIN_PAYMENTS_CHAT_ID}:${messageId}` } }); // rasm saqlanmaydi: faqat Telegram xabari havolasi
    } catch (e: any) {
      await this.prisma.dealPayment.delete({ where: { id: row.id } }).catch(() => undefined); // xaridor qayta urinadi
      logEvent('receipt', 'telegram_send_failed', { dealId: id, stage, error: String(e?.message ?? e).slice(0, 160) }, 'error');
      throw new ServiceUnavailableException("Chekni yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring");
    }
    await this.prisma.dealHistory.create({ data: { dealId: id, fromStatus: d.dealStage, toStatus: d.dealStage, changedBy: `MARKET:${user.id}`, note: `${stage === PaymentStage.DEPOSIT ? "Bo'nak" : 'Qoldiq'} cheki yuborildi (${som(amount)})` } });
    return { status: DealPaymentStatus.PENDING, paymentId: row.id, kycWarning: !kycOk, message: 'Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi.' };
  }

  private caption(d: Deal, stage: PaymentStage, amount: Prisma.Decimal): string {
    return [
      `🧾 <b>${stage === PaymentStage.DEPOSIT ? "Bo'nak" : 'Qoldiq'} cheki</b> · bitim ${d.id.slice(0, 8)}`,
      `💰 Summa: <b>${som(amount)}</b>`,
      `📦 ${escapeHtml(d.product.name)} · ${Number(d.quantityKg).toLocaleString('ru-RU')} kg`,
      `🛒 Xaridor: ${escapeHtml(d.market.user.fullName)} (${escapeHtml(d.market.companyName)}), ${escapeHtml(d.market.user.phone)}`,
    ].join('\n');
  }

  // ---------- Administrator qarori ----------

  /** Telegram tugmasi (dp:y|n:<id>): faqat ADMIN_PAYMENTS_CHAT_ID guruhi (va ruxsat etilgan foydalanuvchilar) */
  async decideFromTelegram(chatId: string, fromId: number | undefined, approve: boolean, paymentId: string): Promise<string> {
    if (String(chatId) !== this.env.ADMIN_PAYMENTS_CHAT_ID) throw new ConflictException("Bu amal uchun ruxsat yo'q");
    const allow = this.env.ADMIN_PAYMENTS_USER_IDS;
    if (allow.length && !(fromId !== undefined && allow.includes(String(fromId)))) throw new ConflictException('Bu tugmani faqat ruxsat etilgan administrator bosa oladi');
    const r = await this.decide(`TG:${fromId ?? '?'}`, paymentId, approve);
    if ('alreadyProcessed' in r) return "ℹ️ Allaqachon ko'rib chiqilgan";
    return approve ? '✅ Tasdiqlandi' : '❌ Rad etildi';
  }

  async decide(verifiedBy: string, paymentId: string, approve: boolean, reason?: string) {
    const p = await this.prisma.dealPayment.findUnique({ where: { id: paymentId }, select: { id: true, dealId: true, paymentStage: true, status: true, receiptImage: true } });
    if (!p) throw new NotFoundException("To'lov topilmadi");
    if (approve && p.paymentStage === PaymentStage.FINAL) {
      const d = await this.load(p.dealId);
      if (d.disputeStatus === DisputeStatus.OPEN) throw new ConflictException("Ochiq nizo hal bo'lguncha qoldiq to'lovni tasdiqlab bo'lmaydi");
    }
    const done = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.dealPayment.updateMany({
        where: { id: paymentId, status: DealPaymentStatus.PENDING },
        data: { status: approve ? DealPaymentStatus.APPROVED : DealPaymentStatus.REJECTED, verifiedBy, verifiedAt: new Date(), rejectReason: approve ? null : (reason?.trim().slice(0, 300) || 'Chek tasdiqlanmadi') },
      });
      if (claimed.count === 0) return false; // allaqachon ko'rib chiqilgan (ikki marta bosish / poyga): idempotent
      if (approve) {
        // Bitim holati faqat to'lov tasdiqlangandan keyin o'zgaradi
        if (p.paymentStage === PaymentStage.DEPOSIT) await this.transition(tx, p.dealId, DealStage.DEPOSIT_PENDING, DealStage.DEPOSIT_PAID, verifiedBy, "Bo'nak tasdiqlandi");
        else await this.transition(tx, p.dealId, DealStage.FINAL_PENDING, DealStage.COMPLETED, verifiedBy, 'Qoldiq tasdiqlandi: bitim yakunlandi');
      } else {
        await tx.dealHistory.create({ data: { dealId: p.dealId, fromStatus: null, toStatus: 'PAYMENT_REJECTED', changedBy: verifiedBy, note: `${p.paymentStage} cheki rad etildi` } });
      }
      return true;
    });
    if (!done) {
      const cur = await this.prisma.dealPayment.findUnique({ where: { id: paymentId }, select: { status: true } });
      return { status: cur?.status ?? p.status, alreadyProcessed: true };
    }
    logEvent('payment', approve ? 'deal_payment_approved' : 'deal_payment_rejected', { paymentId, dealId: p.dealId, stage: p.paymentStage, by: verifiedBy }, 'info');
    const m = /^tg:(-?\d+):(\d+)$/.exec(p.receiptImage ?? '');
    if (m && this.api?.editCaption) {
      const d = await this.load(p.dealId);
      const amount = p.paymentStage === PaymentStage.DEPOSIT ? d.depositAmount! : d.remainingAmount!;
      await this.api.editCaption(m[1], Number(m[2]), `${this.caption(d, p.paymentStage, amount)}\n\n${approve ? '✅ <b>Tasdiqlandi</b>' : '❌ <b>Rad etildi</b>'} (${escapeHtml(verifiedBy)})`).catch((e) => this.logger.warn(`editCaption: ${e.message}`));
    }
    if (approve) await this.refreshTrust(p.dealId).catch(() => undefined);
    if (approve) this.notify.dealEvent(p.dealId, p.paymentStage === PaymentStage.DEPOSIT ? 'DEPOSIT_APPROVED' : 'FINAL_APPROVED');
    else this.notify.dealEvent(p.dealId, 'PAYMENT_REJECTED', { paymentId, note: reason?.trim().slice(0, 200) || undefined });
    return { status: approve ? DealPaymentStatus.APPROVED : DealPaymentStatus.REJECTED };
  }

  /** Administrator: chekning o'z saqlovimizdagi nusxasi (Telegram xabari o'chsa ham) */
  async receiptFile(paymentId: string, kind: 'deal' | 'escrow' = 'deal') {
    const url = kind === 'deal'
      ? (await this.prisma.dealPayment.findUnique({ where: { id: paymentId }, select: { receiptImageUrl: true } }))?.receiptImageUrl
      : (await this.prisma.payment.findUnique({ where: { id: paymentId }, select: { receiptImageUrl: true } }))?.receiptImageUrl;
    const f = url ? await this.storage.get(url) : null;
    if (!f) throw new NotFoundException('Chek nusxasi topilmadi');
    return f;
  }

  async pendingPayments() {
    return this.prisma.dealPayment.findMany({ where: { status: DealPaymentStatus.PENDING }, orderBy: { createdAt: 'asc' }, take: 200, select: { id: true, dealId: true, paymentStage: true, amount: true, createdAt: true } });
  }

  // ---------- Yuklash dalili (fermer) ----------

  async loading(user: DealUser, id: string, files: Record<string, File[] | undefined>, weightKg: number) {
    const d = await this.load(id);
    // Yuklash dalilini shu bitimning fermeri, biriktirilgan haydovchisi yoki operator/admin (fermer nomidan) yuboradi; begona — 404
    const isOwnFarmer = user.role === 'FARMER' && !!user.farmer && d.product.farmerId === user.farmer.id;
    const isOwnDriver = user.role === 'DRIVER' && d.shipment?.driver?.userId === user.id;
    if (user.role !== 'ADMIN' && !isOwnFarmer && !isOwnDriver) throw new ForbiddenException("Yuklash dalilini faqat shu bitimning fermeri, biriktirilgan haydovchisi yoki operator yuboradi");
    if (d.status !== 'APPROVED') throw new ConflictException('Yuklash dalili faqat tasdiqlangan bronda yuboriladi');
    if (d.stagedPayment && d.dealStage !== DealStage.DEPOSIT_PAID) throw new ConflictException("Bo'nak tasdiqlanmaguncha yuklab bo'lmaydi");
    if (d.loadedAt) throw new ConflictException('Yuklash dalili allaqachon yuborilgan');
    const picked = LOADING_PHOTO_FIELDS.map((f) => files[f]?.[0]);
    if (picked.some((f) => !f?.buffer?.length) || picked.length < REQUIRED_LOADING_PHOTOS) throw new BadRequestException('3 ta rasm majburiy: umumiy ko\'rinish (overview), yaqin plan (closeup) va tarozi (scale)');
    if (!(weightKg > 0)) throw new BadRequestException("Tarozida o'lchangan og'irlikni (kg) kiriting");
    const urls = await this.saveImages(picked as File[], `load-${id.slice(0, 8)}`);
    await this.prisma.$transaction(async (tx) => {
      const set = await tx.booking.updateMany({ where: { id, loadedAt: null }, data: { loadingPhotos: urls, loadingWeightKg: new Prisma.Decimal(weightKg), loadedAt: new Date() } });
      if (set.count === 0) throw new ConflictException('Yuklash dalili allaqachon yuborilgan');
      const by = `${user.role}:${user.id}`, note = `Yuklandi: ${weightKg} kg, 3 ta rasm (yukladi: ${user.role === 'ADMIN' ? 'operator/admin' : user.role === 'DRIVER' ? 'haydovchi' : 'fermer'})`;
      if (d.stagedPayment) await this.transition(tx, id, DealStage.DEPOSIT_PAID, DealStage.LOADED, by, note);
      else await tx.dealHistory.create({ data: { dealId: id, fromStatus: null, toStatus: 'LOADED', changedBy: by, note } });
      await tx.dealHistory.updateMany({ where: { dealId: id, toStatus: 'LOADED', actorId: null }, data: { actorId: user.id, actorRole: user.role } });
    });
    this.notify.dealEvent(id, 'LOADING_UPLOADED');
    return this.view(user, id);
  }

  // ---------- Qabul va nizo (xaridor) ----------

  private async delivered(d: Deal): Promise<Date> {
    const at = d.shipment?.deliveredAt;
    if (!at || (d.shipment?.status !== ShipmentStatus.DELIVERED && d.shipment?.status !== ShipmentStatus.PARTIALLY_COMPLETED)) throw new ConflictException('Yuk hali yetkazilmagan');
    if (!d.disputeDeadline) await this.prisma.booking.updateMany({ where: { id: d.id, disputeDeadline: null }, data: { deliveredAt: at, disputeDeadline: disputeDeadlineOf(at) } });
    return at;
  }

  /** Xaridor yukni qabul qildi: e'tiroz oynasi yopiladi, to'lovni chiqarish bloklanmaydi */
  async acceptReceipt(user: DealUser, id: string) {
    const d = await this.load(id);
    this.asMarket(user, d);
    await this.delivered(d);
    if (d.disputeStatus === DisputeStatus.OPEN) throw new ConflictException("Ochiq nizo bor: hal bo'lguncha qabulni tasdiqlab bo'lmaydi");
    await this.prisma.$transaction(async (tx) => {
      const set = await tx.booking.updateMany({ where: { id, receiptAcceptedAt: null }, data: { receiptAcceptedAt: new Date() } });
      if (set.count === 0) throw new ConflictException('Qabul allaqachon tasdiqlangan');
      await tx.dealHistory.create({ data: { dealId: id, fromStatus: d.disputeStatus, toStatus: d.disputeStatus, changedBy: `MARKET:${user.id}`, note: "Xaridor yukni qabul qildi: e'tiroz oynasi yopildi" } });
      if (d.stagedPayment && d.dealStage === DealStage.LOADED) {
        await this.transition(tx, id, DealStage.LOADED, DealStage.DELIVERED, `MARKET:${user.id}`, 'Yuk yetkazildi va qabul qilindi');
        await this.transition(tx, id, DealStage.DELIVERED, DealStage.FINAL_PENDING, `MARKET:${user.id}`, "Qoldiq to'lov kutilmoqda");
      }
    });
    return this.view(user, id);
  }

  async openDispute(user: DealUser, id: string, spoilagePercent: number, note: string | undefined, photos: File[]) {
    const d = await this.load(id);
    this.asMarket(user, d);
    if (d.disputeStatus !== DisputeStatus.NONE) throw new ConflictException("Bu bitim bo'yicha nizo allaqachon ochilgan");
    const at = await this.delivered(d);
    const deadline = d.disputeDeadline ?? disputeDeadlineOf(at);
    const v = disputeVerdict({ now: new Date(), deadline, receiptAcceptedAt: d.receiptAcceptedAt, spoilagePercent, allowedPercent: d.allowedSpoilagePercent.toNumber() });
    if (!v.ok) {
      const msg = {
        NOT_DELIVERED: 'Yuk hali yetkazilmagan',
        CLOSED_ACCEPTED: "Yuk qabul qilingan: e'tiroz oynasi yopilgan",
        CLOSED_DEADLINE: "E'tiroz muddati (yetkazilgandan 2 soat) tugagan: nizo ochib bo'lmaydi",
        WITHIN_ALLOWED: `Nobud ${spoilagePercent}% ruxsat etilgan ${d.allowedSpoilagePercent}% dan oshmagan: nizo ochilmaydi`,
      }[v.reason];
      logEvent('deal', 'dispute_rejected', { dealId: id, reason: v.reason });
      throw new ConflictException(msg);
    }
    if (photos.length < 1 || photos.length > 5) throw new BadRequestException("Dalil sifatida 1-5 ta rasm yuklang");
    const urls = await this.saveImages(photos, `dlv-${id.slice(0, 8)}`);
    await this.prisma.$transaction(async (tx) => {
      const set = await tx.booking.updateMany({
        where: { id, disputeStatus: DisputeStatus.NONE, receiptAcceptedAt: null },
        data: { disputeStatus: DisputeStatus.OPEN, disputeSpoilagePercent: new Prisma.Decimal(spoilagePercent), disputeNote: note?.trim().slice(0, 500) || null, deliveryPhotos: urls, deliveredAt: at, disputeDeadline: deadline },
      });
      if (set.count === 0) throw new ConflictException("Nizo ochib bo'lmaydi: holat o'zgargan");
      await tx.dealHistory.create({ data: { dealId: id, fromStatus: DisputeStatus.NONE, toStatus: DisputeStatus.OPEN, changedBy: `MARKET:${user.id}`, actorId: user.id, actorRole: 'MARKET', note: `Nobud ${spoilagePercent}% (ruxsat ${d.allowedSpoilagePercent}%)` } });
    });
    this.notify.dealEvent(id, 'DISPUTE_OPENED');
    return this.view(user, id);
  }

  /** Administrator/operator nizoni hal qiladi. FULL — fermer foydasiga; PARTIAL — xaridorga `refundAmount` qaytariladi (qoldiq to'lovdan ushlanadi). */
  async resolveDispute(adminId: string, id: string, kind: 'FULL' | 'PARTIAL', note: string, refundAmount?: number) {
    const reason = (note ?? '').trim();
    if (reason.length < 3) throw new BadRequestException('Qaror sababini (izoh) yozing');
    const d = await this.load(id);
    let refund: Prisma.Decimal | null = null;
    if (kind === 'PARTIAL') {
      const total = this.total(d);
      if (!(Number(refundAmount) > 0)) throw new BadRequestException('Qisman hal qilishda qaytariladigan summani kiriting');
      if (new Prisma.Decimal(refundAmount!).toDecimalPlaces(2).gt(total)) throw new BadRequestException(`Qaytariladigan summa bitim summasidan (${som(total)}) oshmasligi kerak`);
      refund = new Prisma.Decimal(refundAmount!).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP); // float xatosi (0.1+0.2) tiyingacha yaxlitlanadi
      if (refund.lte(0)) throw new BadRequestException('Qisman hal qilishda qaytariladigan summani kiriting');
    }
    const to = kind === 'FULL' ? DisputeStatus.RESOLVED_FULL : DisputeStatus.RESOLVED_PARTIAL;
    let manual = new Prisma.Decimal(0);
    const ok = await this.prisma.$transaction(async (tx) => {
      const set = await tx.booking.updateMany({ where: { id, disputeStatus: DisputeStatus.OPEN }, data: { disputeStatus: to, disputeRefundAmount: refund, disputeResolutionNote: reason.slice(0, 500), disputeResolvedAt: new Date() } });
      if (set.count === 0) return false;
      if (refund) {
        // Qaytarish avvalo to'lanmagan qoldiqdan ushlanadi; ortig'i (yoki qoldiq allaqachon to'langan / bosqichli emas bo'lsa — hammasi)
        // operator tomonidan QO'LDA qaytariladi: manualRefundStatus=PENDING (admin «Qo'lda qaytarildi» bilan yopadi).
        const finalPaid = d.stagedPayment ? (await tx.dealPayment.count({ where: { dealId: id, paymentStage: PaymentStage.FINAL, status: DealPaymentStatus.APPROVED } })) > 0 : true;
        const left = d.stagedPayment && !finalPaid && d.remainingAmount ? d.remainingAmount : new Prisma.Decimal(0);
        if (d.stagedPayment && !finalPaid && d.remainingAmount) await tx.booking.update({ where: { id }, data: { remainingAmount: refund.gte(left) ? new Prisma.Decimal(0) : left.sub(refund) } });
        const overflow = refund.sub(left);
        if (overflow.gt(0)) {
          manual = overflow;
          await tx.booking.update({ where: { id }, data: { manualRefundAmount: overflow, manualRefundStatus: ManualRefundStatus.PENDING,
            manualRefundReason: `Nizo (qisman hal): xaridorga ${som(refund)} qaytarilishi kerak, qoldiq to'lov ${som(left)} — ortig'ini (${som(overflow)}) qo'lda qaytaring` } });
        }
      }
      await tx.dealHistory.create({ data: { dealId: id, fromStatus: DisputeStatus.OPEN, toStatus: to, changedBy: `ADMIN:${adminId}`, actorId: adminId, actorRole: 'ADMIN', note: `${kind === 'FULL' ? "Fermer foydasiga" : `Qisman: ${som(refund!)} qaytariladi`}. Sabab: ${reason.slice(0, 300)}` } });
      return true;
    });
    if (!ok) throw new ConflictException('Ochiq nizo topilmadi yoki allaqachon hal qilingan');
    logEvent('deal', 'dispute_resolved', { dealId: id, kind, refund: refund?.toNumber() ?? 0, by: adminId }, 'info');
    this.notify.dealEvent(id, kind === 'FULL' ? 'DISPUTE_RESOLVED_FULL' : 'DISPUTE_RESOLVED_PARTIAL', { note: reason, refund: refund?.toNumber() });
    return { disputeStatus: to, refundAmount: refund?.toNumber() ?? 0, manualRefundAmount: manual.toNumber(), manualRefundStatus: manual.gt(0) ? 'PENDING' : 'NONE' };
  }

  /** Administrator: qo'lda qaytarilishi kerak (PENDING) yoki yopilgan (COMPLETED) yozuvlar */
  async manualRefunds(status: 'PENDING' | 'COMPLETED' = 'PENDING') {
    const rows = await this.prisma.booking.findMany({
      where: { manualRefundStatus: status }, orderBy: status === 'PENDING' ? { updatedAt: 'asc' } : { manualRefundCompletedAt: 'desc' }, take: 100,
      select: { id: true, quantityKg: true, manualRefundAmount: true, manualRefundStatus: true, manualRefundReason: true, manualRefundNote: true, manualRefundCompletedBy: true, manualRefundCompletedAt: true, dealStage: true, disputeStatus: true,
        product: { select: { name: true, farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true } } } } } },
        market: { select: { companyName: true, user: { select: { fullName: true, phone: true } } } } },
    });
    return rows.map((r) => ({
      id: r.id, productName: r.product.name, quantityKg: r.quantityKg, amount: r.manualRefundAmount, status: r.manualRefundStatus, reason: r.manualRefundReason, note: r.manualRefundNote,
      completedBy: r.manualRefundCompletedBy, completedAt: r.manualRefundCompletedAt, dealStage: r.dealStage, disputeStatus: r.disputeStatus,
      farmer: { name: r.product.farmer.user.fullName, farm: r.product.farmer.farmName, phone: r.product.farmer.user.phone },
      market: { name: r.market.user.fullName, company: r.market.companyName, phone: r.market.user.phone },
    }));
  }

  /** Operator qo'lda qaytarishni yopadi: izoh (kim/qachon/qayerga/chek) majburiy. Takroriy chaqiruv: 409. */
  async completeManualRefund(adminId: string, id: string, note: string) {
    const text = (note ?? '').trim();
    if (text.length < 3) throw new BadRequestException("Izoh majburiy: kim, qachon, qayerga qaytardi yoki chek havolasi");
    const b = await this.prisma.booking.findUnique({ where: { id }, select: { manualRefundAmount: true } });
    if (!b) throw new NotFoundException('Bitim topilmadi');
    const done = await this.prisma.$transaction(async (tx) => {
      const r = await tx.booking.updateMany({ where: { id, manualRefundStatus: ManualRefundStatus.PENDING },
        data: { manualRefundStatus: ManualRefundStatus.COMPLETED, manualRefundNote: text.slice(0, 500), manualRefundCompletedBy: adminId, manualRefundCompletedAt: new Date() } });
      if (r.count === 0) return false;
      await tx.dealHistory.create({ data: { dealId: id, fromStatus: 'MANUAL_REFUND_PENDING', toStatus: 'MANUAL_REFUND_COMPLETED', changedBy: `ADMIN:${adminId}`, actorId: adminId, actorRole: 'ADMIN', note: `Qo'lda qaytarildi: ${som(b.manualRefundAmount)} · ${text.slice(0, 300)}` } });
      return true;
    });
    if (!done) throw new ConflictException("Qo'lda qaytarish kutilmayapti yoki allaqachon yopilgan");
    logEvent('deal', 'manual_refund_completed', { dealId: id, amount: b.manualRefundAmount.toNumber(), by: adminId }, 'info');
    this.notify.dealEvent(id, 'MANUAL_REFUND_DONE', { refund: b.manualRefundAmount.toNumber() });
    return { manualRefundStatus: 'COMPLETED', amount: b.manualRefundAmount.toNumber() };
  }

  /** Administrator: ochiq nizolar (fermer/xaridor, summa, ruxsat etilgan nobud, yuklash va qabul rasmlari yonma-yon) */
  async openDisputes() {
    const rows = await this.prisma.booking.findMany({
      where: { disputeStatus: DisputeStatus.OPEN }, orderBy: { disputeDeadline: 'asc' }, take: 100,
      select: { id: true, quantityKg: true, allowedSpoilagePercent: true, disputeSpoilagePercent: true, disputeNote: true, loadingPhotos: true, deliveryPhotos: true, loadingWeightKg: true, deliveredAt: true,
        product: { select: { name: true, farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true } } } } } },
        market: { select: { companyName: true, user: { select: { fullName: true, phone: true } } } },
        payment: { select: { amount: true, deliveryFee: true, serviceFee: true, hubFee: true } } },
    });
    return rows.map((r) => ({
      id: r.id, productName: r.product.name, quantityKg: r.quantityKg, loadingWeightKg: r.loadingWeightKg, deliveredAt: r.deliveredAt,
      totalAmount: r.payment ? r.payment.amount.add(r.payment.deliveryFee).add(r.payment.serviceFee).add(r.payment.hubFee) : null,
      allowedSpoilagePercent: r.allowedSpoilagePercent, disputeSpoilagePercent: r.disputeSpoilagePercent, disputeNote: r.disputeNote,
      loadingPhotos: r.loadingPhotos, deliveryPhotos: r.deliveryPhotos,
      farmer: { name: r.product.farmer.user.fullName, farm: r.product.farmer.farmName, phone: r.product.farmer.user.phone },
      market: { name: r.market.user.fullName, company: r.market.companyName, phone: r.market.user.phone },
    }));
  }

  /** Administrator/operator: bo'nak to'langan, lekin yuklash dalili hali yuborilmagan bitimlar (fermer nomidan yuklash uchun) */
  async awaitingLoading() {
    const rows = await this.prisma.booking.findMany({
      where: { stagedPayment: true, dealStage: DealStage.DEPOSIT_PAID, loadedAt: null, status: 'APPROVED' }, orderBy: { updatedAt: 'asc' }, take: 100,
      select: { id: true, quantityKg: true, product: { select: { name: true, farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true } } } } } } },
    });
    return rows.map((r) => ({ id: r.id, productName: r.product.name, quantityKg: r.quantityKg, farmer: { name: r.product.farmer.user.fullName, farm: r.product.farmer.farmName, phone: r.product.farmer.user.phone } }));
  }
}
