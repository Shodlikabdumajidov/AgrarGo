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
exports.WarehouseOrderService = exports.MAX_OPEN_ORDERS_PER_MARKET = void 0;
const ltl_1 = require("../shipment/ltl");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const payment_service_1 = require("../payment/payment.service");
const prisma_service_1 = require("../prisma/prisma.service");
const trust_service_1 = require("../trust/trust.service");
const settings_service_1 = require("../settings/settings.service");
const shipment_service_1 = require("../shipment/shipment.service");
const shipment_factory_1 = require("../shipment/shipment.factory");
const notification_service_1 = require("../telegram/notification.service");
const OPEN = ['PENDING', 'PICKING', 'PICKED', 'DISPATCHED'];
exports.MAX_OPEN_ORDERS_PER_MARKET = 20;
const D = (n) => new client_1.Prisma.Decimal(n);
const ORDER_INCLUDE = {
    item: {
        select: {
            id: true, code: true, name: true, category: true, photoUrl: true, storageType: true, grade: true, sizeClass: true, packagingType: true,
            farmer: { select: { farmName: true, region: true, district: true, address: true, user: { select: { fullName: true, phone: true } } } },
        },
    },
    market: { select: { companyName: true, region: true, district: true, address: true, user: { select: { fullName: true, phone: true } } } },
    driver: { select: { id: true, vehicleType: true, plateNumber: true, capacityKg: true, user: { select: { fullName: true, phone: true } } } },
    payment: { select: { status: true, amount: true, feeAmount: true, deliveryFee: true, serviceFee: true, distanceKm: true } },
    shipment: { select: { id: true, status: true, driverId: true, deliveredAt: true } },
};
let WarehouseOrderService = class WarehouseOrderService {
    constructor(prisma, payments, shipments, settings, notify, trust) {
        this.prisma = prisma;
        this.payments = payments;
        this.shipments = shipments;
        this.settings = settings;
        this.notify = notify;
        this.trust = trust;
    }
    async create(marketId, dto) {
        const openCount = await this.prisma.warehouseOrder.count({ where: { marketId, status: { in: OPEN } } });
        if (openCount >= exports.MAX_OPEN_ORDERS_PER_MARKET) {
            throw new common_1.ConflictException(`Ochiq buyurtmalar soni chegarasiga (${exports.MAX_OPEN_ORDERS_PER_MARKET}) yetdingiz. Avval mavjudlari yakunlansin`);
        }
        const [wh, mk] = await Promise.all([this.warehouseLocation(), this.prisma.market.findUnique({ where: { id: marketId }, select: { region: true } })]);
        const route = mk ? { originRegion: wh.region, destRegion: mk.region } : undefined;
        const orderId = await this.prisma.$transaction(async (tx) => {
            const item = await tx.warehouseItem.findUnique({ where: { id: dto.itemId }, select: { pricePerKg: true, zone: true, status: true } });
            if (!item || item.zone !== client_1.WarehouseZone.OUTBOUND || item.status !== client_1.WarehouseItemStatus.ACTIVE) {
                throw new common_1.NotFoundException("Mahsulot topilmadi yoki jo'natishga tayyor emas");
            }
            const qty = D(dto.quantityKg);
            const reserved = await tx.$executeRaw `
        UPDATE "WarehouseItem" SET "reservedKg" = "reservedKg" + ${qty}::numeric, "updatedAt" = now()
        WHERE id = ${dto.itemId} AND zone = 'OUTBOUND'::"WarehouseZone" AND status = 'ACTIVE'::"WarehouseItemStatus"
          AND "weightKg" - "reservedKg" >= ${qty}::numeric`;
            if (reserved === 0)
                throw new common_1.ConflictException("Omborda yetarli miqdor yo'q. Mavjud miqdorni yangilab, qayta urinib ko'ring");
            const order = await tx.warehouseOrder.create({
                data: { itemId: dto.itemId, marketId, quantityKg: qty, pricePerKg: item.pricePerKg, totalPrice: item.pricePerKg.mul(qty), note: dto.note || null },
            });
            await this.payments.holdForWarehouseOrder(tx, order, route);
            return order.id;
        });
        this.notify.escrowHeld({ warehouseOrderId: orderId });
        return this.reload(orderId, 'market');
    }
    async listMine(user, q) {
        const status = q.status ? { status: q.status } : {};
        if (user.role === client_1.Role.MARKET && user.market)
            return this.list({ marketId: user.market.id, ...status }, 'market');
        if (user.role === client_1.Role.FARMER && user.farmer)
            return this.list({ item: { farmerId: user.farmer.id }, ...status }, 'farmer');
        if (user.role === client_1.Role.DRIVER && user.driver)
            return this.list({ driverId: user.driver.id, ...status }, 'driver');
        throw new common_1.ForbiddenException('Bu rol uchun buyurtmalar mavjud emas');
    }
    async listAll(q) {
        return this.list(q.status ? { status: q.status } : {}, 'ops');
    }
    async drivers() {
        const rows = await this.prisma.driver.findMany({
            orderBy: { createdAt: 'asc' }, take: 200,
            select: { id: true, userId: true, vehicleType: true, plateNumber: true, capacityKg: true, region: true, user: { select: { fullName: true, isActive: true } } },
        });
        const active = rows.filter((d) => d.user.isActive);
        const trust = await this.trust.summaries(active.map((d) => d.userId));
        return active.map((d) => ({
            id: d.id, fullName: d.user.fullName, vehicleType: d.vehicleType, plateNumber: d.plateNumber, capacityKg: d.capacityKg, region: d.region, trust: trust.get(d.userId) ?? null,
        }));
    }
    startPicking(id) {
        return this.step(id, 'PENDING', 'PICKING', {}, "Buyurtma allaqachon yig'ilmoqda yoki yakunlangan");
    }
    async picked(id) {
        const wh = await this.warehouseLocation();
        await this.prisma.$transaction(async (tx) => {
            const claimed = await tx.warehouseOrder.updateMany({ where: { id, status: 'PICKING' }, data: { status: 'PICKED', pickedAt: new Date() } });
            if (claimed.count === 0) {
                const exists = await tx.warehouseOrder.findUnique({ where: { id }, select: { id: true } });
                if (!exists)
                    throw new common_1.NotFoundException('Buyurtma topilmadi');
                throw new common_1.ConflictException("Avval buyurtma yig'ishni boshlang");
            }
            await (0, shipment_factory_1.createShipmentForWarehouseOrder)(tx, id, wh);
        });
        return this.reload(id, 'ops');
    }
    async assign(id, dto) {
        const order = await this.prisma.warehouseOrder.findUnique({ where: { id }, select: { status: true, shipment: { select: { id: true, status: true } } } });
        if (!order)
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        if (order.status !== 'PICKED' || !order.shipment || order.shipment.status !== client_1.ShipmentStatus.OPEN) {
            throw new common_1.ConflictException("Haydovchi biriktirish uchun buyurtma yig'ilgan va yuk bo'sh bo'lishi kerak");
        }
        const driver = await this.prisma.driver.findUnique({ where: { id: dto.driverId }, select: { id: true, capacityKg: true, user: { select: { isActive: true } } } });
        if (!driver || !driver.user.isActive)
            throw new common_1.NotFoundException('Haydovchi topilmadi');
        await this.shipments.accept(driver, order.shipment.id);
        return this.reload(id, 'ops');
    }
    async dispatch(actorId, id) {
        let shipmentId = null;
        await this.prisma.$transaction(async (tx) => {
            const order = await tx.warehouseOrder.findUnique({ where: { id }, include: { shipment: { select: { id: true, status: true, driverId: true } } } });
            if (!order)
                throw new common_1.NotFoundException('Buyurtma topilmadi');
            if (order.status !== 'PICKED')
                throw new common_1.ConflictException("Jo'natish uchun buyurtma avval to'liq yig'ilgan bo'lishi kerak");
            const sh = order.shipment;
            if (!sh || sh.status !== client_1.ShipmentStatus.LOADING || !sh.driverId) {
                throw new common_1.ConflictException("Avval haydovchi yukni qabul qilishi yoki dispetcher haydovchi biriktirishi kerak");
            }
            const claimed = await tx.warehouseOrder.updateMany({
                where: { id, status: 'PICKED' }, data: { status: 'DISPATCHED', driverId: sh.driverId, dispatchedAt: new Date() },
            });
            if (claimed.count === 0)
                throw new common_1.ConflictException("Buyurtma holati o'zgargan. Sahifani yangilang");
            const moved = await tx.shipment.updateMany({ where: { id: sh.id, status: client_1.ShipmentStatus.LOADING }, data: { status: client_1.ShipmentStatus.IN_TRANSIT } });
            if (moved.count === 0)
                throw new common_1.ConflictException("Yuk holati o'zgargan. Sahifani yangilang");
            await tx.shipmentEvent.create({ data: { shipmentId: sh.id, status: client_1.ShipmentStatus.IN_TRANSIT } });
            shipmentId = sh.id;
            await tx.$executeRaw `
        UPDATE "WarehouseItem"
        SET "weightKg" = "weightKg" - ${order.quantityKg}::numeric, "reservedKg" = "reservedKg" - ${order.quantityKg}::numeric, "updatedAt" = now()
        WHERE id = ${order.itemId}`;
            await tx.warehouseItem.updateMany({ where: { id: order.itemId, weightKg: 0, status: client_1.WarehouseItemStatus.ACTIVE }, data: { status: client_1.WarehouseItemStatus.DEPLETED } });
            await tx.stockMovement.create({
                data: { itemId: order.itemId, type: client_1.StockMovementType.DISPATCH, deltaKg: order.quantityKg.neg(), fromZone: client_1.WarehouseZone.OUTBOUND, actorId, note: `Buyurtma ${order.id.slice(0, 8)} haydovchiga yuklandi` },
            });
        });
        if (shipmentId)
            this.notify.shipmentStatus(shipmentId, client_1.ShipmentStatus.IN_TRANSIT);
        return this.reload(id, 'ops');
    }
    async cancel(user, id) {
        const staff = this.isStaff(user);
        const allowed = staff ? ['PENDING', 'PICKING', 'PICKED'] : ['PENDING', 'PICKING'];
        await this.prisma.$transaction(async (tx) => {
            const order = await tx.warehouseOrder.findUnique({ where: { id } });
            if (!order || !(staff || (user.role === client_1.Role.MARKET && order.marketId === user.market?.id)))
                throw new common_1.NotFoundException('Buyurtma topilmadi');
            const claimed = await tx.warehouseOrder.updateMany({ where: { id, status: { in: allowed } }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
            if (claimed.count === 0) {
                throw new common_1.ConflictException(order.status === 'CANCELLED' ? 'Buyurtma allaqachon bekor qilingan' : "Bu bosqichda buyurtmani bekor qilib bo'lmaydi");
            }
            const sh = await tx.shipment.findUnique({ where: { warehouseOrderId: id }, select: { id: true } });
            if (sh) {
                const cancelled = await tx.shipment.updateMany({ where: { id: sh.id, status: { in: [client_1.ShipmentStatus.OPEN, client_1.ShipmentStatus.LOADING] } }, data: { status: client_1.ShipmentStatus.CANCELLED } });
                if (cancelled.count === 0)
                    throw new common_1.ConflictException("Yuk allaqachon yo'lda: bekor qilib bo'lmaydi");
                await tx.shipmentEvent.create({ data: { shipmentId: sh.id, status: client_1.ShipmentStatus.CANCELLED } });
                await (0, ltl_1.restoreLtl)(tx, sh.id);
            }
            await tx.$executeRaw `UPDATE "WarehouseItem" SET "reservedKg" = "reservedKg" - ${order.quantityKg}::numeric, "updatedAt" = now() WHERE id = ${order.itemId}`;
            await this.payments.refundForWarehouseOrder(tx, id, staff ? user.role : 'MARKET', staff ? 'Buyurtma bekor qilindi (dispetcher)' : 'Buyurtma bekor qilindi');
        });
        return this.reload(id, staff ? 'ops' : 'market');
    }
    async deliver(user, id) {
        const order = await this.prisma.warehouseOrder.findUnique({ where: { id }, select: { marketId: true } });
        const ok = order && (this.isStaff(user) || (user.role === client_1.Role.MARKET && order.marketId === user.market?.id));
        if (!ok)
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        const actor = this.isStaff(user) ? user.role : 'MARKET';
        let deliveredShipmentId = null;
        await this.prisma.$transaction(async (tx) => {
            const delivered = await tx.warehouseOrder.updateMany({ where: { id, status: 'DISPATCHED' }, data: { status: 'DELIVERED', deliveredAt: new Date() } });
            if (delivered.count === 1) {
                const sh = await tx.shipment.findUnique({ where: { warehouseOrderId: id }, select: { id: true } });
                if (sh) {
                    const done = await tx.shipment.updateMany({ where: { id: sh.id, status: client_1.ShipmentStatus.IN_TRANSIT }, data: { status: client_1.ShipmentStatus.DELIVERED, deliveredAt: new Date() } });
                    if (done.count === 1) {
                        await tx.shipmentEvent.create({ data: { shipmentId: sh.id, status: client_1.ShipmentStatus.DELIVERED } });
                        deliveredShipmentId = sh.id;
                    }
                }
            }
            else {
                const cur = await tx.warehouseOrder.findUnique({ where: { id }, select: { status: true } });
                if (cur?.status !== 'DELIVERED')
                    throw new common_1.ConflictException("Buyurtma hali jo'natilmagan yoki bekor qilingan");
            }
            const pay = await tx.payment.findUnique({ where: { warehouseOrderId: id }, select: { status: true } });
            if (pay?.status === 'RELEASED')
                throw new common_1.ConflictException('Buyurtma allaqachon yetkazilgan va to\'lov chiqarilgan');
            await this.payments.releaseForWarehouseOrder(tx, id, actor);
        });
        if (deliveredShipmentId)
            this.notify.shipmentStatus(deliveredShipmentId, client_1.ShipmentStatus.DELIVERED);
        return this.reload(id, this.viewerOf(user));
    }
    isStaff(user) {
        return user.role === client_1.Role.DISPATCHER || user.role === client_1.Role.ADMIN;
    }
    viewerOf(user) {
        return this.isStaff(user) ? 'ops' : user.role === client_1.Role.MARKET ? 'market' : user.role === client_1.Role.DRIVER ? 'driver' : 'farmer';
    }
    async warehouseLocation() {
        const st = await this.settings.getForAdmin();
        return { region: st.warehouseRegion, district: st.warehouseDistrict, address: st.warehouseAddress ?? null };
    }
    async step(id, from, to, extra, conflict) {
        const claimed = await this.prisma.warehouseOrder.updateMany({ where: { id, status: from }, data: { status: to, ...extra } });
        if (claimed.count === 0) {
            const exists = await this.prisma.warehouseOrder.findUnique({ where: { id }, select: { id: true } });
            if (!exists)
                throw new common_1.NotFoundException('Buyurtma topilmadi');
            throw new common_1.ConflictException(conflict);
        }
        return this.reload(id, 'ops');
    }
    async list(where, viewer) {
        const rows = await this.prisma.warehouseOrder.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200, include: ORDER_INCLUDE });
        return rows.map((r) => this.shape(r, viewer));
    }
    async reload(id, viewer) {
        return this.shape(await this.prisma.warehouseOrder.findUniqueOrThrow({ where: { id }, include: ORDER_INCLUDE }), viewer);
    }
    shape(r, viewer) {
        const f = r.item.farmer;
        const pay = r.payment;
        const payment = pay
            ? {
                status: pay.status,
                amount: viewer === 'driver' ? undefined : pay.amount,
                feeAmount: viewer === 'market' || viewer === 'driver' ? undefined : pay.feeAmount,
                farmerAmount: viewer === 'market' || viewer === 'driver' ? undefined : pay.amount.sub(pay.feeAmount),
                deliveryFee: pay.deliveryFee,
                distanceKm: pay.distanceKm,
                ...(viewer === 'driver' ? {} : { serviceFee: pay.serviceFee, totalPrice: pay.amount.add(pay.deliveryFee).add(pay.serviceFee) }),
            }
            : null;
        return {
            id: r.id, status: r.status, quantityKg: r.quantityKg, pricePerKg: r.pricePerKg, totalPrice: r.totalPrice, note: r.note,
            createdAt: r.createdAt, pickedAt: r.pickedAt, dispatchedAt: r.dispatchedAt, deliveredAt: r.deliveredAt, cancelledAt: r.cancelledAt,
            item: {
                id: r.item.id, code: r.item.code, name: r.item.name, category: r.item.category, photoUrl: r.item.photoUrl,
                storageType: r.item.storageType, grade: r.item.grade, sizeClass: r.item.sizeClass, packagingType: r.item.packagingType,
            },
            payment,
            shipment: r.shipment ? { id: r.shipment.id, status: r.shipment.status, deliveredAt: r.shipment.deliveredAt } : null,
            awaitingConfirmation: r.status === 'DELIVERED' && pay?.status === 'HELD',
            farmer: viewer === 'ops'
                ? { farmName: f.farmName, fullName: f.user.fullName, phone: f.user.phone, region: f.region }
                : { farmName: f.farmName, region: f.region },
            market: viewer === 'ops' || viewer === 'driver'
                ? { companyName: r.market.companyName, fullName: r.market.user.fullName, phone: r.market.user.phone, region: r.market.region, district: r.market.district, address: r.market.address }
                : { companyName: r.market.companyName, region: r.market.region },
            driver: r.driver && viewer !== 'farmer'
                ? { id: r.driver.id, fullName: r.driver.user.fullName, phone: r.driver.user.phone, vehicleType: r.driver.vehicleType, plateNumber: r.driver.plateNumber }
                : null,
        };
    }
};
exports.WarehouseOrderService = WarehouseOrderService;
exports.WarehouseOrderService = WarehouseOrderService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        payment_service_1.PaymentService,
        shipment_service_1.ShipmentService,
        settings_service_1.SettingsService,
        notification_service_1.NotificationService,
        trust_service_1.TrustService])
], WarehouseOrderService);
//# sourceMappingURL=warehouse-order.service.js.map