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
exports.DealExpiryService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const log_1 = require("../common/log");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const notification_service_1 = require("../telegram/notification.service");
const stock_1 = require("../booking/stock");
const deal_cancel_1 = require("./deal-cancel");
const SWEEP_MS = 15 * 60_000;
let DealExpiryService = class DealExpiryService {
    constructor(prisma, notify, env) {
        this.prisma = prisma;
        this.notify = notify;
        this.env = env;
        this.logger = new common_1.Logger('DealExpiry');
    }
    onModuleInit() {
        if (this.env.NODE_ENV === 'test' || (!this.env.DEAL_DEPOSIT_TTL_HOURS && !this.env.FARMER_RESPONSE_TTL_HOURS))
            return;
        this.timer = setInterval(() => { void this.sweep().then(() => this.sweepFarmerNoResponse()).catch((e) => this.logger.warn(`sweep: ${e.message}`)); }, SWEEP_MS);
        this.timer.unref?.();
    }
    onModuleDestroy() { if (this.timer)
        clearInterval(this.timer); }
    async sweep(now = new Date()) {
        const hours = this.env.DEAL_DEPOSIT_TTL_HOURS;
        if (!hours)
            return 0;
        const cutoff = new Date(now.getTime() - hours * 3_600_000);
        const rows = await this.prisma.booking.findMany({
            where: { stagedPayment: true, dealStage: client_1.DealStage.DEPOSIT_PENDING, status: client_1.BookingStatus.APPROVED, decidedAt: { lt: cutoff },
                dealPayments: { none: { status: { in: [client_1.DealPaymentStatus.PENDING, client_1.DealPaymentStatus.APPROVED] } } } },
            select: { id: true }, take: 200, orderBy: { decidedAt: 'asc' },
        });
        let n = 0;
        for (const r of rows) {
            try {
                const res = await this.prisma.$transaction((tx) => (0, deal_cancel_1.cancelStagedDeal)(tx, { bookingId: r.id, actor: 'SYSTEM', reason: `Bo'nak ${hours} soat ichida to'lanmadi (muddati o'tdi)` }), { timeout: 15000 });
                if (!res.alreadyCancelled) {
                    n++;
                    (0, log_1.logEvent)('deal', 'deposit_expired', { dealId: r.id, hours });
                    this.notify.dealEvent(r.id, 'DEAL_CANCELLED', { note: `Bo'nak ${hours} soat ichida to'lanmadi` });
                }
            }
            catch (e) {
                this.logger.warn(`deal ${r.id}: ${e.message}`);
            }
        }
        return n;
    }
    async sweepFarmerNoResponse(now = new Date()) {
        const hours = this.env.FARMER_RESPONSE_TTL_HOURS;
        if (!hours)
            return 0;
        const cutoff = new Date(now.getTime() - hours * 3_600_000);
        const rows = await this.prisma.booking.findMany({ where: { status: client_1.BookingStatus.PENDING, createdAt: { lt: cutoff } }, select: { id: true }, take: 200, orderBy: { createdAt: 'asc' } });
        let n = 0;
        for (const r of rows) {
            try {
                const done = await this.prisma.$transaction(async (tx) => {
                    const c = await tx.booking.updateMany({ where: { id: r.id, status: client_1.BookingStatus.PENDING }, data: { status: client_1.BookingStatus.CANCELLED, decidedAt: now } });
                    if (c.count === 0)
                        return false;
                    const b = await tx.booking.findUniqueOrThrow({ where: { id: r.id }, select: { productId: true, quantityKg: true } });
                    await (0, stock_1.restoreStock)(tx, b.productId, b.quantityKg);
                    await tx.dealHistory.create({ data: { dealId: r.id, fromStatus: 'PENDING', toStatus: 'CANCELLED', changedBy: 'SYSTEM', actorRole: 'SYSTEM', note: `Fermer ${hours} soat ichida javob bermadi: bron avtomatik bekor qilindi (EXPIRED)` } });
                    return true;
                });
                if (done) {
                    n++;
                    (0, log_1.logEvent)('deal', 'booking_expired_no_farmer_response', { bookingId: r.id, hours });
                    this.notify.dealEvent(r.id, 'BOOKING_EXPIRED', { hours });
                }
            }
            catch (e) {
                this.logger.warn(`booking ${r.id}: ${e.message}`);
            }
        }
        return n;
    }
};
exports.DealExpiryService = DealExpiryService;
exports.DealExpiryService = DealExpiryService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, notification_service_1.NotificationService, Object])
], DealExpiryService);
//# sourceMappingURL=deal-expiry.service.js.map