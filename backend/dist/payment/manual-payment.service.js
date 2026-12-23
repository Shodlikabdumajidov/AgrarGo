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
exports.ManualPaymentService = exports.MANUAL_CALLBACK = exports.MANUAL_PROVIDER = exports.MAX_PROOF_BYTES = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const profile_service_1 = require("../profile/profile.service");
const notification_service_1 = require("../telegram/notification.service");
const telegram_api_1 = require("../telegram/telegram-api");
const pre_harvest_1 = require("../pre-harvest/pre-harvest");
const crypto_1 = require("crypto");
const storage_service_1 = require("../storage/storage.service");
const log_1 = require("../common/log");
const kyc_gate_1 = require("../kyc/kyc-gate");
exports.MAX_PROOF_BYTES = 5 * 1024 * 1024;
exports.MANUAL_PROVIDER = 'manual';
exports.MANUAL_CALLBACK = /^mp:([yn]):([0-9a-f-]{36})$/;
const som = (n) => `${Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} so'm`;
const label = (orderNo) => `#ARG-${orderNo}`;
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
};
let ManualPaymentService = class ManualPaymentService {
    constructor(prisma, env, api, notify, storage) {
        this.prisma = prisma;
        this.env = env;
        this.api = api;
        this.notify = notify;
        this.storage = storage;
        this.logger = new common_1.Logger('ManualPayment');
    }
    get manual() { return this.env.PAYMENT_MODE === 'manual'; }
    ensureManual() { if (!this.manual)
        throw new common_1.ConflictException("Chek orqali to'lov yoqilmagan"); }
    payable(r) {
        const total = r.amount.add(r.deliveryFee).add(r.serviceFee).add(r.hubFee);
        return r.advancePercent ? (0, pre_harvest_1.splitAdvance)(total, r.advancePercent).advance : total;
    }
    async mine(user, bookingId) {
        if (user.role !== client_1.Role.MARKET || !user.market)
            throw new common_1.NotFoundException("To'lov topilmadi");
        const row = await this.prisma.payment.findUnique({ where: { bookingId }, select: SELECT });
        if (!row || row.booking?.marketId !== user.market.id)
            throw new common_1.NotFoundException("To'lov topilmadi");
        return row;
    }
    async info(user, bookingId) {
        this.ensureManual();
        const r = await this.mine(user, bookingId);
        return {
            paymentId: r.id, orderNo: r.orderNo, orderLabel: label(r.orderNo), amount: this.payable(r).toNumber(), currency: r.currency, status: r.status,
            cardNumber: this.env.PAYMENT_CARD_NUMBER, cardHolder: this.env.PAYMENT_CARD_HOLDER,
            productName: r.booking?.product.name ?? null, rejectReason: r.status === client_1.PaymentStatus.PAYMENT_REJECTED ? r.rejectReason : null,
            canSubmit: r.status === client_1.PaymentStatus.PENDING || r.status === client_1.PaymentStatus.PAYMENT_REJECTED,
        };
    }
    async submitProof(user, bookingId, file) {
        this.ensureManual();
        if (!file?.buffer?.length)
            throw new common_1.BadRequestException("Chek rasmini yuklang (JPG, PNG yoki WEBP)");
        if (file.size > exports.MAX_PROOF_BYTES)
            throw new common_1.BadRequestException('Chek rasmi 5 MB dan oshmasligi kerak');
        const ext = (0, profile_service_1.detectImageExt)(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException('Chek rasmi JPG, PNG yoki WEBP bo\'lishi kerak');
        if (!this.api?.sendPhoto)
            throw new common_1.ServiceUnavailableException("Chekni qabul qilish hozircha mavjud emas. Birozdan keyin urinib ko'ring");
        const r = await this.mine(user, bookingId);
        await (0, kyc_gate_1.assertKycForPayment)(this.prisma, this.env, user.id);
        if ((await this.prisma.booking.findUnique({ where: { id: bookingId }, select: { stagedPayment: true } }))?.stagedPayment)
            throw new common_1.ConflictException("Bu bitimda bosqichli to'lov: bo'nak chekini Bitim bo'limidan yuboring");
        const receiptHash = (0, crypto_1.createHash)('sha256').update(file.buffer).digest('hex');
        const dup = await this.prisma.payment.findFirst({ where: { receiptHash }, select: { id: true } });
        if (dup) {
            (0, log_1.logEvent)('receipt', 'duplicate', { paymentId: r.id, sameAs: dup.id, scope: 'escrow' });
            throw new common_1.ConflictException('Bu chek avval yuborilgan');
        }
        if (r.status !== client_1.PaymentStatus.PENDING && r.status !== client_1.PaymentStatus.PAYMENT_REJECTED) {
            throw new common_1.ConflictException(r.status === client_1.PaymentStatus.PAYMENT_REVIEW ? "Chekingiz allaqachon yuborilgan va tekshirilmoqda" : "Bu buyurtma uchun to'lov allaqachon qabul qilingan yoki yopilgan");
        }
        let receiptImageUrl;
        try {
            receiptImageUrl = await this.storage.put(`receipts/escrow-${r.id}-${receiptHash.slice(0, 12)}.${ext}`, file.buffer, ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp');
        }
        catch (e) {
            (0, log_1.logEvent)('receipt', 'storage_failed', { paymentId: r.id, error: String(e?.message ?? e).slice(0, 160) }, 'error');
            throw new common_1.ServiceUnavailableException("Chekni saqlab bo'lmadi. Birozdan keyin qayta urinib ko'ring");
        }
        const prev = r.status;
        const claimed = await this.prisma.payment.updateMany({ where: { id: r.id, status: prev }, data: { status: client_1.PaymentStatus.PAYMENT_REVIEW, proofSubmittedAt: new Date(), rejectReason: null, provider: exports.MANUAL_PROVIDER, receiptHash, receiptImageUrl } }).catch((e) => {
            if (e?.code === 'P2002')
                throw new common_1.ConflictException('Bu chek avval yuborilgan');
            throw e;
        });
        if (claimed.count === 0)
            throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
        const mime = ext === 'jpg' ? 'image/jpeg' : ext === 'png' ? 'image/png' : 'image/webp';
        try {
            const messageId = await this.api.sendPhoto(this.env.ADMIN_PAYMENTS_CHAT_ID, { data: file.buffer, filename: `cheque-${label(r.orderNo).slice(1)}.${ext}`, mime }, this.caption(r, user), [[{ text: '✅ Tasdiqlash (Pul tushdi)', callback: `mp:y:${r.id}` }, { text: '❌ Rad etish', callback: `mp:n:${r.id}` }]]);
            await this.prisma.payment.update({
                where: { id: r.id },
                data: { reviewChatId: this.env.ADMIN_PAYMENTS_CHAT_ID, reviewMessageId: messageId, events: { create: { status: client_1.PaymentStatus.PAYMENT_REVIEW, actor: 'MARKET', note: `Chek yuborildi (${label(r.orderNo)}), administrator tekshirmoqda` } } },
            });
        }
        catch (e) {
            await this.prisma.payment.updateMany({ where: { id: r.id, status: client_1.PaymentStatus.PAYMENT_REVIEW }, data: { status: prev, proofSubmittedAt: null, receiptHash: null, receiptImageUrl: null } });
            (0, log_1.logEvent)('receipt', 'telegram_send_failed', { paymentId: r.id, error: String(e?.message ?? e).slice(0, 160) }, 'error');
            this.logger.warn(`chek yuborilmadi ${label(r.orderNo)}: ${String(e?.message ?? e).slice(0, 160)}`);
            throw new common_1.ServiceUnavailableException("Chekni yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring");
        }
        return { status: client_1.PaymentStatus.PAYMENT_REVIEW, orderLabel: label(r.orderNo), message: "Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi." };
    }
    caption(r, user) {
        const b = r.booking;
        const farmerNet = r.advancePercent ? null : r.amount;
        const lines = [
            `🧾 <b>To'lov cheki ${label(r.orderNo)}</b>`,
            `💰 Summa: <b>${som(this.payable(r))}</b>`,
            `📦 ${(0, telegram_api_1.escapeHtml)(b.product.name)} · ${Number(b.quantityKg).toLocaleString('ru-RU')} kg`,
            `🛒 Xaridor: ${(0, telegram_api_1.escapeHtml)(b.market.user.fullName)} (${(0, telegram_api_1.escapeHtml)(b.market.companyName)}), ${(0, telegram_api_1.escapeHtml)(b.market.user.phone)}`,
            `🌾 Dehqon: ${(0, telegram_api_1.escapeHtml)(b.product.farmer.user.fullName)} (${(0, telegram_api_1.escapeHtml)(b.product.farmer.farmName)})`,
            `🚚 Haydovchi ulushi: ${som(r.deliveryFee)}`,
            `🏷 AgrarGo komissiyasi: ${som(r.serviceFee.add(r.feeAmount))}`,
            ...(farmerNet ? [`➡️ Dehqonga: ${som(farmerNet)}`] : []),
        ];
        void user;
        return lines.join('\n');
    }
    async decideFromTelegram(chatId, fromId, approve, paymentId) {
        if (!this.manual || String(chatId) !== this.env.ADMIN_PAYMENTS_CHAT_ID)
            throw new common_1.ConflictException("Bu amal uchun ruxsat yo'q");
        const allow = this.env.ADMIN_PAYMENTS_USER_IDS;
        if (allow.length && !(fromId !== undefined && allow.includes(String(fromId))))
            throw new common_1.ConflictException("Bu tugmani faqat ruxsat etilgan administrator bosa oladi");
        const actor = `TG:${fromId ?? '?'}`;
        const target = approve ? client_1.PaymentStatus.HELD : client_1.PaymentStatus.PAYMENT_REJECTED;
        const claimed = await this.prisma.payment.updateMany({
            where: { id: paymentId, status: client_1.PaymentStatus.PAYMENT_REVIEW, provider: exports.MANUAL_PROVIDER },
            data: { status: target, reviewedAt: new Date(), reviewedBy: actor, ...(approve ? { heldAt: new Date(), providerRef: `MANUAL-${paymentId.slice(0, 8)}`, rejectReason: null } : { rejectReason: "Chek tasdiqlanmadi" }) },
        });
        if (claimed.count === 0)
            throw new common_1.ConflictException("Bu to'lov allaqachon ko'rib chiqilgan");
        const row = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, select: SELECT });
        await this.prisma.paymentEvent.create({ data: { paymentId, status: target, actor, note: approve ? "Administrator chekni tasdiqladi: pul tushdi, kafolatda" : "Administrator chekni rad etdi" } });
        if (approve)
            this.notify.manualPaymentApproved(paymentId);
        else
            this.notify.manualPaymentRejected(paymentId);
        if (row.reviewChatId && row.reviewMessageId && this.api?.editCaption) {
            const note = approve ? `✅ <b>Tasdiqlandi</b> (${actor})` : `❌ <b>Rad etildi</b> (${actor})`;
            await this.api.editCaption(row.reviewChatId, row.reviewMessageId, `${this.caption(row, { id: '', role: client_1.Role.MARKET })}\n\n${note}`).catch((e) => this.logger.warn(`editCaption: ${e.message}`));
        }
        return approve ? "✅ Tasdiqlandi" : "❌ Rad etildi";
    }
    payoutView(r) {
        const farmerNet = r.agentFarmerNet ?? r.amount;
        const b = r.booking;
        return {
            paymentId: r.id, bookingId: r.bookingId, orderNo: r.orderNo, orderLabel: label(r.orderNo), status: r.status, productName: b.product.name,
            totalPaid: this.payable(r).toNumber(), currency: r.currency,
            farmerNet: farmerNet.toNumber(), farmer: { name: b.product.farmer.user.fullName, farm: b.product.farmer.farmName, phone: b.product.farmer.user.phone },
            driverShare: r.deliveryFee.toNumber(), platformCommission: r.serviceFee.add(r.feeAmount).toNumber(), agentCommission: r.agentCommissionAmount.toNumber(),
            market: { name: b.market.companyName, phone: b.market.user.phone },
            releasedAt: r.releasedAt, payoutStatus: r.payoutPaidAt ? 'PAID_OUT' : 'AWAITING_PAYOUT', payoutPaidAt: r.payoutPaidAt, payoutPaidBy: r.payoutPaidBy, payoutNote: r.payoutNote,
        };
    }
    async payouts(paid) {
        const rows = await this.prisma.payment.findMany({
            where: { provider: exports.MANUAL_PROVIDER, status: client_1.PaymentStatus.RELEASED, bookingId: { not: null }, payoutPaidAt: paid ? { not: null } : null },
            select: SELECT, orderBy: { releasedAt: paid ? 'desc' : 'asc' }, take: 200,
        });
        return rows.map((r) => this.payoutView(r));
    }
    async markPaidOut(adminUserId, paymentId, note) {
        const claimed = await this.prisma.payment.updateMany({
            where: { id: paymentId, provider: exports.MANUAL_PROVIDER, status: client_1.PaymentStatus.RELEASED, payoutPaidAt: null },
            data: { payoutPaidAt: new Date(), payoutPaidBy: adminUserId, payoutNote: note?.trim().slice(0, 300) || null },
        });
        if (claimed.count === 0) {
            const ex = await this.prisma.payment.findUnique({ where: { id: paymentId }, select: { status: true, provider: true, payoutPaidAt: true } });
            if (!ex || ex.provider !== exports.MANUAL_PROVIDER)
                throw new common_1.NotFoundException("Qo'lda to'lov topilmadi");
            throw new common_1.ConflictException(ex.payoutPaidAt ? "Bu to'lov allaqachon «To'landi» deb belgilangan" : "Taqsimot faqat yuk yetkazilib, pul chiqarilgandan keyin belgilanadi");
        }
        await this.prisma.paymentEvent.create({ data: { paymentId, status: client_1.PaymentStatus.RELEASED, actor: 'ADMIN', note: `Taqsimot to'landi (PAID_OUT)${note ? `: ${note.slice(0, 200)}` : ''}` } });
        const row = await this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId }, select: SELECT });
        return this.payoutView(row);
    }
};
exports.ManualPaymentService = ManualPaymentService;
exports.ManualPaymentService = ManualPaymentService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __param(2, (0, common_1.Inject)(telegram_api_1.TELEGRAM_API)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object, notification_service_1.NotificationService,
        storage_service_1.StorageService])
], ManualPaymentService);
//# sourceMappingURL=manual-payment.service.js.map