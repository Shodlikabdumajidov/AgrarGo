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
exports.BookingService = void 0;
const trust_service_1 = require("../trust/trust.service");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const notification_service_1 = require("../telegram/notification.service");
const prisma_service_1 = require("../prisma/prisma.service");
const payment_factory_1 = require("../payment/payment.factory");
const pricing_service_1 = require("../pricing/pricing.service");
const pricing_1 = require("../pricing/pricing");
const shipment_factory_1 = require("../shipment/shipment.factory");
const stock_1 = require("./stock");
const risk_1 = require("../complaint/risk");
const metrology_1 = require("../product/metrology");
const app_env_module_1 = require("../config/app-env.module");
const kyc_gate_1 = require("../kyc/kyc-gate");
const deal_rules_1 = require("../deal/deal.rules");
const client_2 = require("@prisma/client");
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
};
let BookingService = class BookingService {
    constructor(prisma, notify, pricing, trust, env) {
        this.prisma = prisma;
        this.notify = notify;
        this.pricing = pricing;
        this.trust = trust;
        this.env = env;
    }
    async newPassportCode(tx) {
        for (let i = 0; i < 12; i++) {
            const code = (0, metrology_1.genPassportCode)();
            const [p, b] = await Promise.all([tx.product.findUnique({ where: { passportCode: code }, select: { id: true } }), tx.booking.findUnique({ where: { passportCode: code }, select: { id: true } })]);
            if (!p && !b)
                return code;
        }
        throw new common_1.ConflictException("Pasport kodi yaratilmadi, qayta urinib ko'ring");
    }
    async create(marketId, dto) {
        const qty = new client_1.Prisma.Decimal(dto.quantityKg);
        const farmerUser = await this.prisma.product.findFirst({ where: { id: dto.productId, status: client_1.ProductStatus.ACTIVE }, select: { farmer: { select: { user: { select: { penaltyPoints: true } } } } } });
        (0, risk_1.assertRiskAcknowledged)(farmerUser?.farmer.user.penaltyPoints, dto.acknowledgeRisk);
        const booking = await this.prisma.$transaction(async (tx) => {
            const product = await tx.product.findFirst({
                where: { id: dto.productId, status: client_1.ProductStatus.ACTIVE },
            });
            if (!product)
                throw new common_1.NotFoundException("E'lon topilmadi yoki hozir faol emas");
            const reserved = await tx.product.updateMany({
                where: { id: product.id, status: client_1.ProductStatus.ACTIVE, quantityKg: { gte: qty } },
                data: { quantityKg: { decrement: qty } },
            });
            if (reserved.count === 0) {
                const fresh = await tx.product.findUnique({ where: { id: product.id }, select: { quantityKg: true, status: true } });
                if (!fresh || fresh.status !== client_1.ProductStatus.ACTIVE)
                    throw new common_1.NotFoundException("E'lon topilmadi yoki hozir faol emas");
                throw new common_1.ConflictException(`Yetarli miqdor yo'q. Mavjud: ${fresh.quantityKg} kg`);
            }
            await tx.product.updateMany({
                where: { id: product.id, quantityKg: { lte: 0 } },
                data: { status: client_1.ProductStatus.BOOKED },
            });
            const kindPrice = dto.packagingKind === 'BAG' ? product.priceBagPerKg : dto.packagingKind === 'CRATE' ? product.priceCratePerKg : dto.packagingKind === 'STANDARD_CRATE' ? product.priceStdCratePerKg : null;
            if (dto.packagingKind && !kindPrice)
                throw new common_1.ConflictException("Bu e'londa tanlangan qadoq turi uchun narx belgilanmagan");
            return tx.booking.create({
                data: {
                    productId: product.id,
                    marketId,
                    quantityKg: qty,
                    packagingKind: kindPrice ? dto.packagingKind : null,
                    pricePerKg: kindPrice ?? (product.isPreHarvest && product.lockedPricePerKg ? product.lockedPricePerKg : product.pricePerKg),
                    message: dto.message?.trim() || null,
                    urgent: !!dto.urgent,
                    deliveryPayer: product.deliveryPayer,
                    passportCode: await this.newPassportCode(tx),
                    allowedSpoilagePercent: (0, deal_rules_1.allowedSpoilagePercent)(product.category, product.name),
                },
                include: BOOKING_INCLUDE,
            });
        });
        this.notify.bookingCreated(booking.id);
        return this.forMarket(booking);
    }
    async createFromOffer(offerId, o, from) {
        const bookingId = await this.prisma.$transaction(async (tx) => {
            const claimed = await tx.priceOffer.updateMany({ where: { id: offerId, status: { in: from } }, data: { status: client_1.OfferStatus.ACCEPTED, decidedAt: new Date() } });
            if (claimed.count === 0)
                throw new common_1.ConflictException("Bu taklif allaqachon ko'rib chiqilgan");
            const product = await tx.product.findFirst({ where: { id: o.productId, status: client_1.ProductStatus.ACTIVE } });
            if (!product)
                throw new common_1.NotFoundException("E'lon topilmadi yoki hozir faol emas");
            const reserved = await tx.product.updateMany({ where: { id: product.id, status: client_1.ProductStatus.ACTIVE, quantityKg: { gte: o.quantityKg } }, data: { quantityKg: { decrement: o.quantityKg } } });
            if (reserved.count === 0)
                throw new common_1.ConflictException("Yetarli miqdor qolmadi: taklifni qabul qilib bo'lmaydi");
            await tx.product.updateMany({ where: { id: product.id, quantityKg: { lte: 0 } }, data: { status: client_1.ProductStatus.BOOKED } });
            const booking = await tx.booking.create({
                data: {
                    productId: product.id, marketId: o.marketId, quantityKg: o.quantityKg, pricePerKg: o.pricePerKg, message: o.message ?? null,
                    status: client_1.BookingStatus.APPROVED, decidedAt: new Date(), deliveryPayer: product.deliveryPayer, passportCode: await this.newPassportCode(tx), allowedSpoilagePercent: (0, deal_rules_1.allowedSpoilagePercent)(product.category, product.name),
                },
            });
            await tx.priceOffer.update({ where: { id: offerId }, data: { bookingId: booking.id } });
            await (0, shipment_factory_1.createShipmentForBooking)(tx, booking.id);
            await (0, payment_factory_1.createPaymentForBooking)(tx, booking.id, this.pricing);
            await this.applyStagedDefault(tx, booking.id);
            return booking.id;
        });
        this.notify.bookingApproved(bookingId);
        return bookingId;
    }
    async applyStagedDefault(tx, bookingId) {
        if (!this.env.STAGED_PAYMENT_DEFAULT)
            return;
        const pay = await tx.payment.findUnique({ where: { bookingId }, select: { amount: true, deliveryFee: true, serviceFee: true, hubFee: true } });
        if (!pay)
            return;
        const percent = this.env.DEFAULT_DEPOSIT_PERCENT;
        const { depositAmount, remainingAmount } = (0, deal_rules_1.splitDeposit)(pay.amount.add(pay.deliveryFee).add(pay.serviceFee).add(pay.hubFee), percent);
        await tx.booking.update({ where: { id: bookingId }, data: { stagedPayment: true, depositPercent: percent, depositAmount, remainingAmount, dealStage: client_2.DealStage.DEPOSIT_PENDING } });
        await tx.dealHistory.create({ data: { dealId: bookingId, fromStatus: null, toStatus: client_2.DealStage.DEPOSIT_PENDING, changedBy: 'SYSTEM', note: `Bosqichli to'lov (sukut): bo'nak ${percent}%` } });
    }
    async listForMarket(marketId, query) {
        const rows = await this.prisma.booking.findMany({
            where: { marketId, ...(query.status && { status: query.status }) },
            orderBy: { createdAt: 'desc' },
            include: BOOKING_INCLUDE,
        });
        return rows.map((b) => this.forMarket(b));
    }
    async listForFarmer(farmerId, query) {
        const rows = await this.prisma.booking.findMany({
            where: { product: { farmerId }, ...(query.status && { status: query.status }) },
            orderBy: { createdAt: 'desc' },
            include: BOOKING_INCLUDE,
        });
        const tr = await this.marketTrust(rows);
        return rows.map((b) => this.forFarmer(b, tr));
    }
    async marketTrust(rows) {
        return this.trust.summaries(rows.map((b) => b.market.user.id));
    }
    async approve(farmerId, id) {
        const farmer = await this.prisma.farmer.findUnique({ where: { id: farmerId }, select: { userId: true } });
        if (farmer)
            await (0, kyc_gate_1.assertKycForPayment)(this.prisma, this.env, farmer.userId);
        await this.decide(id, { product: { farmerId } }, client_1.BookingStatus.APPROVED, false, async (tx) => {
            await (0, shipment_factory_1.createShipmentForBooking)(tx, id);
            await (0, payment_factory_1.createPaymentForBooking)(tx, id, this.pricing);
            await this.applyStagedDefault(tx, id);
        });
        this.notify.bookingApproved(id);
        return this.reload(id, 'farmer');
    }
    async reject(farmerId, id) {
        await this.decide(id, { product: { farmerId } }, client_1.BookingStatus.REJECTED, true);
        this.notify.bookingRejected(id);
        return this.reload(id, 'farmer');
    }
    async cancel(marketId, id) {
        await this.decide(id, { marketId }, client_1.BookingStatus.CANCELLED, true);
        return this.reload(id, 'market');
    }
    async decide(id, owner, next, restore, afterUpdate) {
        await this.prisma.$transaction(async (tx) => {
            const changed = await tx.booking.updateMany({
                where: { id, status: client_1.BookingStatus.PENDING, ...owner },
                data: { status: next, decidedAt: new Date() },
            });
            if (changed.count === 0) {
                const exists = await tx.booking.findFirst({ where: { id, ...owner }, select: { status: true } });
                if (!exists)
                    throw new common_1.NotFoundException('Bron topilmadi');
                throw new common_1.ConflictException("Bu bron allaqachon ko'rib chiqilgan");
            }
            if (afterUpdate)
                await afterUpdate(tx);
            if (restore) {
                const booking = await tx.booking.findUniqueOrThrow({ where: { id }, select: { productId: true, quantityKg: true } });
                await (0, stock_1.restoreStock)(tx, booking.productId, booking.quantityKg);
            }
        });
    }
    async reload(id, side) {
        const row = await this.prisma.booking.findUniqueOrThrow({ where: { id }, include: BOOKING_INCLUDE });
        return side === 'farmer' ? this.forFarmer(row, await this.marketTrust([row])) : this.forMarket(row);
    }
    base(b) {
        return {
            id: b.id,
            status: b.status,
            quantityKg: b.quantityKg,
            pricePerKg: b.pricePerKg,
            totalPrice: b.quantityKg.mul(b.pricePerKg),
            message: b.message,
            createdAt: b.createdAt,
            decidedAt: b.decidedAt,
            passportCode: b.passportCode,
            packagingKind: b.packagingKind,
            deal: { stagedPayment: b.stagedPayment, dealStage: b.dealStage, depositPercent: b.depositPercent, depositAmount: b.depositAmount, remainingAmount: b.remainingAmount, disputeStatus: b.disputeStatus, receiptAcceptedAt: b.receiptAcceptedAt, loadedAt: b.loadedAt, allowedSpoilagePercent: b.allowedSpoilagePercent },
            product: { id: b.product.id, name: b.product.name, category: b.product.category, status: b.product.status, isPreHarvest: b.product.isPreHarvest, expectedHarvestDate: b.product.expectedHarvestDate },
            payment: b.payment,
            breakdown: this.breakdown(b),
        };
    }
    breakdown(b) {
        const productPrice = b.quantityKg.mul(b.pricePerKg);
        if (b.payment)
            return { ...(0, pricing_1.paymentBreakdown)({ productPrice: b.payment.amount, deliveryFee: b.payment.deliveryFee, serviceFee: b.payment.serviceFee, distanceKm: b.payment.distanceKm, currency: b.payment.currency, deliveryPayer: b.payment.deliveryPayer }), formula: this.pricing.formula(b.payment.distanceKm, b.quantityKg, b.payment.deliveryFee), estimated: false };
        const q = this.pricing.quote(b.product.farmer.region, b.market.region, productPrice, b.quantityKg);
        const net = b.deliveryPayer === 'FARMER' ? productPrice.sub(q.deliveryFee) : productPrice;
        return { ...(0, pricing_1.paymentBreakdown)({ ...q, productPrice: net, deliveryPayer: b.deliveryPayer }), formula: this.pricing.formula(q.distanceKm, b.quantityKg, q.deliveryFee), estimated: true };
    }
    forMarket(b) {
        const f = b.product.farmer;
        return {
            ...this.base(b),
            farmer: {
                farmName: f.farmName,
                fullName: f.user.fullName,
                region: f.region,
                district: f.district,
                phone: b.status === client_1.BookingStatus.APPROVED ? f.user.phone : null,
                penaltyPoints: f.user.penaltyPoints,
            },
        };
    }
    forFarmer(b, trust) {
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
                phone: b.status === client_1.BookingStatus.APPROVED ? b.market.user.phone : null,
            },
        };
    }
};
exports.BookingService = BookingService;
exports.BookingService = BookingService = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, notification_service_1.NotificationService, pricing_service_1.PricingService, trust_service_1.TrustService, Object])
], BookingService);
//# sourceMappingURL=booking.service.js.map