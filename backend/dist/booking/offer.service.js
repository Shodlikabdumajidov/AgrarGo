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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OfferService = exports.MAX_OPEN_OFFERS_PER_PRODUCT = exports.MIN_OFFER_RATIO = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const notification_service_1 = require("../telegram/notification.service");
const booking_service_1 = require("./booking.service");
const risk_1 = require("../complaint/risk");
exports.MIN_OFFER_RATIO = 0.3;
exports.MAX_OPEN_OFFERS_PER_PRODUCT = 1;
const OPEN = [client_1.OfferStatus.PENDING, client_1.OfferStatus.COUNTERED];
const INCLUDE = {
    product: { select: { id: true, name: true, category: true, status: true, pricePerKg: true, quantityKg: true, photos: true, deliveryPayer: true, farmer: { select: { farmName: true, region: true, district: true, user: { select: { penaltyPoints: true } } } } } },
    market: { select: { companyName: true, region: true, district: true, user: { select: { penaltyPoints: true } } } },
};
let OfferService = class OfferService {
    constructor(prisma, bookings, notify) {
        this.prisma = prisma;
        this.bookings = bookings;
        this.notify = notify;
    }
    view(o, side) {
        const effective = o.status === client_1.OfferStatus.COUNTERED || (o.status === client_1.OfferStatus.ACCEPTED && o.counterPricePerKg)
            ? { pricePerKg: o.counterPricePerKg ?? o.pricePerKg, quantityKg: o.counterQuantityKg ?? o.quantityKg } : { pricePerKg: o.pricePerKg, quantityKg: o.quantityKg };
        return {
            id: o.id, status: o.status, createdAt: o.createdAt, decidedAt: o.decidedAt, bookingId: o.bookingId,
            quantityKg: o.quantityKg, pricePerKg: o.pricePerKg, message: o.message,
            totalPrice: o.quantityKg.mul(o.pricePerKg),
            counter: o.counterPricePerKg ? { pricePerKg: o.counterPricePerKg, quantityKg: o.counterQuantityKg ?? o.quantityKg, message: o.counterMessage, totalPrice: (o.counterQuantityKg ?? o.quantityKg).mul(o.counterPricePerKg) } : null,
            agreed: effective,
            product: { id: o.product.id, name: o.product.name, category: o.product.category, status: o.product.status, pricePerKg: o.product.pricePerKg, availableKg: o.product.quantityKg, photos: o.product.photos, deliveryPayer: o.product.deliveryPayer },
            ...(side === 'farmer' ? { market: { companyName: o.market.companyName, region: o.market.region, district: o.market.district, penaltyPoints: o.market.user.penaltyPoints } } : { farmer: { farmName: o.product.farmer.farmName, region: o.product.farmer.region, district: o.product.farmer.district, penaltyPoints: o.product.farmer.user.penaltyPoints } }),
        };
    }
    async reload(id, side) {
        return this.view(await this.prisma.priceOffer.findUniqueOrThrow({ where: { id }, include: INCLUDE }), side);
    }
    async create(marketId, dto) {
        const product = await this.prisma.product.findFirst({ where: { id: dto.productId, status: client_1.ProductStatus.ACTIVE }, include: { farmer: { select: { user: { select: { penaltyPoints: true } } } } } });
        if (!product)
            throw new common_1.NotFoundException("E'lon topilmadi yoki hozir faol emas");
        (0, risk_1.assertRiskAcknowledged)(product.farmer.user.penaltyPoints, dto.acknowledgeRisk);
        if (new client_1.Prisma.Decimal(dto.quantityKg).gt(product.quantityKg))
            throw new common_1.ConflictException(`Yetarli miqdor yo'q. Mavjud: ${product.quantityKg} kg`);
        if (new client_1.Prisma.Decimal(dto.pricePerKg).gt(product.pricePerKg))
            throw new common_1.BadRequestException("Taklif narxi e'lon narxidan oshmasligi kerak: shu narxda to'g'ridan-to'g'ri bron qiling");
        if (new client_1.Prisma.Decimal(dto.pricePerKg).lt(product.pricePerKg.mul(exports.MIN_OFFER_RATIO)))
            throw new common_1.BadRequestException(`Taklif narxi e'lon narxining kamida ${Math.round(exports.MIN_OFFER_RATIO * 100)}% bo'lishi kerak`);
        const open = await this.prisma.priceOffer.count({ where: { productId: product.id, marketId, status: { in: OPEN } } });
        if (open >= exports.MAX_OPEN_OFFERS_PER_PRODUCT)
            throw new common_1.ConflictException("Bu e'lon bo'yicha javob kutilayotgan taklifingiz bor. Avval uni bekor qiling yoki javobni kuting");
        const o = await this.prisma.priceOffer.create({ data: { productId: product.id, marketId, quantityKg: dto.quantityKg, pricePerKg: dto.pricePerKg, message: dto.message?.trim() || null }, include: INCLUDE });
        this.notify.priceOffer(o.id, 'CREATED');
        return this.view(o, 'market');
    }
    async listForMarket(marketId) {
        return (await this.prisma.priceOffer.findMany({ where: { marketId }, orderBy: { createdAt: 'desc' }, take: 100, include: INCLUDE })).map((o) => this.view(o, 'market'));
    }
    async listForFarmer(farmerId) {
        return (await this.prisma.priceOffer.findMany({ where: { product: { farmerId } }, orderBy: { createdAt: 'desc' }, take: 100, include: INCLUDE })).map((o) => this.view(o, 'farmer'));
    }
    async owned(where, id, status) {
        const o = await this.prisma.priceOffer.findFirst({ where: { id, ...where }, include: INCLUDE });
        if (!o)
            throw new common_1.NotFoundException('Taklif topilmadi');
        if (!status.includes(o.status))
            throw new common_1.ConflictException("Bu taklif allaqachon ko'rib chiqilgan yoki bekor qilingan");
        return o;
    }
    async farmerAccept(farmerId, id) {
        const o = await this.owned({ product: { farmerId } }, id, [client_1.OfferStatus.PENDING]);
        await this.bookings.createFromOffer(o.id, { productId: o.productId, marketId: o.marketId, quantityKg: o.quantityKg, pricePerKg: o.pricePerKg, message: o.message }, [client_1.OfferStatus.PENDING]);
        this.notify.priceOffer(id, 'ACCEPTED');
        return this.reload(id, 'farmer');
    }
    async farmerReject(farmerId, id) {
        await this.owned({ product: { farmerId } }, id, [client_1.OfferStatus.PENDING]);
        await this.finish(id, client_1.OfferStatus.REJECTED, [client_1.OfferStatus.PENDING]);
        this.notify.priceOffer(id, 'REJECTED');
        return this.reload(id, 'farmer');
    }
    async farmerCounter(farmerId, id, dto) {
        const o = await this.owned({ product: { farmerId } }, id, [client_1.OfferStatus.PENDING]);
        const price = new client_1.Prisma.Decimal(dto.pricePerKg), qty = new client_1.Prisma.Decimal(dto.quantityKg ?? o.quantityKg);
        if (price.lte(o.pricePerKg))
            throw new common_1.BadRequestException("Qarshi taklif narxi market taklifidan baland bo'lishi kerak");
        if (price.gt(o.product.pricePerKg))
            throw new common_1.BadRequestException("Qarshi taklif narxi e'lon narxidan oshmasligi kerak");
        if (qty.gt(o.product.quantityKg))
            throw new common_1.ConflictException(`Yetarli miqdor yo'q. Mavjud: ${o.product.quantityKg} kg`);
        const moved = await this.prisma.priceOffer.updateMany({
            where: { id, status: client_1.OfferStatus.PENDING },
            data: { status: client_1.OfferStatus.COUNTERED, counterPricePerKg: price, counterQuantityKg: qty, counterMessage: dto.message?.trim() || null },
        });
        if (moved.count === 0)
            throw new common_1.ConflictException("Bu taklif allaqachon ko'rib chiqilgan");
        this.notify.priceOffer(id, 'COUNTERED');
        return this.reload(id, 'farmer');
    }
    async marketAcceptCounter(marketId, id) {
        const o = await this.owned({ marketId }, id, [client_1.OfferStatus.COUNTERED]);
        await this.bookings.createFromOffer(o.id, { productId: o.productId, marketId: o.marketId, quantityKg: o.counterQuantityKg ?? o.quantityKg, pricePerKg: o.counterPricePerKg ?? o.pricePerKg, message: o.message }, [client_1.OfferStatus.COUNTERED]);
        this.notify.priceOffer(id, 'ACCEPTED');
        return this.reload(id, 'market');
    }
    async marketCancel(marketId, id) {
        await this.owned({ marketId }, id, OPEN);
        await this.finish(id, client_1.OfferStatus.CANCELLED, OPEN);
        this.notify.priceOffer(id, 'CANCELLED');
        return this.reload(id, 'market');
    }
    async finish(id, status, from) {
        const moved = await this.prisma.priceOffer.updateMany({ where: { id, status: { in: from } }, data: { status, decidedAt: new Date() } });
        if (moved.count === 0)
            throw new common_1.ConflictException("Bu taklif allaqachon ko'rib chiqilgan");
    }
};
exports.OfferService = OfferService;
exports.OfferService = OfferService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, booking_service_1.BookingService, notification_service_1.NotificationService])
], OfferService);
//# sourceMappingURL=offer.service.js.map