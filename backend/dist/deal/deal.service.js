"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DealService = exports.MAX_RECEIPT_BYTES = exports.DEAL_CALLBACK = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const log_1 = require("../common/log");
const app_env_module_1 = require("../config/app-env.module");
const kyc_gate_1 = require("../kyc/kyc-gate");
const trust_service_1 = require("../trust/trust.service");
const storage_service_1 = require("../storage/storage.service");
const notification_service_1 = require("../telegram/notification.service");
const prisma_service_1 = require("../prisma/prisma.service");
const profile_service_1 = require("../profile/profile.service");
const telegram_api_1 = require("../telegram/telegram-api");
const deal_rules_1 = require("./deal.rules");
exports.DEAL_CALLBACK = /^dp:([yn]):([0-9a-f-]{36})$/;
exports.MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const DEAL_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'deals');
const DEAL_URL = '/uploads/deals/';
const som = (n) => `${Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 0 })} so'm`;
const BOOKING_SEL = {
    id: true, status: true, marketId: true, quantityKg: true, pricePerKg: true, allowedSpoilagePercent: true, loadingPhotos: true, loadingWeightKg: true, loadedAt: true,
    deliveryPhotos: true, deliveredAt: true, disputeDeadline: true, disputeStatus: true, disputeSpoilagePercent: true, disputeNote: true, receiptAcceptedAt: true,
    stagedPayment: true, depositPercent: true, depositAmount: true, remainingAmount: true, dealStage: true,
    product: { select: { name: true, farmerId: true, farmer: { select: { userId: true } } } },
    market: { select: { userId: true, companyName: true, user: { select: { fullName: true, phone: true } } } },
    payment: { select: { id: true, status: true, amount: true, deliveryFee: true, serviceFee: true, hubFee: true, currency: true } },
    shipment: { select: { status: true, deliveredAt: true, driver: { select: { userId: true } } } },
};
let DealService = class DealService {
    constructor(prisma, env, api, storage, notify, trust) {
        this.prisma = prisma;
        this.env = env;
        this.api = api;
        this.storage = storage;
        this.notify = notify;
        this.trust = trust;
        this.logger = new common_1.Logger('Deal');
    }
    async refreshTrust(dealId) {
        const d = await this.prisma.booking.findUnique({ where: { id: dealId }, select: { market: { select: { userId: true } }, product: { select: { farmer: { select: { userId: true } } } } } });
        if (d)
            this.trust.invalidate(d.market.userId, d.product.farmer.userId);
    }
    async load(id) {
        const d = await this.prisma.booking.findUnique({ where: { id }, select: BOOKING_SEL });
        if (!d)
            throw new common_1.NotFoundException('Bitim topilmadi');
        return d;
    }
    asMarket(u, d) {
        if (u.role !== 'MARKET' || !u.market || d.marketId !== u.market.id)
            throw new common_1.NotFoundException('Bitim topilmadi');
    }
    asFarmer(u, d) {
        if (u.role !== 'FARMER' || !u.farmer || d.product.farmerId !== u.farmer.id)
            throw new common_1.NotFoundException('Bitim topilmadi');
    }
    asDriver(u, d) {
        if (u.role !== 'DRIVER' || !d.shipment?.driver || d.shipment.driver.userId !== u.id)
            throw new common_1.NotFoundException('Bitim topilmadi');
    }
    async transition(tx, dealId, from, to, by, note) {
        if (!(0, deal_rules_1.canTransition)(from, to))
            throw new common_1.ConflictException(`Bitim holatini ${from} dan ${to} ga o'tkazib bo'lmaydi`);
        const moved = await tx.booking.updateMany({ where: { id: dealId, dealStage: from }, data: { dealStage: to } });
        if (moved.count === 0)
            throw new common_1.ConflictException("Bitim holati allaqachon o'zgargan. Sahifani yangilang");
        await tx.dealHistory.create({ data: { dealId, fromStatus: from, toStatus: to, changedBy: by, note: note ?? null } });
    }
    async saveImages(files, prefix) {
        const exts = files.map((f) => (0, profile_service_1.detectImageExt)(f.buffer));
        if (exts.some((e) => !e))
            throw new common_1.BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
        await fs_1.promises.mkdir(DEAL_DIR, { recursive: true });
        const urls = [];
        for (let i = 0; i < files.length; i++) {
            const name = `${prefix}-${(0, crypto_1.randomBytes)(10).toString('hex')}.${exts[i]}`;
            await fs_1.promises.writeFile((0, path_1.join)(DEAL_DIR, name), files[i].buffer);
            urls.push(`${DEAL_URL}${name}`);
        }
        return urls;
    }
    total(d) {
        if (!d.payment)
            throw new common_1.ConflictException("Bu bitim uchun to'lov hisob-kitobi hali yaratilmagan (fermer bronni tasdiqlashi kerak)");
        return d.payment.amount.add(d.payment.deliveryFee).add(d.payment.serviceFee).add(d.payment.hubFee);
    }
    async view(user, id) {
        const d = await this.load(id);
        const isAdmin = user.role === 'ADMIN';
        if (!isAdmin) {
            if (user.role === 'MARKET')
                this.asMarket(user, d);
            else if (user.role === 'DRIVER')
                this.asDriver(user, d);
            else
                this.asFarmer(user, d);
        }
        const [payments, history] = await Promise.all([
            this.prisma.dealPayment.findMany({ where: { dealId: id }, orderBy: { createdAt: 'asc' }, select: { id: true, paymentStage: true, amount: true, status: true, verifiedAt: true, rejectReason: true, createdAt: true } }),
            this.prisma.dealHistory.findMany({ where: { dealId: id }, orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, changedBy: true, note: true, createdAt: true } }),
        ]);
        const kyc = await this.prisma.user.findUnique({ where: { id: user.id }, select: { kycStatus: true } });
        const kycWarning = !isAdmin && !!kyc && kyc.kycStatus !== 'VERIFIED' && kyc.kycStatus !== 'PENDING' && this.env.KYC_ENFORCE_MODE === 'warn';
        const deadline = d.disputeDeadline ?? (d.shipment?.deliveredAt ? (0, deal_rules_1.disputeDeadlineOf)(d.shipment.deliveredAt) : null);
        const windowOpen = !!deadline && !d.receiptAcceptedAt && d.disputeStatus === client_1.DisputeStatus.NONE && Date.now() <= deadline.getTime();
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
    async startStaged(user, id, depositPercent) {
        const d = await this.load(id);
        this.asMarket(user, d);
        const kycOk = await (0, kyc_gate_1.assertKycForPayment)(this.prisma, this.env, user.id);
        if (!Number.isInteger(depositPercent) || depositPercent < deal_rules_1.DEPOSIT_MIN || depositPercent > deal_rules_1.DEPOSIT_MAX)
            throw new common_1.BadRequestException(`Bo'nak ${deal_rules_1.DEPOSIT_MIN}% dan ${deal_rules_1.DEPOSIT_MAX}% gacha bo'lishi kerak`);
        if (d.status !== 'APPROVED')
            throw new common_1.ConflictException("Bosqichli to'lov faqat fermer tasdiqlagan bronda boshlanadi");
        if (d.stagedPayment && (d.dealStage !== client_1.DealStage.DEPOSIT_PENDING || (await this.prisma.dealPayment.count({ where: { dealId: id } })) > 0))
            throw new common_1.ConflictException("Bu bitimda bo'nak allaqachon to'langan yoki chek yuborilgan: foizni o'zgartirib bo'lmaydi");
        if (d.payment && d.payment.status !== 'PENDING')
            throw new common_1.ConflictException("Bu bitim uchun to'lov allaqachon boshlangan (kafolatli to'lov)");
        const { depositAmount, remainingAmount } = (0, deal_rules_1.splitDeposit)(this.total(d), depositPercent);
        await this.prisma.$transaction(async (tx) => {
            const set = await tx.booking.updateMany({
                where: { id, OR: [{ stagedPayment: false }, { dealStage: client_1.DealStage.DEPOSIT_PENDING }] },
                data: { stagedPayment: true, depositPercent, depositAmount, remainingAmount, dealStage: client_1.DealStage.DEPOSIT_PENDING },
            });
            if (set.count === 0)
                throw new common_1.ConflictException("Bu bitimda bosqichli to'lov allaqachon boshlangan");
            await tx.dealHistory.create({ data: { dealId: id, fromStatus: d.stagedPayment ? client_1.DealStage.DEPOSIT_PENDING : null, toStatus: client_1.DealStage.DEPOSIT_PENDING, changedBy: `MARKET:${user.id}`, note: `Bo'nak ${depositPercent}% = ${som(depositAmount)}, qoldiq ${som(remainingAmount)}` } });
        });
        return { ...(await this.view(user, id)), kycWarning: !kycOk };
    }
    async submitReceipt(user, id, stage, file) {
        if (!file?.buffer?.length)
            throw new common_1.BadRequestException("Chek rasmini yuklang (JPG, PNG yoki WEBP)");
        if (file.size > exports.MAX_RECEIPT_BYTES)
            throw new common_1.BadRequestException('Chek rasmi 5 MB dan oshmasligi kerak');
        const ext = (0, profile_service_1.detectImageExt)(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException("Chek rasmi JPG, PNG yoki WEBP bo'lishi kerak");
        if (!this.api?.sendPhoto)
            throw new common_1.ServiceUnavailableException("Chekni qabul qilish hozircha mavjud emas. Birozdan keyin urinib ko'ring");
        const d = await this.load(id);
        this.asMarket(user, d);
        const kycOk = await (0, kyc_gate_1.assertKycForPayment)(this.prisma, this.env, user.id);
        if (!d.stagedPayment || !d.dealStage)
            throw new common_1.ConflictException("Avval bosqichli to'lovni boshlang (bo'nak foizini tanlang)");
        const want = stage === client_1.PaymentStage.DEPOSIT ? client_1.DealStage.DEPOSIT_PENDING : client_1.DealStage.FINAL_PENDING;
        if (d.dealStage !== want)
            throw new common_1.ConflictException(stage === client_1.PaymentStage.DEPOSIT ? "Bo'nak bosqichi allaqachon o'tgan" : "Qoldiq to'lov faqat yuk qabul qilinganidan keyin to'lanadi");
        if (stage === client_1.PaymentStage.FINAL && d.disputeStatus === client_1.DisputeStatus.OPEN)
            throw new common_1.ConflictException("Ochiq nizo hal bo'lguncha qoldiq to'lov qabul qilinmaydi");
        const receiptHash = (0, crypto_1.createHash)('sha256').update(file.buffer).digest('hex');
        const dup = (await this.prisma.dealPayment.findUnique({ where: { receiptHash }, select: { id: true } })) ?? (await this.prisma.payment.findUnique({ where: { receiptHash }, select: { id: true } }));
        if (dup) {
            (0, log_1.logEvent)('receipt', 'duplicate', { dealId: id, stage, sameAs: dup.id });
            throw new common_1.ConflictException('Bu chek avval yuborilgan');
        }
        if (await this.prisma.dealPayment.count({ where: { dealId: id, paymentStage: stage, status: client_1.DealPaymentStatus.PENDING } }))
            throw new common_1.ConflictException('Chekingiz allaqachon yuborilgan va tekshirilmoqda');
        const amount = stage === client_1.PaymentStage.DEPOSIT ? d.depositAmount : d.remainingAmount;
        let receiptImageUrl;
        try {
            receiptImageUrl = await this.storage.put(`receipts/deal-${id}-${stage.toLowerCase()}-${receiptHash.slice(0, 12)}.${ext}`, file.buffer, ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp');
        }
        catch (e) {
            (0, log_1.logEvent)('receipt', 'storage_failed', { dealId: id, stage, error: String(e?.message ?? e).slice(0, 160) }, 'error');
            throw new common_1.ServiceUnavailableException("Chekni saqlab bo'lmadi. Birozdan keyin qayta urinib ko'ring");
        }
        let row;
        try {
            row = await this.prisma.dealPayment.create({ data: { dealId: id, payerId: user.id, amount, paymentStage: stage, receiptHash, receiptImageUrl } });
        }
        catch (e) {
            if (e?.code === 'P2002')
                throw new common_1.ConflictException('Bu chek avval yuborilgan');
            throw e;
        }
        try {
            const messageId = await this.api.sendPhoto(this.env.ADMIN_PAYMENTS_CHAT_ID, { data: file.buffer, filename: `deal-${id.slice(0, 8)}-${stage}.${ext}`, mime: ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp' }, this.caption(d, row.paymentStage, row.amount), [[{ text: '✅ Tasdiqlash (Pul tushdi)', callback: `dp:y:${row.id}` }, { text: '❌ Rad etish', callback: `dp:n:${row.id}` }]]);
            await this.prisma.dealPayment.update({ where: { id: row.id }, data: { receiptImage: `tg:${this.env.ADMIN_PAYMENTS_CHAT_ID}:${messageId}` } });
        }
        catch (e) {
            await this.prisma.dealPayment.delete({ where: { id: row.id } }).catch(() => undefined);
            (0, log_1.logEvent)('receipt', 'telegram_send_failed', { dealId: id, stage, error: String(e?.message ?? e).slice(0, 160) }, 'error');
            throw new common_1.ServiceUnavailableException("Chekni yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring");
        }
        await this.prisma.dealHistory.create({ data: { dealId: id, fromStatus: d.dealStage, toStatus: d.dealStage, changedBy: `MARKET:${user.id}`, note: `${stage === client_1.PaymentStage.DEPOSIT ? "Bo'nak" : 'Qoldiq'} cheki yuborildi (${som(amount)})` } });
        return { status: client_1.DealPaymentStatus.PENDING, paymentId: row.id, kycWarning: !kycOk, message: 'Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi.' };
    }
    caption(d, stage, amount) {
        return [
            `🧾 <b>${stage === client_1.PaymentStage.DEPOSIT ? "Bo'nak" : 'Qoldiq'} cheki</b> · bitim ${d.id.slice(0, 8)}`,
            `💰 Summa: <b>${som(amount)}</b>`,
            `📦 ${(0, telegram_api_1.escapeHtml)(d.product.name)} · ${Number(d.quantityKg).toLocaleString('ru-RU')} kg`,
            `🛒 Xaridor: ${(0, telegram_api_1.escapeHtml)(d.market.user.fullName)} (${(0, telegram_api_1.escapeHtml)(d.market.companyName)}), ${(0, telegram_api_1.escapeHtml)(d.market.user.phone)}`,
        ].join('\n');
    }
    async decideFromTelegram(chatId, fromId, approve, paymentId) {
        if (String(chatId) !== this.env.ADMIN_PAYMENTS_CHAT_ID)
            throw new common_1.ConflictException("Bu amal uchun ruxsat yo'q");
        const allow = this.env.ADMIN_PAYMENTS_USER_IDS;
        if (allow.length && !(fromId !== undefined && allow.includes(String(fromId))))
            throw new common_1.ConflictException('Bu tugmani faqat ruxsat etilgan administrator bosa oladi');
        const r = await this.decide(`TG:${fromId ?? '?'}`, paymentId, approve);
        if ('alreadyProcessed' in r)
            return "ℹ️ Allaqachon ko'rib chiqilgan";
        return approve ? '✅ Tasdiqlandi' : '❌ Rad etildi';
    }
    async decide(verifiedBy, paymentId, approve, reason) {
        const p = await this.prisma.dealPayment.findUnique({ where: { id: paymentId }, select: { id: true, dealId: true, paymentStage: true, status: true, receiptImage: true } });
        if (!p)
            throw new common_1.NotFoundException("To'lov topilmadi");
        if (approve && p.paymentStage === client_1.PaymentStage.FINAL) {
            const d = await this.load(p.dealId);
            if (d.disputeStatus === client_1.DisputeStatus.OPEN)
                throw new common_1.ConflictException("Ochiq nizo hal bo'lguncha qoldiq to'lovni tasdiqlab bo'lmaydi");
        }
        const done = await this.prisma.$transaction(async (tx) => {
            const claimed = await tx.dealPayment.updateMany({
                where: { id: paymentId, status: client_1.DealPaymentStatus.PENDING },
                data: { status: approve ? client_1.DealPaymentStatus.APPROVED : client_1.DealPaymentStatus.REJECTED, verifiedBy, verifiedAt: new Date(), rejectReason: approve ? null : (reason?.trim().slice(0, 300) || 'Chek tasdiqlanmadi') },
            });
            if (claimed.count === 0)
                return false;
            if (approve) {
                if (p.paymentStage === client_1.PaymentStage.DEPOSIT)
                    await this.transition(tx, p.dealId, client_1.DealStage.DEPOSIT_PENDING, client_1.DealStage.DEPOSIT_PAID, verifiedBy, "Bo'nak tasdiqlandi");
                else
                    await this.transition(tx, p.dealId, client_1.DealStage.FINAL_PENDING, client_1.DealStage.COMPLETED, verifiedBy, 'Qoldiq tasdiqlandi: bitim yakunlandi');
            }
            else {
                await tx.dealHistory.create({ data: { dealId: p.dealId, fromStatus: null, toStatus: 'PAYMENT_REJECTED', changedBy: verifiedBy, note: `${p.paymentStage} cheki rad etildi` } });
            }
            return true;
        });
        if (!done) {
            const cur = await this.prisma.dealPayment.findUnique({ where: { id: paymentId }, select: { status: true } });
            return { status: cur?.status ?? p.status, alreadyProcessed: true };
        }
        (0, log_1.logEvent)('payment', approve ? 'deal_payment_approved' : 'deal_payment_rejected', { paymentId, dealId: p.dealId, stage: p.paymentStage, by: verifiedBy }, 'info');
        const m = /^tg:(-?\d+):(\d+)$/.exec(p.receiptImage ?? '');
        if (m && this.api?.editCaption) {
            const d = await this.load(p.dealId);
            const amount = p.paymentStage === client_1.PaymentStage.DEPOSIT ? d.depositAmount : d.remainingAmount;
            await this.api.editCaption(m[1], Number(m[2]), `${this.caption(d, p.paymentStage, amount)}\n\n${approve ? '✅ <b>Tasdiqlandi</b>' : '❌ <b>Rad etildi</b>'} (${(0, telegram_api_1.escapeHtml)(verifiedBy)})`).catch((e) => this.logger.warn(`editCaption: ${e.message}`));
        }
        if (approve)
            await this.refreshTrust(p.dealId).catch(() => undefined);
        if (approve)
            this.notify.dealEvent(p.dealId, p.paymentStage === client_1.PaymentStage.DEPOSIT ? 'DEPOSIT_APPROVED' : 'FINAL_APPROVED');
        else
            this.notify.dealEvent(p.dealId, 'PAYMENT_REJECTED', { paymentId, note: reason?.trim().slice(0, 200) || undefined });
        return { status: approve ? client_1.DealPaymentStatus.APPROVED : client_1.DealPaymentStatus.REJECTED };
    }
    async receiptFile(paymentId, kind = 'deal') {
        const url = kind === 'deal'
            ? (await this.prisma.dealPayment.findUnique({ where: { id: paymentId }, select: { receiptImageUrl: true } }))?.receiptImageUrl
            : (await this.prisma.payment.findUnique({ where: { id: paymentId }, select: { receiptImageUrl: true } }))?.receiptImageUrl;
        const f = url ? await this.storage.get(url) : null;
        if (!f)
            throw new common_1.NotFoundException('Chek nusxasi topilmadi');
        return f;
    }
    async pendingPayments() {
        return this.prisma.dealPayment.findMany({ where: { status: client_1.DealPaymentStatus.PENDING }, orderBy: { createdAt: 'asc' }, take: 200, select: { id: true, dealId: true, paymentStage: true, amount: true, createdAt: true } });
    }
    async loading(user, id, files, weightKg) {
        const d = await this.load(id);
        const isOwnFarmer = user.role === 'FARMER' && !!user.farmer && d.product.farmerId === user.farmer.id;
        const isOwnDriver = user.role === 'DRIVER' && d.shipment?.driver?.userId === user.id;
        if (user.role !== 'ADMIN' && !isOwnFarmer && !isOwnDriver)
            throw new common_1.ForbiddenException("Yuklash dalilini faqat shu bitimning fermeri, biriktirilgan haydovchisi yoki operator yuboradi");
        if (d.status !== 'APPROVED')
            throw new common_1.ConflictException('Yuklash dalili faqat tasdiqlangan bronda yuboriladi');
        if (d.stagedPayment && d.dealStage !== client_1.DealStage.DEPOSIT_PAID)
            throw new common_1.ConflictException("Bo'nak tasdiqlanmaguncha yuklab bo'lmaydi");
        if (d.loadedAt)
            throw new common_1.ConflictException('Yuklash dalili allaqachon yuborilgan');
        const picked = deal_rules_1.LOADING_PHOTO_FIELDS.map((f) => files[f]?.[0]);
        if (picked.some((f) => !f?.buffer?.length) || picked.length < deal_rules_1.REQUIRED_LOADING_PHOTOS)
            throw new common_1.BadRequestException('3 ta rasm majburiy: umumiy ko\'rinish (overview), yaqin plan (closeup) va tarozi (scale)');
        if (!(weightKg > 0))
            throw new common_1.BadRequestException("Tarozida o'lchangan og'irlikni (kg) kiriting");
        const urls = await this.saveImages(picked, `load-${id.slice(0, 8)}`);
        await this.prisma.$transaction(async (tx) => {
            const set = await tx.booking.updateMany({ where: { id, loadedAt: null }, data: { loadingPhotos: urls, loadingWeightKg: new client_1.Prisma.Decimal(weightKg), loadedAt: new Date() } });
            if (set.count === 0)
                throw new common_1.ConflictException('Yuklash dalili allaqachon yuborilgan');
            const by = `${user.role}:${user.id}`, note = `Yuklandi: ${weightKg} kg, 3 ta rasm (yukladi: ${user.role === 'ADMIN' ? 'operator/admin' : user.role === 'DRIVER' ? 'haydovchi' : 'fermer'})`;
            if (d.stagedPayment)
                await this.transition(tx, id, client_1.DealStage.DEPOSIT_PAID, client_1.DealStage.LOADED, by, note);
            else
                await tx.dealHistory.create({ data: { dealId: id, fromStatus: null, toStatus: 'LOADED', changedBy: by, note } });
            await tx.dealHistory.updateMany({ where: { dealId: id, toStatus: 'LOADED', actorId: null }, data: { actorId: user.id, actorRole: user.role } });
        });
        this.notify.dealEvent(id, 'LOADING_UPLOADED');
        return this.view(user, id);
    }
    async delivered(d) {
        const at = d.shipment?.deliveredAt;
        if (!at || (d.shipment?.status !== client_1.ShipmentStatus.DELIVERED && d.shipment?.status !== client_1.ShipmentStatus.PARTIALLY_COMPLETED))
            throw new common_1.ConflictException('Yuk hali yetkazilmagan');
        if (!d.disputeDeadline)
            await this.prisma.booking.updateMany({ where: { id: d.id, disputeDeadline: null }, data: { deliveredAt: at, disputeDeadline: (0, deal_rules_1.disputeDeadlineOf)(at) } });
        return at;
    }
    async acceptReceipt(user, id) {
        const d = await this.load(id);
        this.asMarket(user, d);
        await this.delivered(d);
        if (d.disputeStatus === client_1.DisputeStatus.OPEN)
            throw new common_1.ConflictException("Ochiq nizo bor: hal bo'lguncha qabulni tasdiqlab bo'lmaydi");
        await this.prisma.$transaction(async (tx) => {
            const set = await tx.booking.updateMany({ where: { id, receiptAcceptedAt: null }, data: { receiptAcceptedAt: new Date() } });
            if (set.count === 0)
                throw new common_1.ConflictException('Qabul allaqachon tasdiqlangan');
            await tx.dealHistory.create({ data: { dealId: id, fromStatus: d.disputeStatus, toStatus: d.disputeStatus, changedBy: `MARKET:${user.id}`, note: "Xaridor yukni qabul qildi: e'tiroz oynasi yopildi" } });
            if (d.stagedPayment && d.dealStage === client_1.DealStage.LOADED) {
                await this.transition(tx, id, client_1.DealStage.LOADED, client_1.DealStage.DELIVERED, `MARKET:${user.id}`, 'Yuk yetkazildi va qabul qilindi');
                await this.transition(tx, id, client_1.DealStage.DELIVERED, client_1.DealStage.FINAL_PENDING, `MARKET:${user.id}`, "Qoldiq to'lov kutilmoqda");
            }
        });
        return this.view(user, id);
    }
    async openDispute(user, id, spoilagePercent, note, photos) {
        const d = await this.load(id);
        this.asMarket(user, d);
        if (d.disputeStatus !== client_1.DisputeStatus.NONE)
            throw new common_1.ConflictException("Bu bitim bo'yicha nizo allaqachon ochilgan");
        const at = await this.delivered(d);
        const deadline = d.disputeDeadline ?? (0, deal_rules_1.disputeDeadlineOf)(at);
        const v = (0, deal_rules_1.disputeVerdict)({ now: new Date(), deadline, receiptAcceptedAt: d.receiptAcceptedAt, spoilagePercent, allowedPercent: d.allowedSpoilagePercent.toNumber() });
        if (!v.ok) {
            const msg = {
                NOT_DELIVERED: 'Yuk hali yetkazilmagan',
                CLOSED_ACCEPTED: "Yuk qabul qilingan: e'tiroz oynasi yopilgan",
                CLOSED_DEADLINE: "E'tiroz muddati (yetkazilgandan 2 soat) tugagan: nizo ochib bo'lmaydi",
                WITHIN_ALLOWED: `Nobud ${spoilagePercent}% ruxsat etilgan ${d.allowedSpoilagePercent}% dan oshmagan: nizo ochilmaydi`,
            }[v.reason];
            (0, log_1.logEvent)('deal', 'dispute_rejected', { dealId: id, reason: v.reason });
            throw new common_1.ConflictException(msg);
        }
        if (photos.length < 1 || photos.length > 5)
            throw new common_1.BadRequestException("Dalil sifatida 1-5 ta rasm yuklang");
        const urls = await this.saveImages(photos, `dlv-${id.slice(0, 8)}`);
        await this.prisma.$transaction(async (tx) => {
            const set = await tx.booking.updateMany({
                where: { id, disputeStatus: client_1.DisputeStatus.NONE, receiptAcceptedAt: null },
                data: { disputeStatus: client_1.DisputeStatus.OPEN, disputeSpoilagePercent: new client_1.Prisma.Decimal(spoilagePercent), disputeNote: note?.trim().slice(0, 500) || null, deliveryPhotos: urls, deliveredAt: at, disputeDeadline: deadline },
            });
            if (set.count === 0)
                throw new common_1.ConflictException("Nizo ochib bo'lmaydi: holat o'zgargan");
            await tx.dealHistory.create({ data: { dealId: id, fromStatus: client_1.DisputeStatus.NONE, toStatus: client_1.DisputeStatus.OPEN, changedBy: `MARKET:${user.id}`, actorId: user.id, actorRole: 'MARKET', note: `Nobud ${spoilagePercent}% (ruxsat ${d.allowedSpoilagePercent}%)` } });
        });
        this.notify.dealEvent(id, 'DISPUTE_OPENED');
        return this.view(user, id);
    }
    async resolveDispute(adminId, id, kind, note, refundAmount) {
        const reason = (note ?? '').trim();
        if (reason.length < 3)
            throw new common_1.BadRequestException('Qaror sababini (izoh) yozing');
        const d = await this.load(id);
        let refund = null;
        if (kind === 'PARTIAL') {
            const total = this.total(d);
            if (!(Number(refundAmount) > 0))
                throw new common_1.BadRequestException('Qisman hal qilishda qaytariladigan summani kiriting');
            if (new client_1.Prisma.Decimal(refundAmount).toDecimalPlaces(2).gt(total))
                throw new common_1.BadRequestException(`Qaytariladigan summa bitim summasidan (${som(total)}) oshmasligi kerak`);
            refund = new client_1.Prisma.Decimal(refundAmount).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
            if (refund.lte(0))
                throw new common_1.BadRequestException('Qisman hal qilishda qaytariladigan summani kiriting');
        }
        const to = kind === 'FULL' ? client_1.DisputeStatus.RESOLVED_FULL : client_1.DisputeStatus.RESOLVED_PARTIAL;
        let manual = new client_1.Prisma.Decimal(0);
        const ok = await this.prisma.$transaction(async (tx) => {
            const set = await tx.booking.updateMany({ where: { id, disputeStatus: client_1.DisputeStatus.OPEN }, data: { disputeStatus: to, disputeRefundAmount: refund, disputeResolutionNote: reason.slice(0, 500), disputeResolvedAt: new Date() } });
            if (set.count === 0)
                return false;
            if (refund) {
                const finalPaid = d.stagedPayment ? (await tx.dealPayment.count({ where: { dealId: id, paymentStage: client_1.PaymentStage.FINAL, status: client_1.DealPaymentStatus.APPROVED } })) > 0 : true;
                const left = d.stagedPayment && !finalPaid && d.remainingAmount ? d.remainingAmount : new client_1.Prisma.Decimal(0);
                if (d.stagedPayment && !finalPaid && d.remainingAmount)
                    await tx.booking.update({ where: { id }, data: { remainingAmount: refund.gte(left) ? new client_1.Prisma.Decimal(0) : left.sub(refund) } });
                const overflow = refund.sub(left);
                if (overflow.gt(0)) {
                    manual = overflow;
                    await tx.booking.update({ where: { id }, data: { manualRefundAmount: overflow, manualRefundStatus: client_1.ManualRefundStatus.PENDING,
                            manualRefundReason: `Nizo (qisman hal): xaridorga ${som(refund)} qaytarilishi kerak, qoldiq to'lov ${som(left)} — ortig'ini (${som(overflow)}) qo'lda qaytaring` } });
                }
            }
            await tx.dealHistory.create({ data: { dealId: id, fromStatus: client_1.DisputeStatus.OPEN, toStatus: to, changedBy: `ADMIN:${adminId}`, actorId: adminId, actorRole: 'ADMIN', note: `${kind === 'FULL' ? "Fermer foydasiga" : `Qisman: ${som(refund)} qaytariladi`}. Sabab: ${reason.slice(0, 300)}` } });
            return true;
        });
        if (!ok)
            throw new common_1.ConflictException('Ochiq nizo topilmadi yoki allaqachon hal qilingan');
        (0, log_1.logEvent)('deal', 'dispute_resolved', { dealId: id, kind, refund: refund?.toNumber() ?? 0, by: adminId }, 'info');
        this.notify.dealEvent(id, kind === 'FULL' ? 'DISPUTE_RESOLVED_FULL' : 'DISPUTE_RESOLVED_PARTIAL', { note: reason, refund: refund?.toNumber() });
        return { disputeStatus: to, refundAmount: refund?.toNumber() ?? 0, manualRefundAmount: manual.toNumber(), manualRefundStatus: manual.gt(0) ? 'PENDING' : 'NONE' };
    }
    async manualRefunds(status = 'PENDING') {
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
    async completeManualRefund(adminId, id, note) {
        const text = (note ?? '').trim();
        if (text.length < 3)
            throw new common_1.BadRequestException("Izoh majburiy: kim, qachon, qayerga qaytardi yoki chek havolasi");
        const b = await this.prisma.booking.findUnique({ where: { id }, select: { manualRefundAmount: true } });
        if (!b)
            throw new common_1.NotFoundException('Bitim topilmadi');
        const done = await this.prisma.$transaction(async (tx) => {
            const r = await tx.booking.updateMany({ where: { id, manualRefundStatus: client_1.ManualRefundStatus.PENDING },
                data: { manualRefundStatus: client_1.ManualRefundStatus.COMPLETED, manualRefundNote: text.slice(0, 500), manualRefundCompletedBy: adminId, manualRefundCompletedAt: new Date() } });
            if (r.count === 0)
                return false;
            await tx.dealHistory.create({ data: { dealId: id, fromStatus: 'MANUAL_REFUND_PENDING', toStatus: 'MANUAL_REFUND_COMPLETED', changedBy: `ADMIN:${adminId}`, actorId: adminId, actorRole: 'ADMIN', note: `Qo'lda qaytarildi: ${som(b.manualRefundAmount)} · ${text.slice(0, 300)}` } });
            return true;
        });
        if (!done)
            throw new common_1.ConflictException("Qo'lda qaytarish kutilmayapti yoki allaqachon yopilgan");
        (0, log_1.logEvent)('deal', 'manual_refund_completed', { dealId: id, amount: b.manualRefundAmount.toNumber(), by: adminId }, 'info');
        this.notify.dealEvent(id, 'MANUAL_REFUND_DONE', { refund: b.manualRefundAmount.toNumber() });
        return { manualRefundStatus: 'COMPLETED', amount: b.manualRefundAmount.toNumber() };
    }
    async openDisputes() {
        const rows = await this.prisma.booking.findMany({
            where: { disputeStatus: client_1.DisputeStatus.OPEN }, orderBy: { disputeDeadline: 'asc' }, take: 100,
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
    async awaitingLoading() {
        const rows = await this.prisma.booking.findMany({
            where: { stagedPayment: true, dealStage: client_1.DealStage.DEPOSIT_PAID, loadedAt: null, status: 'APPROVED' }, orderBy: { updatedAt: 'asc' }, take: 100,
            select: { id: true, quantityKg: true, product: { select: { name: true, farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true } } } } } } },
        });
        return rows.map((r) => ({ id: r.id, productName: r.product.name, quantityKg: r.quantityKg, farmer: { name: r.product.farmer.user.fullName, farm: r.product.farmer.farmName, phone: r.product.farmer.user.phone } }));
    }
};
exports.DealService = DealService;
exports.DealService = DealService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __param(2, (0, common_1.Inject)(telegram_api_1.TELEGRAM_API)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object, storage_service_1.StorageService,
        notification_service_1.NotificationService,
        trust_service_1.TrustService])
], DealService);
//# sourceMappingURL=deal.service.js.map