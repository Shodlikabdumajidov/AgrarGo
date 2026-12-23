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
exports.PartialService = exports.PARTIAL_DEADLINE_MS = exports.MAX_EVIDENCE_BYTES = exports.MAX_EVIDENCE_PHOTOS = exports.EVIDENCE_URL_PREFIX = exports.EVIDENCE_DIR = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const app_env_module_1 = require("../../config/app-env.module");
const leaderboard_service_1 = require("../../leaderboard/leaderboard.service");
const escrow_math_1 = require("../../payment/escrow-math");
const money_tx_1 = require("../../payment/money-tx");
const payment_service_1 = require("../../payment/payment.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const profile_service_1 = require("../../profile/profile.service");
const notification_service_1 = require("../../telegram/notification.service");
const ltl_1 = require("../ltl");
const agent_notify_service_1 = require("../../agent/agent-notify.service");
const shipment_service_1 = require("../shipment.service");
exports.EVIDENCE_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'evidence');
exports.EVIDENCE_URL_PREFIX = '/uploads/evidence/';
exports.MAX_EVIDENCE_PHOTOS = 5;
exports.MAX_EVIDENCE_BYTES = 8 * 1024 * 1024;
exports.PARTIAL_DEADLINE_MS = 24 * 3_600_000;
const MAX_PIN_ATTEMPTS = 5;
const SWEEP_MS = 5 * 60_000;
const dec = (v) => (v === null || v === undefined ? null : v.toString());
let PartialService = class PartialService {
    constructor(prisma, payments, notify, shipments, leaderboard, env, agentNotify) {
        this.prisma = prisma;
        this.payments = payments;
        this.notify = notify;
        this.shipments = shipments;
        this.leaderboard = leaderboard;
        this.env = env;
        this.agentNotify = agentNotify;
        this.logger = new common_1.Logger('PartialEscrow');
        this.timer = null;
    }
    onModuleInit() {
        if (this.env.NODE_ENV === 'test')
            return;
        this.timer = setInterval(() => { void this.sweepExpired().catch((e) => this.logger.warn(`sweep: ${e.message}`)); }, SWEEP_MS);
        this.timer.unref?.();
    }
    onModuleDestroy() { if (this.timer)
        clearInterval(this.timer); }
    async find(id) {
        return this.prisma.shipment.findFirst({
            where: { OR: [{ id }, { bookingId: id }] },
            include: { booking: { select: { id: true, payment: true } } },
        });
    }
    ownerOf(s, v) {
        if (v.role === client_1.Role.MARKET && v.market?.id === s.marketId)
            return 'MARKET';
        if (v.role === client_1.Role.FARMER && v.farmer?.id === s.farmerId)
            return 'FARMER';
        if (v.role === client_1.Role.DRIVER && v.driver?.id && v.driver.id === s.driverId)
            return 'DRIVER';
        if (v.role === client_1.Role.ADMIN || v.role === client_1.Role.DISPATCHER)
            return 'STAFF';
        return null;
    }
    terms(s) {
        const p = s.booking?.payment;
        return p ? { totalQuantity: dec(s.weightKg), totalProductAmount: dec(p.amount), deliveryFee: dec(p.deliveryFee), serviceFee: dec(p.serviceFee), paymentStatus: p.status, currency: p.currency, driverHoldRate: '0.15' } : null;
    }
    async view(viewer, id) {
        const s = await this.find(id);
        const who = s ? this.ownerOf(s, viewer) : null;
        if (!s || !who)
            throw new common_1.NotFoundException('Yuk topilmadi');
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
    async preview(viewer, id, acceptedQuantity, reason) {
        const s = await this.find(id);
        if (!s || this.ownerOf(s, viewer) !== 'MARKET')
            throw new common_1.NotFoundException('Yuk topilmadi');
        const t = this.terms(s);
        if (!t)
            throw new common_1.ConflictException("Bu yuk uchun escrow to'lov topilmadi");
        return { ...this.splitOrThrow(t, acceptedQuantity, reason, s.weightKg), terms: t };
    }
    splitOrThrow(t, accepted, reason, total) {
        try {
            const r = (0, escrow_math_1.partialSplit)({ totalProductAmount: t.totalProductAmount, totalQuantity: total, acceptedQuantity: accepted, deliveryFee: t.deliveryFee, reason });
            return { rejectedQuantity: r.rejectedQuantity.toString(), fermerPayout: r.fermerPayout.toString(), buyerRefund: r.buyerRefund.toString(), driverPayout: r.driverPayout.toString(), driverHold: r.driverHold.toString() };
        }
        catch (e) {
            throw new common_1.BadRequestException(e.message);
        }
    }
    async accept(viewer, id, dto, files = []) {
        const s = await this.find(id);
        if (!s || this.ownerOf(s, viewer) !== 'MARKET')
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (!s.bookingId || !s.deliveryPin)
            throw new common_1.ConflictException("Bu yuk uchun qisman qabul mavjud emas (PIN-kodli bron yuki emas)");
        if (s.status !== client_1.ShipmentStatus.IN_TRANSIT)
            throw new common_1.ConflictException("Qisman qabul faqat yo'ldagi (YO'LDA) yuk uchun mumkin");
        if (s.disputeStatus !== client_1.PartialDisputeStatus.NONE)
            throw new common_1.ConflictException("Bu yuk bo'yicha qisman qabul so'rovi allaqachon yuborilgan");
        if (s.disputedAt)
            throw new common_1.ConflictException("Bu yuk bo'yicha nizo ochilgan: moderator qaroriga qadar qisman qabul qilib bo'lmaydi");
        const stg = await this.prisma.booking.findUnique({ where: { id: s.bookingId }, select: { stagedPayment: true } });
        if (stg?.stagedPayment)
            throw new common_1.ConflictException("Bosqichli to'lovli bitimda qisman qabul «Nizo ochish» orqali amalga oshiriladi: yetkazilgach 2 soat ichida nobud foizi va foto-dalil bilan nizo oching, administrator qisman qaytarishni hal qiladi");
        const t = this.terms(s);
        if (!t || t.paymentStatus !== client_1.PaymentStatus.HELD)
            throw new common_1.ConflictException("Escrow'dagi (HELD) to'lov topilmadi");
        if (!(dto.acceptedQuantity < Number(s.weightKg)))
            throw new common_1.BadRequestException("Rad etilgan miqdor 0 dan katta bo'lishi kerak: to'liq qabul qilish uchun PIN-kod bilan topshiring");
        const split = this.splitOrThrow(t, dto.acceptedQuantity, dto.rejectionReason, s.weightKg);
        if (files.length < 1)
            throw new common_1.BadRequestException("Foto-dalil majburiy: kamida 1 ta rasm yuklang");
        if (files.length > exports.MAX_EVIDENCE_PHOTOS)
            throw new common_1.BadRequestException(`Ko'pi bilan ${exports.MAX_EVIDENCE_PHOTOS} ta rasm yuklash mumkin`);
        const exts = files.map((f) => (0, profile_service_1.detectImageExt)(f.buffer));
        if (exts.some((e) => !e))
            throw new common_1.BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
        if (s.deliveryPinAttempts >= MAX_PIN_ATTEMPTS)
            throw new common_1.ConflictException("PIN-kod ko'p marta noto'g'ri kiritildi va bloklandi. Dispetcherga murojaat qiling");
        if (dto.pin !== s.deliveryPin) {
            await this.prisma.shipment.update({ where: { id: s.id }, data: { deliveryPinAttempts: { increment: 1 } } });
            throw new common_1.BadRequestException("PIN-kod noto'g'ri. Bu sizning qabul PIN-kodingiz bo'lishi kerak");
        }
        await fs_1.promises.mkdir(exports.EVIDENCE_DIR, { recursive: true });
        const urls = [];
        for (let i = 0; i < files.length; i++) {
            const name = `${(0, crypto_1.randomBytes)(12).toString('hex')}.${exts[i]}`;
            await fs_1.promises.writeFile((0, path_1.join)(exports.EVIDENCE_DIR, name), files[i].buffer);
            urls.push(`${exports.EVIDENCE_URL_PREFIX}${name}`);
        }
        const now = new Date();
        const moved = await this.prisma.shipment.updateMany({
            where: { id: s.id, status: client_1.ShipmentStatus.IN_TRANSIT, disputeStatus: client_1.PartialDisputeStatus.NONE, disputedAt: null },
            data: {
                disputeStatus: client_1.PartialDisputeStatus.PARTIAL_PROPOSED, acceptedQuantity: new client_1.Prisma.Decimal(dto.acceptedQuantity), rejectedQuantity: new client_1.Prisma.Decimal(split.rejectedQuantity),
                rejectionReason: dto.rejectionReason, rejectionComment: dto.comment || null, evidencePhotos: urls, partialProposedAt: now, partialDeadlineAt: new Date(now.getTime() + exports.PARTIAL_DEADLINE_MS),
                fermerPayout: new client_1.Prisma.Decimal(split.fermerPayout), buyerRefund: new client_1.Prisma.Decimal(split.buyerRefund), driverPayout: new client_1.Prisma.Decimal(split.driverPayout),
                driverHoldAmount: new client_1.Prisma.Decimal(split.driverHold).gt(0) ? new client_1.Prisma.Decimal(split.driverHold) : null, driverHoldStatus: null, deliveryPinAttempts: 0,
            },
        });
        if (moved.count === 0) {
            await Promise.all(urls.map((u) => this.unlink(u)));
            throw new common_1.ConflictException("Yuk holati o'zgargan. Sahifani yangilang");
        }
        this.notify.partialEvent(s.id, 'PROPOSED');
        void this.agentNotify.partialProposed(s.id);
        return this.view(viewer, s.id);
    }
    unlink(url) { return fs_1.promises.unlink((0, path_1.join)(exports.EVIDENCE_DIR, url.slice(exports.EVIDENCE_URL_PREFIX.length).replace(/[\\/]/g, ''))).catch(() => undefined); }
    async confirm(viewer, id) {
        const s = await this.find(id);
        if (!s || this.ownerOf(s, viewer) !== 'FARMER')
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (s.disputeStatus !== client_1.PartialDisputeStatus.PARTIAL_PROPOSED)
            throw new common_1.ConflictException(s.disputeStatus === client_1.PartialDisputeStatus.DISPUTED ? "Bu bitim moderatorga yuborilgan" : "Tasdiqlash uchun qisman qabul so'rovi yo'q");
        await this.settle(s.id, { by: 'FARMER' });
        return this.view(viewer, s.id);
    }
    async dispute(viewer, id, note) {
        const s = await this.find(id);
        if (!s || this.ownerOf(s, viewer) !== 'FARMER')
            throw new common_1.NotFoundException('Yuk topilmadi');
        const moved = await this.prisma.shipment.updateMany({
            where: { id: s.id, disputeStatus: client_1.PartialDisputeStatus.PARTIAL_PROPOSED },
            data: { disputeStatus: client_1.PartialDisputeStatus.DISPUTED, partialDisputeNote: note?.trim() || null },
        });
        if (moved.count === 0)
            throw new common_1.ConflictException("E'tiroz bildirish uchun qisman qabul so'rovi yo'q yoki allaqachon ko'rib chiqilgan");
        this.notify.partialEvent(s.id, 'DISPUTED');
        return this.view(viewer, s.id);
    }
    async sweepExpired(now = new Date()) {
        const due = await this.prisma.shipment.findMany({ where: { disputeStatus: client_1.PartialDisputeStatus.PARTIAL_PROPOSED, partialDeadlineAt: { lte: now } }, select: { id: true } });
        const out = [];
        for (const d of due) {
            const c = await this.prisma.shipment.updateMany({ where: { id: d.id, disputeStatus: client_1.PartialDisputeStatus.PARTIAL_PROPOSED }, data: { disputeStatus: client_1.PartialDisputeStatus.DISPUTED, partialDisputeNote: 'Fermer 24 soat ichida javob bermadi' } });
            if (c.count === 1) {
                out.push(d.id);
                this.notify.partialEvent(d.id, 'EXPIRED');
            }
        }
        return out;
    }
    async queue() {
        const rows = await this.prisma.shipment.findMany({
            where: { OR: [{ disputeStatus: client_1.PartialDisputeStatus.DISPUTED }, { driverHoldStatus: client_1.HoldStatus.HELD }] },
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
            needs: s.disputeStatus === client_1.PartialDisputeStatus.DISPUTED ? 'RESOLVE' : 'HOLD',
        }));
    }
    async resolve(admin, id, dto) {
        const s = await this.find(id);
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (s.disputeStatus === client_1.PartialDisputeStatus.DISPUTED) {
            if (dto.farmerPercent === undefined)
                throw new common_1.BadRequestException("Yakuniy foizni kiriting (farmerPercent: 0–100)");
            await this.settle(s.id, { by: 'ADMIN', percent: dto.farmerPercent, driverFault: dto.driverFault === true, note: dto.note, adminUserId: admin.id });
        }
        else if (s.disputeStatus === client_1.PartialDisputeStatus.RESOLVED && s.driverHoldStatus === client_1.HoldStatus.HELD && s.driverHoldAmount) {
            if (dto.driverFault === undefined)
                throw new common_1.BadRequestException("Haydovchi ushlanmasi bo'yicha qaror kiriting (driverFault: true/false)");
            await this.resolveHold(s.id, dto.driverFault, dto.note);
        }
        else
            throw new common_1.ConflictException("Bu yuk bo'yicha hal qilinadigan nizo yo'q");
        return this.view(admin, s.id);
    }
    async resolveHold(shipmentId, driverFault, note) {
        await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            await tx.$queryRaw `SELECT id FROM "Shipment" WHERE id = ${shipmentId} FOR UPDATE`;
            const s = await tx.shipment.findUniqueOrThrow({ where: { id: shipmentId }, select: { bookingId: true, driverHoldAmount: true, driverHoldStatus: true } });
            if (s.driverHoldStatus !== client_1.HoldStatus.HELD || !s.driverHoldAmount || !s.bookingId)
                throw new common_1.ConflictException("Ushlanma allaqachon hal qilingan");
            await this.payments.settleDriverHold(tx, s.bookingId, driverFault ? 'REFUND' : 'RELEASE', s.driverHoldAmount, 'ADMIN', note);
            await tx.shipment.update({ where: { id: shipmentId }, data: { driverHoldStatus: driverFault ? client_1.HoldStatus.REFUNDED : client_1.HoldStatus.RELEASED, ...(driverFault ? {} : { driverPayout: { increment: s.driverHoldAmount } }) } });
        });
        this.notify.partialEvent(shipmentId, 'HOLD_RESOLVED');
    }
    async settle(shipmentId, o) {
        await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            await tx.$queryRaw `SELECT id FROM "Shipment" WHERE id = ${shipmentId} FOR UPDATE`;
            const s = await tx.shipment.findUniqueOrThrow({ where: { id: shipmentId }, include: { booking: { select: { payment: true } } } });
            const wantStatus = o.by === 'FARMER' ? client_1.PartialDisputeStatus.PARTIAL_PROPOSED : client_1.PartialDisputeStatus.DISPUTED;
            if (s.disputeStatus !== wantStatus || s.status !== client_1.ShipmentStatus.IN_TRANSIT || !s.bookingId || !s.rejectionReason || !s.acceptedQuantity)
                throw new common_1.ConflictException("Bitim holati o'zgargan. Sahifani yangilang");
            const pay = s.booking?.payment;
            if (!pay || pay.status !== client_1.PaymentStatus.HELD)
                throw new common_1.ConflictException("Escrow'dagi (HELD) to'lov topilmadi");
            const reason = s.rejectionReason;
            const calc = o.by === 'FARMER'
                ? (0, escrow_math_1.partialSplit)({ totalProductAmount: pay.amount, totalQuantity: s.weightKg, acceptedQuantity: s.acceptedQuantity, deliveryFee: pay.deliveryFee, reason })
                : (0, escrow_math_1.percentSplit)(pay.amount, o.percent, pay.deliveryFee, reason);
            await this.payments.settlePartial(tx, s.bookingId, { fermerPayout: calc.fermerPayout, buyerRefund: calc.buyerRefund, driverHold: calc.driverHold, actor: o.by === 'FARMER' ? 'FARMER' : 'ADMIN', note: o.note });
            let holdStatus = calc.driverHold.gt(0) ? client_1.HoldStatus.HELD : null;
            let driverPayout = calc.driverPayout;
            if (o.by === 'ADMIN' && calc.driverHold.gt(0)) {
                await this.payments.settleDriverHold(tx, s.bookingId, o.driverFault ? 'REFUND' : 'RELEASE', calc.driverHold, 'ADMIN', o.note);
                holdStatus = o.driverFault ? client_1.HoldStatus.REFUNDED : client_1.HoldStatus.RELEASED;
                if (!o.driverFault)
                    driverPayout = driverPayout.add(calc.driverHold);
            }
            const now = new Date();
            await tx.shipment.update({
                where: { id: shipmentId },
                data: {
                    status: client_1.ShipmentStatus.PARTIALLY_COMPLETED, deliveredAt: now, disputeStatus: client_1.PartialDisputeStatus.RESOLVED, partialResolvedAt: now, partialResolvedBy: o.by,
                    fermerPayout: calc.fermerPayout, buyerRefund: calc.buyerRefund, driverPayout, driverHoldAmount: calc.driverHold.gt(0) ? calc.driverHold : null, driverHoldStatus: holdStatus,
                    ...(o.by === 'ADMIN' && { adminFarmerPercent: o.percent, partialDisputeNote: [s.partialDisputeNote, o.note].filter(Boolean).join(' | ') || null }),
                },
            });
            await tx.shipmentEvent.create({ data: { shipmentId, status: client_1.ShipmentStatus.PARTIALLY_COMPLETED } });
            await (0, ltl_1.restoreLtl)(tx, shipmentId);
        });
        await this.shipments.invalidateTrust(shipmentId).catch(() => undefined);
        await this.leaderboard.recordDelivery(shipmentId).catch(() => null);
        const bk = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { bookingId: true } });
        if (bk?.bookingId)
            void this.agentNotify.flushForBooking(bk.bookingId);
        this.notify.partialEvent(shipmentId, o.by === 'FARMER' ? 'CONFIRMED' : 'RESOLVED');
    }
};
exports.PartialService = PartialService;
exports.PartialService = PartialService = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, payment_service_1.PaymentService, notification_service_1.NotificationService,
        shipment_service_1.ShipmentService, leaderboard_service_1.LeaderboardService, Object, agent_notify_service_1.AgentNotifyService])
], PartialService);
//# sourceMappingURL=partial.service.js.map