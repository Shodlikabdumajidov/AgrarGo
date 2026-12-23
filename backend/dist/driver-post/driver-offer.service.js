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
exports.DriverOfferService = void 0;
const deal_guarantee_1 = require("../deal/deal-guarantee");
const risk_1 = require("../complaint/risk");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const notification_service_1 = require("../telegram/notification.service");
const MAX_OFFERS_PER_DAY = 20;
const SHIPMENT_SEL = {
    id: true, cargoName: true, category: true, weightKg: true, originRegion: true, originDistrict: true, destRegion: true, destDistrict: true, status: true, driverId: true,
    booking: { select: { stagedPayment: true, dealStage: true, payment: { select: { status: true, deliveryFee: true, distanceKm: true } } } },
    warehouseOrder: { select: { payment: { select: { status: true, deliveryFee: true, distanceKm: true } } } },
};
let DriverOfferService = class DriverOfferService {
    constructor(prisma, notify) {
        this.prisma = prisma;
        this.notify = notify;
    }
    brief(s) {
        const pay = s.booking?.payment ?? s.warehouseOrder?.payment ?? null;
        return {
            id: s.id, cargoName: s.cargoName, category: s.category, weightKg: Number(s.weightKg),
            origin: { region: s.originRegion, district: s.originDistrict }, destination: { region: s.destRegion, district: s.destDistrict },
            price: pay ? Number(pay.deliveryFee) : 0, distanceKm: pay?.distanceKm ?? 0, ready: pay?.status === client_1.PaymentStatus.HELD || (0, deal_guarantee_1.isDepositGuaranteed)(s.booking),
        };
    }
    ownerWhere(user) {
        if (user.role === client_1.Role.FARMER && user.farmer)
            return { farmerId: user.farmer.id };
        if (user.role === client_1.Role.MARKET && user.market)
            return { marketId: user.market.id };
        if (user.role === client_1.Role.DISPATCHER || user.role === client_1.Role.ADMIN)
            return {};
        throw new common_1.ForbiddenException('Yuk taklif qilish faqat fermer, market va dispetcher uchun');
    }
    async offerable(user, postId) {
        const post = postId ? await this.prisma.driverPost.findUnique({ where: { id: postId } }) : null;
        const rows = await this.prisma.shipment.findMany({ where: { ...this.ownerWhere(user), status: client_1.ShipmentStatus.OPEN, driverId: null }, orderBy: { createdAt: 'desc' }, take: 50, select: SHIPMENT_SEL });
        const sent = post ? new Set((await this.prisma.driverOffer.findMany({ where: { postId: post.id, fromUserId: user.id }, select: { shipmentId: true } })).map((o) => o.shipmentId)) : new Set();
        const room = post ? (post.loadMode === 'LTL' ? post.availableCapacityKg : post.capacityKg) : null;
        return rows.map((r) => ({ ...this.brief(r), ...(room !== null && { fits: Number(r.weightKg) <= room }), alreadyOffered: sent.has(r.id) }));
    }
    async create(user, postId, dto) {
        const post = await this.prisma.driverPost.findUnique({ where: { id: postId }, include: { driver: { select: { userId: true, user: { select: { penaltyPoints: true } } } } } });
        if (!post || !post.isActive)
            throw new common_1.NotFoundException("E'lon topilmadi");
        (0, risk_1.assertRiskAcknowledged)(post.driver.user.penaltyPoints, dto.acknowledgeRisk);
        const s = await this.prisma.shipment.findFirst({ where: { id: dto.shipmentId, ...this.ownerWhere(user) }, select: SHIPMENT_SEL });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi yoki u sizga tegishli emas');
        if (s.status !== client_1.ShipmentStatus.OPEN || s.driverId)
            throw new common_1.ConflictException('Bu yukka allaqachon haydovchi biriktirilgan');
        const room = post.loadMode === 'LTL' ? post.availableCapacityKg : post.capacityKg;
        if (Number(s.weightKg) > room)
            throw new common_1.ConflictException(`Yuk og'irligi (${Number(s.weightKg)} kg) haydovchining bo'sh joyidan (${room} kg) ko'p`);
        if (dto.pickupAt && dto.pickupAt.getTime() < Date.now() - 60_000)
            throw new common_1.ConflictException("Yuk olinadigan vaqt o'tib ketgan bo'lmasligi kerak");
        const today = await this.prisma.driverOffer.count({ where: { fromUserId: user.id, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
        if (today >= MAX_OFFERS_PER_DAY)
            throw new common_1.ConflictException("Bir kunda juda ko'p taklif yubordingiz. Keyinroq urinib ko'ring");
        try {
            const o = await this.prisma.driverOffer.create({ data: { postId, shipmentId: s.id, fromUserId: user.id, pickupAt: dto.pickupAt ?? null, note: dto.note || null } });
            this.notify.driverOffer(o.id);
            return { id: o.id, shipment: this.brief(s), pickupAt: o.pickupAt, note: o.note, createdAt: o.createdAt };
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
                throw new common_1.ConflictException('Bu yuk shu haydovchiga allaqachon taklif qilingan');
            throw e;
        }
    }
    async mine(driverId) {
        const rows = await this.prisma.driverOffer.findMany({
            where: { post: { driverId } }, orderBy: { createdAt: 'desc' }, take: 50,
            include: {
                post: { select: { id: true, routes: true, trailerType: true } },
                shipment: { select: SHIPMENT_SEL },
                fromUser: { select: { fullName: true, role: true, penaltyPoints: true, farmer: { select: { farmName: true } }, market: { select: { companyName: true } } } },
            },
        });
        return rows.map((o) => ({
            id: o.id, createdAt: o.createdAt, readAt: o.readAt, pickupAt: o.pickupAt, note: o.note,
            post: { id: o.post.id, route: o.post.routes[0] ?? null, trailerType: o.post.trailerType },
            from: { role: o.fromUser.role, penaltyPoints: o.fromUser.penaltyPoints, name: o.fromUser.farmer?.farmName ?? o.fromUser.market?.companyName ?? o.fromUser.fullName },
            shipment: this.brief(o.shipment), open: o.shipment.status === client_1.ShipmentStatus.OPEN && !o.shipment.driverId,
        }));
    }
    async markRead(driverId, id) {
        const r = await this.prisma.driverOffer.updateMany({ where: { id, post: { driverId }, readAt: null }, data: { readAt: new Date() } });
        if (r.count === 0 && !(await this.prisma.driverOffer.findFirst({ where: { id, post: { driverId } }, select: { id: true } })))
            throw new common_1.NotFoundException('Taklif topilmadi');
        return { ok: true };
    }
};
exports.DriverOfferService = DriverOfferService;
exports.DriverOfferService = DriverOfferService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, notification_service_1.NotificationService])
], DriverOfferService);
//# sourceMappingURL=driver-offer.service.js.map