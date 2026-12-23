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
exports.BidService = exports.BID_MIN_RATIO = void 0;
const deal_guarantee_1 = require("../deal/deal-guarantee");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const payment_service_1 = require("../payment/payment.service");
const prisma_service_1 = require("../prisma/prisma.service");
const shipment_service_1 = require("./shipment.service");
exports.BID_MIN_RATIO = 0.7;
let BidService = class BidService {
    constructor(prisma, payments, shipments) {
        this.prisma = prisma;
        this.payments = payments;
        this.shipments = shipments;
    }
    async openShipment(id) {
        const s = await this.prisma.shipment.findUnique({
            where: { id },
            select: { id: true, status: true, driverId: true, farmerId: true, marketId: true, weightKg: true, bookingId: true, warehouseOrderId: true, booking: { select: { payment: true, stagedPayment: true, dealStage: true } }, warehouseOrder: { select: { payment: true } } },
        });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        return { ...s, payment: s.booking?.payment ?? s.warehouseOrder?.payment ?? null };
    }
    async place(viewer, shipmentId, price, note) {
        if (viewer.role !== client_1.Role.DRIVER || !viewer.driverId)
            throw new common_1.ForbiddenException('Narx taklif qilish faqat haydovchilar uchun');
        const s = await this.openShipment(shipmentId);
        if (s.status !== client_1.ShipmentStatus.OPEN || s.driverId)
            throw new common_1.ConflictException('Bu yuk allaqachon boshqa haydovchiga biriktirilgan');
        if (!s.payment || (s.payment.status !== client_1.PaymentStatus.HELD && !(0, deal_guarantee_1.isDepositGuaranteed)(s.booking)))
            throw new common_1.ConflictException("Xaridor to'lovi hali kafolatlanmagan: narx taklif qilib bo'lmaydi");
        const driver = await this.prisma.driver.findUniqueOrThrow({ where: { id: viewer.driverId }, select: { capacityKg: true } });
        if (s.weightKg.gt(driver.capacityKg))
            throw new common_1.ConflictException("Yuk og'irligi transportingiz sig'imidan ko'p");
        const fee = s.payment.deliveryFee;
        const min = fee.mul(exports.BID_MIN_RATIO).div(1000).ceil().mul(1000);
        const p = new client_1.Prisma.Decimal(price);
        if (p.gt(fee) || p.lt(min))
            throw new common_1.BadRequestException(`Taklif ${min.toFixed(0)} dan ${fee.toFixed(0)} so'mgacha bo'lishi kerak (escrow'dagi yo'l haqi: ${fee.toFixed(0)} so'm)`);
        const bid = await this.prisma.shipmentBid.upsert({
            where: { shipmentId_driverId: { shipmentId, driverId: viewer.driverId } },
            create: { shipmentId, driverId: viewer.driverId, price: p, note: note?.trim() || null },
            update: { price: p, note: note?.trim() || null, status: client_1.BidStatus.PENDING, decidedAt: null },
        });
        return this.present(bid);
    }
    async list(viewer, shipmentId) {
        const s = await this.openShipment(shipmentId);
        const staff = viewer.role === client_1.Role.DISPATCHER || viewer.role === client_1.Role.ADMIN;
        const owner = (viewer.role === client_1.Role.FARMER && viewer.farmerId === s.farmerId) || (viewer.role === client_1.Role.MARKET && viewer.marketId === s.marketId);
        const driver = viewer.role === client_1.Role.DRIVER && !!viewer.driverId;
        if (!staff && !owner && !driver)
            throw new common_1.ForbiddenException("Bu yuk takliflariga kirish huquqingiz yo'q");
        const rows = await this.prisma.shipmentBid.findMany({
            where: { shipmentId, ...(driver && { driverId: viewer.driverId }) },
            orderBy: [{ price: 'asc' }, { createdAt: 'asc' }],
            include: { driver: { select: { vehicleType: true, plateNumber: true, capacityKg: true, user: { select: { fullName: true, penaltyPoints: true } } } } },
        });
        return {
            escrowDeliveryFee: s.payment ? Number(s.payment.deliveryFee) : null,
            bids: rows.map((b) => ({
                ...this.present(b),
                driver: driver ? undefined : { fullName: b.driver.user.fullName, vehicleType: b.driver.vehicleType, plateNumber: b.driver.plateNumber, capacityKg: Number(b.driver.capacityKg), penaltyPoints: b.driver.user.penaltyPoints },
            })),
        };
    }
    async accept(viewer, shipmentId, bidId, acknowledgeRisk) {
        const s = await this.openShipment(shipmentId);
        const staff = viewer.role === client_1.Role.DISPATCHER || viewer.role === client_1.Role.ADMIN;
        const owner = (viewer.role === client_1.Role.FARMER && viewer.farmerId === s.farmerId) || (viewer.role === client_1.Role.MARKET && viewer.marketId === s.marketId);
        if (!staff && !owner)
            throw new common_1.ForbiddenException("Taklifni faqat yuk egasi yoki dispetcher qabul qiladi");
        await this.prisma.$transaction(async (tx) => {
            const bid = await tx.shipmentBid.findUnique({ where: { id: bidId } });
            if (!bid || bid.shipmentId !== shipmentId)
                throw new common_1.NotFoundException('Taklif topilmadi');
            const claimed = await tx.shipmentBid.updateMany({ where: { id: bidId, status: client_1.BidStatus.PENDING }, data: { status: client_1.BidStatus.ACCEPTED, decidedAt: new Date() } });
            if (claimed.count === 0)
                throw new common_1.ConflictException('Bu taklif allaqachon ko\'rib chiqilgan');
            await this.shipments.assignInTx(tx, bid.driverId, shipmentId, acknowledgeRisk);
            if (s.payment)
                await this.payments.reduceDeliveryFee(tx, s.payment.id, bid.price, viewer.role);
            await tx.shipment.update({ where: { id: shipmentId }, data: { agreedDeliveryFee: bid.price } });
            await tx.shipmentBid.updateMany({ where: { shipmentId, status: client_1.BidStatus.PENDING }, data: { status: client_1.BidStatus.REJECTED, decidedAt: new Date() } });
        });
        return this.list(viewer, shipmentId);
    }
    present(b) {
        return { id: b.id, shipmentId: b.shipmentId, price: Number(b.price), note: b.note, status: b.status, createdAt: b.createdAt };
    }
};
exports.BidService = BidService;
exports.BidService = BidService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, payment_service_1.PaymentService, shipment_service_1.ShipmentService])
], BidService);
//# sourceMappingURL=bid.service.js.map