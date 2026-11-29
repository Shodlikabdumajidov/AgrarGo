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
exports.LocalOrderService = exports.MAX_CODE_ATTEMPTS = exports.MAX_ACTIVE_COURIER_ORDERS = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const app_env_module_1 = require("../config/app-env.module");
const cashback_math_1 = require("../cashback/cashback.math");
const cashback_service_1 = require("../cashback/cashback.service");
const ebol_service_1 = require("../ebol/ebol.service");
const dock_service_1 = require("../hub/dock.service");
const hub_stock_1 = require("../hub/hub-stock");
const money_tx_1 = require("../payment/money-tx");
const payment_service_1 = require("../payment/payment.service");
const prisma_service_1 = require("../prisma/prisma.service");
const notification_service_1 = require("../telegram/notification.service");
const geo_1 = require("../trust/geo");
const local_pricing_1 = require("./local-pricing");
exports.MAX_ACTIVE_COURIER_ORDERS = 3;
exports.MAX_CODE_ATTEMPTS = 5;
const MAX_APPT_ORDERS = 10;
const ACTIVE = [client_1.LocalOrderStatus.PENDING, client_1.LocalOrderStatus.PACKING, client_1.LocalOrderStatus.DELIVERING];
const ORDER_INCLUDE = {
    product: { select: { name: true, category: true, farmer: { select: { farmName: true } } } },
    hub: { select: { id: true, name: true, region: true, district: true, address: true } },
    consumer: { select: { user: { select: { fullName: true } } } },
    courier: { select: { id: true, vehicleType: true, plateNumber: true, user: { select: { fullName: true, phone: true } } } },
    payment: { select: { status: true, splits: { select: { party: true, amount: true, status: true } } } },
    pickupAppt: { select: { id: true, status: true, purpose: true, startsAt: true, endsAt: true, hub: { select: { name: true } }, dock: { select: { number: true, name: true } } } },
};
function shareCourierFee(lines) {
    const byHub = new Map();
    lines.forEach((l) => byHub.set(l.hubId, [...(byHub.get(l.hubId) ?? []), l]));
    byHub.forEach((group) => {
        if (group.length < 2)
            return;
        const parts = (0, local_pricing_1.splitCourierFee)(group[0].q.courierFee, group.length);
        group.forEach((l, i) => { l.q = (0, local_pricing_1.withCourierFee)(l.q, parts[i]); });
    });
    return lines;
}
const n = (d) => (d === null || d === undefined ? null : Number(d));
let LocalOrderService = class LocalOrderService {
    constructor(prisma, payments, notify, docks, cashback, ebol, env) {
        this.prisma = prisma;
        this.payments = payments;
        this.notify = notify;
        this.docks = docks;
        this.cashback = cashback;
        this.ebol = ebol;
        this.env = env;
        this.fees = { hubPercent: env.LOCAL_HUB_FEE_PERCENT, hubMin: env.LOCAL_HUB_FEE_MIN, courierFee: env.LOCAL_COURIER_FEE, servicePercent: env.LOCAL_SERVICE_FEE_PERCENT, serviceMin: env.LOCAL_SERVICE_FEE_MIN };
    }
    async market(q) {
        const rows = await this.prisma.hubStock.findMany({
            where: {
                hub: { isActive: true, ...(q.hubId && { id: q.hubId }), ...(q.region && { region: { equals: q.region, mode: 'insensitive' } }) },
                product: { isRetail: true, status: { not: client_1.ProductStatus.ARCHIVED }, retailPricePerKg: { not: null }, ...(q.q && { name: { contains: q.q, mode: 'insensitive' } }) },
            },
            include: { hub: { select: { id: true, name: true, region: true, district: true } }, product: { select: { id: true, name: true, category: true, hubId: true, retailPricePerKg: true, minOrderKg: true, farmer: { select: { farmName: true, region: true } } } } },
            orderBy: { updatedAt: 'desc' }, take: 300,
        });
        return rows
            .filter((s) => s.product.hubId === s.hubId)
            .map((s) => {
            const available = Number(s.weightKg) - Number(s.reservedKg);
            const min = n(s.product.minOrderKg) ?? this.env.LOCAL_MIN_ORDER_KG;
            return { productId: s.product.id, name: s.product.name, category: s.product.category, farmName: s.product.farmer.farmName, farmRegion: s.product.farmer.region, pricePerKg: n(s.product.retailPricePerKg), minOrderKg: min, availableKg: available, maxOrderKg: Math.min(available, this.env.LOCAL_MAX_ORDER_KG), hub: s.hub };
        })
            .filter((x) => x.availableKg >= x.minOrderKg);
    }
    async orderable(productId, qty, db = this.prisma) {
        const p = await db.product.findUnique({ where: { id: productId }, include: { hub: true, hubStocks: true } });
        if (!p || !p.isRetail || !p.hub || !p.hub.isActive || p.status === client_1.ProductStatus.ARCHIVED || !p.retailPricePerKg)
            throw new common_1.NotFoundException("Mahsulot mahalliy bozorda sotilmaydi");
        const stock = p.hubStocks.find((s) => s.hubId === p.hubId);
        const available = stock ? Number(stock.weightKg) - Number(stock.reservedKg) : 0;
        const min = n(p.minOrderKg) ?? this.env.LOCAL_MIN_ORDER_KG;
        if (qty < min)
            throw new common_1.BadRequestException(`Eng kam buyurtma: ${min} kg`);
        if (qty > this.env.LOCAL_MAX_ORDER_KG)
            throw new common_1.BadRequestException(`Bitta buyurtmada ko'pi bilan ${this.env.LOCAL_MAX_ORDER_KG} kg`);
        if (qty > available)
            throw new common_1.ConflictException(`Hub omborida hozir ${available} kg mavjud`);
        return { product: p, hub: p.hub, price: p.retailPricePerKg, min, available };
    }
    async quote(productId, qty) {
        const o = await this.orderable(productId, qty);
        const q = (0, local_pricing_1.localQuote)(this.fees, qty, o.price);
        return { productId, name: o.product.name, quantityKg: qty, pricePerKg: Number(o.price), minOrderKg: o.min, availableKg: o.available, hub: { id: o.hub.id, name: o.hub.name, region: o.hub.region }, ...this.money(q) };
    }
    money(q) {
        const total = 'total' in q ? q.total : q.totalPrice;
        return { productAmount: Number(q.productAmount), hubFee: Number(q.hubFee), courierFee: Number(q.courierFee), serviceFee: Number(q.serviceFee), totalPrice: Number(total), currency: 'UZS' };
    }
    async consumer(user) {
        if (user.consumer)
            return user.consumer;
        if (user.role === client_1.Role.MARKET && user.market) {
            const m = user.market;
            user.consumer = await this.prisma.consumer.upsert({
                where: { userId: user.id }, update: {},
                create: { userId: user.id, region: m.region, district: m.district, address: m.address ?? null },
                select: { id: true, region: true, district: true, address: true },
            });
            return user.consumer;
        }
        throw new common_1.ForbiddenException('Xaridor profili topilmadi');
    }
    async create(user, dto) {
        const c = (await this.consumer(user));
        const o = await this.orderable(dto.productId, dto.quantityKg);
        const region = dto.region ?? c.region;
        if ((0, geo_1.normRegion)(region) !== (0, geo_1.normRegion)(o.hub.region))
            throw new common_1.BadRequestException(`Bu Hub faqat ${o.hub.region} bo'yicha yetkazib beradi`);
        const q = (0, local_pricing_1.localQuote)(this.fees, dto.quantityKg, o.price);
        const code = String((0, crypto_1.randomInt)(1000, 10000));
        const id = await this.prisma.$transaction(async (tx) => {
            const cb = dto.useCashback ? await this.cashback.spendable(tx, user.id, q.serviceFee) : new client_1.Prisma.Decimal(0);
            const order = await tx.localOrder.create({
                data: {
                    consumerId: c.id, productId: o.product.id, hubId: o.hub.id, farmerId: o.product.farmerId, quantityKg: dto.quantityKg, pricePerKg: o.price,
                    productAmount: q.productAmount, hubFee: q.hubFee, courierFee: q.courierFee, serviceFee: q.serviceFee, totalPrice: q.total, cashbackUsed: cb,
                    deliveryRegion: o.hub.region, deliveryDistrict: dto.district, deliveryAddress: dto.address, contactPhone: dto.phone ?? user.phone, note: dto.note || null, deliveryCode: code,
                },
            });
            await (0, hub_stock_1.reserveStock)(tx, o.hub.id, o.product.id, dto.quantityKg, order.id);
            await this.payments.holdForLocalOrder(tx, { id: order.id, farmerId: o.product.farmerId, hubId: o.hub.id }, q, { userId: user.id, amount: cb });
            return order.id;
        });
        this.notify.localOrder(id, 'CREATED');
        return this.get(user, id);
    }
    viewerOf(user, o) {
        if ((user.role === client_1.Role.CONSUMER || user.role === client_1.Role.MARKET) && user.consumer?.id === o.consumerId)
            return 'consumer';
        if (user.role === client_1.Role.ADMIN || (user.role === client_1.Role.DISPATCHER && (!user.hubId || user.hubId === o.hubId)))
            return 'staff';
        if (user.role === client_1.Role.FARMER && user.farmer?.id === o.farmerId)
            return 'farmer';
        if (user.role === client_1.Role.DRIVER && user.driver && o.courier?.id === user.driver.id)
            return 'courier';
        throw new common_1.NotFoundException('Buyurtma topilmadi');
    }
    shape(o, v) {
        const money = this.money(o);
        const splits = (o.payment?.splits ?? []).map((s) => ({ party: s.party, amount: Number(s.amount), status: s.status }));
        const base = {
            id: o.id, status: o.status, packed: !!o.packedAt, createdAt: o.createdAt, packedAt: o.packedAt, pickedAt: o.pickedAt, deliveredAt: o.deliveredAt, cancelledAt: o.cancelledAt, cancelReason: o.cancelReason,
            productId: o.productId, productName: o.product.name, category: o.product.category, quantityKg: Number(o.quantityKg), pricePerKg: Number(o.pricePerKg),
            hub: v === 'farmer' ? { id: o.hub.id, name: o.hub.name, region: o.hub.region } : o.hub, paymentStatus: o.payment?.status ?? null,
            checkoutId: o.checkoutId, deliveryGroupId: o.deliveryGroupId,
            isSigned: o.isSigned, ebolRequired: this.ebol.enforced,
            ...(v === 'staff' || v === 'courier' || v === 'courier-open' ? { dock: o.pickupAppt ? this.docks.brief(o.pickupAppt) : null } : {}),
        };
        if (v === 'consumer') {
            return {
                ...base, ...money, cashbackUsed: Number(o.cashbackUsed), payableTotal: money.totalPrice - Number(o.cashbackUsed), splits, deliveryAddress: `${o.deliveryRegion}, ${o.deliveryDistrict}, ${o.deliveryAddress}`, contactPhone: o.contactPhone, note: o.note,
                deliveryCode: ACTIVE.includes(o.status) ? o.deliveryCode : null,
                courier: o.courier ? { name: o.courier.user.fullName, phone: o.courier.user.phone, vehicle: o.courier.vehicleType } : null,
                canCancel: o.status === client_1.LocalOrderStatus.PENDING, canConfirm: o.status === client_1.LocalOrderStatus.DELIVERING,
            };
        }
        if (v === 'staff') {
            return { ...base, ...money, splits, consumerName: o.consumer.user.fullName, deliveryAddress: `${o.deliveryRegion}, ${o.deliveryDistrict}, ${o.deliveryAddress}`, contactPhone: o.contactPhone, note: o.note, farmName: o.product.farmer.farmName, courier: o.courier ? { name: o.courier.user.fullName, phone: o.courier.user.phone } : null };
        }
        if (v === 'farmer') {
            return { ...base, farmerAmount: money.productAmount, totalPrice: money.totalPrice, splits, consumerName: o.consumer.user.fullName };
        }
        const open = v === 'courier-open';
        return {
            ...base, courierFee: money.courierFee, hubAddress: o.hub.address,
            deliveryRegion: o.deliveryRegion, deliveryDistrict: o.deliveryDistrict,
            ...(open ? {} : { deliveryAddress: o.deliveryAddress, contactPhone: o.contactPhone, note: o.note, consumerName: o.consumer.user.fullName }),
        };
    }
    async load(id) {
        const o = await this.prisma.localOrder.findUnique({ where: { id }, include: ORDER_INCLUDE });
        if (!o)
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        return o;
    }
    async get(user, id) {
        const o = await this.load(id);
        return this.shape(o, this.viewerOf(user, o));
    }
    async mine(user, q) {
        const rows = await this.prisma.localOrder.findMany({ where: { consumerId: (await this.consumer(user)).id, ...(q.status && { status: q.status }) }, orderBy: { createdAt: 'desc' }, take: 100, include: ORDER_INCLUDE });
        return rows.map((o) => this.shape(o, 'consumer'));
    }
    async farmerSales(user, q) {
        if (!user.farmer)
            throw new common_1.ForbiddenException('Fermer profili topilmadi');
        const rows = await this.prisma.localOrder.findMany({ where: { farmerId: user.farmer.id, ...(q.status && { status: q.status }) }, orderBy: { createdAt: 'desc' }, take: 100, include: ORDER_INCLUDE });
        return rows.map((o) => this.shape(o, 'farmer'));
    }
    async hubOrders(user, q) {
        const hubId = user.role === client_1.Role.DISPATCHER && user.hubId ? user.hubId : q.hubId;
        const rows = await this.prisma.localOrder.findMany({ where: { ...(hubId && { hubId }), ...(q.status && { status: q.status }) }, orderBy: { createdAt: 'desc' }, take: 150, include: ORDER_INCLUDE });
        return rows.map((o) => this.shape(o, 'staff'));
    }
    async staffOrder(user, id) {
        const o = await this.load(id);
        if (this.viewerOf(user, o) !== 'staff')
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        return o;
    }
    async startPacking(user, id) {
        await this.staffOrder(user, id);
        const r = await this.prisma.localOrder.updateMany({ where: { id, status: client_1.LocalOrderStatus.PENDING }, data: { status: client_1.LocalOrderStatus.PACKING } });
        if (r.count === 0)
            throw new common_1.ConflictException('Buyurtma holati o\'zgargan. Sahifani yangilang');
        this.notify.localOrder(id, 'PACKING');
        return this.get(user, id);
    }
    async markPacked(user, id) {
        await this.staffOrder(user, id);
        const r = await this.prisma.localOrder.updateMany({ where: { id, status: client_1.LocalOrderStatus.PACKING, packedAt: null }, data: { packedAt: new Date() } });
        if (r.count === 0)
            throw new common_1.ConflictException('Buyurtma qadoqlash bosqichida emas yoki allaqachon tayyor');
        return this.get(user, id);
    }
    async packGroup(user, id, ready) {
        const o = await this.staffOrder(user, id);
        const members = o.deliveryGroupId
            ? await this.prisma.localOrder.findMany({ where: { deliveryGroupId: o.deliveryGroupId, status: { in: [client_1.LocalOrderStatus.PENDING, client_1.LocalOrderStatus.PACKING] } }, select: { id: true } })
            : [{ id }];
        const ids = members.map((m) => m.id);
        const started = await this.prisma.$transaction(async (tx) => {
            const pend = await tx.localOrder.findMany({ where: { id: { in: ids }, status: client_1.LocalOrderStatus.PENDING }, select: { id: true } });
            const a = await tx.localOrder.updateMany({ where: { id: { in: ids }, status: client_1.LocalOrderStatus.PENDING }, data: { status: client_1.LocalOrderStatus.PACKING, ...(ready && { packedAt: new Date() }) } });
            const b = ready ? await tx.localOrder.updateMany({ where: { id: { in: ids }, status: client_1.LocalOrderStatus.PACKING, packedAt: null }, data: { packedAt: new Date() } }) : { count: 0 };
            if (a.count + b.count === 0)
                throw new common_1.ConflictException("Guruhdagi buyurtmalar holati o'zgargan yoki allaqachon tayyor. Sahifani yangilang");
            return pend.map((x) => x.id);
        });
        started.forEach((sid) => this.notify.localOrder(sid, 'PACKING'));
        return Promise.all(ids.map((x) => this.get(user, x)));
    }
    async reportDamage(user, id, dto) {
        const o = await this.staffOrder(user, id);
        if (o.status !== client_1.LocalOrderStatus.PENDING && o.status !== client_1.LocalOrderStatus.PACKING)
            throw new common_1.ConflictException("Ziyon faqat kuryer olmagan buyurtmada qayd etiladi");
        if (dto.damagedBoxes > dto.totalBoxes)
            throw new common_1.BadRequestException("Yaroqsiz qutilar soni jami qutilardan oshmasin");
        if (dto.damagedBoxes === dto.totalBoxes)
            return this.cancel(user, id, { reason: `Barcha qutilar yaroqsiz (${dto.totalBoxes} ta)${dto.note ? `: ${dto.note}` : ''}` });
        const actor = user.role === client_1.Role.ADMIN ? 'ADMIN' : 'HUB';
        await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            await tx.$queryRaw `SELECT id FROM "LocalOrder" WHERE id = ${id} FOR UPDATE`;
            const cur = await tx.localOrder.findUniqueOrThrow({ where: { id }, include: { payment: { select: { id: true } }, osd: { select: { id: true } } } });
            if (cur.status !== client_1.LocalOrderStatus.PENDING && cur.status !== client_1.LocalOrderStatus.PACKING)
                throw new common_1.ConflictException("Buyurtma holati o'zgargan. Sahifani yangilang");
            if (cur.osd)
                throw new common_1.ConflictException('Bu buyurtma uchun ziyon allaqachon qayd etilgan');
            if (!cur.payment)
                throw new common_1.NotFoundException("Buyurtma to'lovi topilmadi");
            const damagedKg = cur.quantityKg.mul(dto.damagedBoxes).div(dto.totalBoxes).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
            const adj = await this.payments.adjustForDamage(tx, cur.payment.id, { damagedBoxes: dto.damagedBoxes, totalBoxes: dto.totalBoxes, deliveryPolicy: 'KEEP', actor, actorUserId: user.id, note: dto.note });
            await tx.localOrder.update({ where: { id }, data: { quantityKg: { decrement: damagedKg }, productAmount: { decrement: adj.goods }, totalPrice: { decrement: adj.goods } } });
            await (0, hub_stock_1.writeOffReserved)(tx, cur.hubId, cur.productId, damagedKg, id, dto.note);
            await tx.hubOsd.create({
                data: {
                    localOrderId: id, hubId: cur.hubId, productId: cur.productId, farmerId: cur.farmerId, type: 'DAMAGED', totalBoxes: dto.totalBoxes, damagedBoxes: dto.damagedBoxes,
                    expectedKg: cur.quantityKg, receivedKg: cur.quantityKg.sub(damagedKg), lossKg: damagedKg, refundAmount: adj.refund, note: dto.note?.trim() || null, reportedById: user.id,
                },
            });
        }, { serializable: true });
        return this.get(user, id);
    }
    async cancel(user, id, dto) {
        const o = await this.load(id);
        const v = this.viewerOf(user, o);
        const allowed = (v === 'consumer' && o.status === client_1.LocalOrderStatus.PENDING) ||
            (v === 'staff' && (user.role === client_1.Role.ADMIN ? ACTIVE.includes(o.status) : (o.status === client_1.LocalOrderStatus.PENDING || o.status === client_1.LocalOrderStatus.PACKING)));
        if (!allowed)
            throw new common_1.ConflictException(v === 'consumer' ? "Buyurtma Hub tomonidan qabul qilingan: endi uni faqat Hub bekor qila oladi" : "Bu bosqichda buyurtmani bekor qilib bo'lmaydi");
        const actor = v === 'consumer' ? 'CONSUMER' : user.role === client_1.Role.ADMIN ? 'ADMIN' : 'HUB';
        const reason = dto.reason?.trim() || (v === 'consumer' ? 'Xaridor bekor qildi' : 'Hub bekor qildi');
        await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            const claimed = await tx.localOrder.updateMany({ where: { id, status: o.status }, data: { status: client_1.LocalOrderStatus.CANCELLED, cancelledAt: new Date(), cancelReason: reason } });
            if (claimed.count === 0)
                throw new common_1.ConflictException("Buyurtma holati o'zgargan. Sahifani yangilang");
            if (o.status === client_1.LocalOrderStatus.DELIVERING)
                await (0, hub_stock_1.returnStock)(tx, o.hubId, o.productId, o.quantityKg, id, reason);
            else
                await (0, hub_stock_1.releaseReserve)(tx, o.hubId, o.productId, o.quantityKg, id, reason);
            await this.payments.refundForLocalOrder(tx, id, actor, reason);
        });
        this.notify.localOrder(id, 'CANCELLED');
        return this.get(user, id);
    }
    driver(user) {
        if (!user.driver)
            throw new common_1.ForbiddenException('Haydovchi profili topilmadi');
        return user.driver;
    }
    async setCourierMode(user, dto) {
        const d = this.driver(user);
        if (!dto.enabled) {
            await this.prisma.driver.update({ where: { id: d.id }, data: { courierMode: false } });
            return this.courierMe(user.id);
        }
        const hubId = dto.hubId ?? d.courierHubId;
        const hub = hubId ? await this.prisma.hub.findUnique({ where: { id: hubId } }) : null;
        if (!hub || !hub.isActive)
            throw new common_1.BadRequestException('Kuryer rejimi uchun Hub tanlang');
        if ((0, geo_1.normRegion)(hub.region) !== (0, geo_1.normRegion)(d.region))
            throw new common_1.BadRequestException(`Siz faoliyat yuritadigan viloyatdagi (${d.region}) Hub'ni tanlang`);
        await this.prisma.driver.update({ where: { id: d.id }, data: { courierMode: true, courierHubId: hub.id } });
        return this.courierMe(user.id);
    }
    async courierMe(userId) {
        const d = await this.prisma.driver.findUniqueOrThrow({ where: { userId }, include: { courierHub: { select: { id: true, name: true, region: true, district: true, address: true } } } });
        const active = await this.prisma.localOrder.count({ where: { courierId: d.id, status: client_1.LocalOrderStatus.DELIVERING } });
        const hubDock = d.courierHubId ? await this.prisma.hub.findUnique({ where: { id: d.courierHubId }, select: { requireDockBooking: true, _count: { select: { docks: { where: { isActive: true } } } } } }) : null;
        const appts = d.courierHubId ? await this.prisma.dockAppointment.findMany({ where: { bookedById: userId, hubId: d.courierHubId, purpose: 'PICKUP', status: { in: ['BOOKED', 'ARRIVED'] }, endsAt: { gt: new Date() } }, orderBy: { startsAt: 'asc' }, take: 10, include: { hub: { select: { name: true } }, dock: { select: { number: true, name: true } } } }) : [];
        return { courierMode: d.courierMode, hub: d.courierHub, activeOrders: active, maxActive: exports.MAX_ACTIVE_COURIER_ORDERS, courierFee: this.env.LOCAL_COURIER_FEE, requireDock: !!hubDock?.requireDockBooking, dockCount: hubDock?._count.docks ?? 0, appointments: appts.map((a) => this.docks.brief(a)) };
    }
    async courierAvailable(user) {
        const d = await this.prisma.driver.findUniqueOrThrow({ where: { id: this.driver(user).id } });
        if (!d.courierMode || !d.courierHubId)
            return [];
        const rows = await this.prisma.localOrder.findMany({ where: { hubId: d.courierHubId, status: client_1.LocalOrderStatus.PACKING, packedAt: { not: null }, courierId: null }, orderBy: { packedAt: 'asc' }, take: 50, include: ORDER_INCLUDE });
        const groupIds = [...new Set(rows.map((r) => r.deliveryGroupId).filter((x) => !!x))];
        const pending = groupIds.length ? await this.prisma.localOrder.findMany({ where: { deliveryGroupId: { in: groupIds }, OR: [{ status: client_1.LocalOrderStatus.PENDING }, { status: client_1.LocalOrderStatus.PACKING, packedAt: null }] }, select: { deliveryGroupId: true } }) : [];
        const notReady = new Set(pending.map((x) => x.deliveryGroupId));
        const out = [];
        const seen = new Set();
        for (const o of rows) {
            if (!o.deliveryGroupId) {
                out.push({ ...this.shape(o, 'courier-open'), items: [{ id: o.id, productName: o.product.name, quantityKg: Number(o.quantityKg) }] });
                continue;
            }
            if (notReady.has(o.deliveryGroupId) || seen.has(o.deliveryGroupId))
                continue;
            seen.add(o.deliveryGroupId);
            const members = rows.filter((r) => r.deliveryGroupId === o.deliveryGroupId);
            out.push({
                ...this.shape(o, 'courier-open'),
                courierFee: members.reduce((a, m) => a + Number(m.courierFee), 0),
                items: members.map((m) => ({ id: m.id, productName: m.product.name, quantityKg: Number(m.quantityKg) })),
            });
        }
        return out;
    }
    async courierMine(user, q) {
        const rows = await this.prisma.localOrder.findMany({ where: { courierId: this.driver(user).id, ...(q.status && { status: q.status }) }, orderBy: { updatedAt: 'desc' }, take: 100, include: ORDER_INCLUDE });
        return rows.map((o) => this.shape(o, 'courier'));
    }
    async courierAccept(user, id, appointmentId) {
        const d = await this.prisma.driver.findUniqueOrThrow({ where: { id: this.driver(user).id } });
        if (!d.courierMode || !d.courierHubId)
            throw new common_1.ForbiddenException("Avval «Shahar ichi kuryeri» rejimini yoqing");
        const memberIds = await this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw `SELECT pg_advisory_xact_lock(hashtext(${d.id}))`;
            const [{ n: active }] = await tx.$queryRaw `SELECT COUNT(DISTINCT COALESCE("deliveryGroupId", "id"))::bigint AS n FROM "LocalOrder" WHERE "courierId" = ${d.id} AND "status" = 'DELIVERING'`;
            if (Number(active) >= exports.MAX_ACTIVE_COURIER_ORDERS)
                throw new common_1.ConflictException(`Bir vaqtda ${exports.MAX_ACTIVE_COURIER_ORDERS} tadan ortiq yetkazish ola olmaysiz`);
            const o = await tx.localOrder.findUnique({ where: { id }, select: { hubId: true, deliveryGroupId: true } });
            if (!o || o.hubId !== d.courierHubId)
                throw new common_1.NotFoundException('Buyurtma topilmadi');
            const members = await tx.localOrder.findMany({
                where: o.deliveryGroupId ? { deliveryGroupId: o.deliveryGroupId, status: { in: [client_1.LocalOrderStatus.PENDING, client_1.LocalOrderStatus.PACKING] } } : { id },
                select: { id: true, productId: true, quantityKg: true, hubId: true, status: true, packedAt: true, courierId: true },
            });
            if (!members.length || !members.some((m) => m.id === id))
                throw new common_1.ConflictException('Buyurtma tayyor emas yoki boshqa kuryer olgan');
            if (members.some((m) => m.status !== client_1.LocalOrderStatus.PACKING || !m.packedAt || m.courierId))
                throw new common_1.ConflictException("Shu kuryer bilan olib boriladigan boshqa buyurtmalar hali tayyor emas. Hammasi tayyor bo'lgach oling");
            const apptId = await this.docks.attachPickup(tx, { userId: user.id, hubId: o.hubId, appointmentId, maxOrders: MAX_APPT_ORDERS, addCount: members.length });
            const claimed = await tx.localOrder.updateMany({ where: { id: { in: members.map((m) => m.id) }, status: client_1.LocalOrderStatus.PACKING, packedAt: { not: null }, courierId: null }, data: { courierId: d.id, status: client_1.LocalOrderStatus.DELIVERING, pickedAt: new Date(), pickupApptId: apptId } });
            if (claimed.count !== members.length)
                throw new common_1.ConflictException('Buyurtma tayyor emas yoki boshqa kuryer olgan');
            for (const m of members)
                await (0, hub_stock_1.dispatchStock)(tx, m.hubId, m.productId, m.quantityKg, m.id);
            return members.map((m) => m.id);
        });
        memberIds.forEach((mid) => this.notify.localOrder(mid, 'DELIVERING'));
        return this.get(user, id);
    }
    async deliveringGroup(id, groupId, courierId) {
        if (!groupId)
            return [id];
        const rows = await this.prisma.localOrder.findMany({ where: { deliveryGroupId: groupId, status: client_1.LocalOrderStatus.DELIVERING, ...(courierId && { courierId }) }, select: { id: true } });
        return rows.map((r) => r.id);
    }
    async ebolOrder(user, id) {
        const o = await this.prisma.localOrder.findUnique({ where: { id }, select: { courierId: true, status: true, isSigned: true, farmerId: true } });
        if (!o || o.courierId !== this.driver(user).id)
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        if (o.status !== client_1.LocalOrderStatus.DELIVERING)
            throw new common_1.ConflictException("Buyurtma yo'lda emas");
        if (o.isSigned)
            throw new common_1.ConflictException('Buyurtma allaqachon imzolangan');
        const farmer = await this.prisma.farmer.findUniqueOrThrow({ where: { id: o.farmerId }, select: { user: { select: { phone: true } } } });
        return { ...o, farmerPhone: farmer.user.phone };
    }
    async ebolRequest(user, id) {
        const o = await this.ebolOrder(user, id);
        return this.ebol.issue('LOCAL', id, o.farmerPhone);
    }
    async ebolSign(user, id, code) {
        const o = await this.ebolOrder(user, id);
        await this.ebol.verify('LOCAL', id, code);
        await this.prisma.$transaction(async (tx) => {
            const live = await tx.localOrder.findFirst({ where: { id, courierId: this.driver(user).id, status: client_1.LocalOrderStatus.DELIVERING }, select: { id: true } });
            if (!live)
                throw new common_1.ConflictException("Buyurtma holati o'zgargan. Sahifani yangilang");
            await this.ebol.finalize(tx, { kind: 'LOCAL', id, driverId: this.driver(user).id, farmerId: o.farmerId });
        });
        return this.get(user, id);
    }
    async courierDeliver(user, id, code) {
        const o = await this.load(id);
        if (this.viewerOf(user, o) !== 'courier')
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        if (o.status !== client_1.LocalOrderStatus.DELIVERING)
            throw new common_1.ConflictException('Buyurtma yo\'lda emas');
        if (this.ebol.enforced && !o.isSigned)
            throw new common_1.ConflictException("Yetkazishdan oldin e-BOL imzolanishi kerak: fermer kodini kiriting");
        const ids = await this.deliveringGroup(id, o.deliveryGroupId, o.courierId);
        const attempts = Math.max(...(await this.prisma.localOrder.findMany({ where: { id: { in: ids } }, select: { codeAttempts: true } })).map((r) => r.codeAttempts));
        if (attempts >= exports.MAX_CODE_ATTEMPTS)
            throw new common_1.ConflictException("Juda ko'p noto'g'ri urinish. Xaridor yetkazilganini ilovada tasdiqlashi kerak");
        if (!(0, local_pricing_1.codesMatch)(o.deliveryCode, code)) {
            await this.prisma.localOrder.updateMany({ where: { id: { in: ids } }, data: { codeAttempts: { increment: 1 } } });
            throw new common_1.BadRequestException("Topshirish kodi noto'g'ri");
        }
        await this.complete(ids, 'COURIER');
        return this.get(user, id);
    }
    async consumerConfirm(user, id) {
        const o = await this.load(id);
        if (this.viewerOf(user, o) !== 'consumer')
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        if (o.status !== client_1.LocalOrderStatus.DELIVERING)
            throw new common_1.ConflictException("Buyurtma hali yo'lda emas yoki allaqachon yakunlangan");
        await this.complete(await this.deliveringGroup(id, o.deliveryGroupId, o.courierId), 'CONSUMER');
        return this.get(user, id);
    }
    async complete(ids, actor) {
        await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            for (const id of ids) {
                const claimed = await tx.localOrder.updateMany({ where: { id, status: client_1.LocalOrderStatus.DELIVERING }, data: { status: client_1.LocalOrderStatus.COMPLETED, deliveredAt: new Date() } });
                if (claimed.count === 0)
                    throw new common_1.ConflictException("Buyurtma holati o'zgargan. Sahifani yangilang");
                const o = await tx.localOrder.findUniqueOrThrow({ where: { id }, select: { courierId: true } });
                await this.payments.releaseForLocalOrder(tx, id, actor, o.courierId);
            }
        });
        ids.forEach((id) => this.notify.localOrder(id, 'COMPLETED'));
    }
    mergeItems(items) {
        const m = new Map();
        for (const it of items)
            m.set(it.productId, Math.round(((m.get(it.productId) ?? 0) + it.quantityKg) * 100) / 100);
        return [...m.entries()].map(([productId, quantityKg]) => ({ productId, quantityKg })).sort((a, b) => a.productId.localeCompare(b.productId));
    }
    async cartQuote(items) {
        const ok = [];
        const lines = [];
        for (const it of this.mergeItems(items)) {
            try {
                const o = await this.orderable(it.productId, it.quantityKg);
                ok.push({ it, o, hubId: o.hub.id, q: (0, local_pricing_1.localQuote)(this.fees, it.quantityKg, o.price) });
            }
            catch (e) {
                lines.push({ productId: it.productId, quantityKg: it.quantityKg, ok: false, error: e?.response?.message ?? e?.message ?? 'Mahsulot sotib olinmaydi' });
            }
        }
        shareCourierFee(ok);
        const size = new Map();
        ok.forEach((l) => size.set(l.hubId, (size.get(l.hubId) ?? 0) + 1));
        let total = new client_1.Prisma.Decimal(0), product = new client_1.Prisma.Decimal(0);
        for (const { it, o, q } of ok) {
            total = total.add(q.total);
            product = product.add(q.productAmount);
            lines.push({ productId: it.productId, name: o.product.name, quantityKg: it.quantityKg, pricePerKg: Number(o.price), minOrderKg: o.min, availableKg: o.available, hub: { id: o.hub.id, name: o.hub.name, region: o.hub.region }, sharedCourier: (size.get(o.hub.id) ?? 1) > 1, ok: true, ...this.money(q) });
        }
        const hubs = new Set(ok.map((l) => l.hubId));
        const serviceFee = ok.reduce((a, l) => a.add(l.q.serviceFee), new client_1.Prisma.Decimal(0));
        return { lines, itemCount: lines.length, okCount: ok.length, hubCount: hubs.size, deliveryCount: hubs.size, productAmount: Number(product), serviceFee: Number(serviceFee), totalPrice: Number(total), currency: 'UZS' };
    }
    async checkoutBulk(user, dto) {
        const c = (await this.consumer(user));
        if (dto.idempotencyKey) {
            const prior = await this.prisma.localCheckout.findUnique({ where: { consumerId_idempotencyKey: { consumerId: c.id, idempotencyKey: dto.idempotencyKey } }, select: { id: true } });
            if (prior)
                return this.checkoutView(user, prior.id);
        }
        const items = this.mergeItems(dto.items);
        const region = dto.region ?? c.region;
        let checkoutId;
        try {
            checkoutId = await this.prisma.$transaction(async (tx) => {
                const lines = [];
                for (const item of items) {
                    let o;
                    try {
                        o = await this.orderable(item.productId, item.quantityKg, tx);
                    }
                    catch (e) {
                        throw this.lineError(e, item.productId, (await tx.product.findUnique({ where: { id: item.productId }, select: { name: true } }))?.name);
                    }
                    if ((0, geo_1.normRegion)(region) !== (0, geo_1.normRegion)(o.hub.region))
                        throw new common_1.BadRequestException({ message: `«${o.product.name}»: bu Hub faqat ${o.hub.region} bo'yicha yetkazib beradi`, productId: item.productId });
                    lines.push({ item, o, hubId: o.hub.id, q: (0, local_pricing_1.localQuote)(this.fees, item.quantityKg, o.price) });
                }
                shareCourierFee(lines);
                const groups = new Map();
                lines.forEach((l) => { const g = groups.get(l.hubId); if (g)
                    g.n++;
                else
                    groups.set(l.hubId, { id: (0, crypto_1.randomUUID)(), code: String((0, crypto_1.randomInt)(1000, 10000)), n: 1 }); });
                const total = lines.reduce((a, l) => a.add(l.q.total), new client_1.Prisma.Decimal(0));
                const maxPct = this.env.CASHBACK_MAX_SPEND_PERCENT;
                const caps = lines.map((l) => (0, cashback_math_1.maxSpendable)(l.q.serviceFee, l.q.serviceFee, maxPct));
                const wanted = dto.useCashback ? await this.cashback.spendable(tx, user.id, lines.reduce((a, l) => a.add(l.q.serviceFee), new client_1.Prisma.Decimal(0))) : new client_1.Prisma.Decimal(0);
                const shares = (0, cashback_math_1.allocateCashback)(wanted, caps);
                const cbTotal = shares.reduce((a, x) => a.add(x), new client_1.Prisma.Decimal(0));
                const checkout = await tx.localCheckout.create({ data: { consumerId: c.id, idempotencyKey: dto.idempotencyKey ?? null, totalPrice: total, cashbackUsed: cbTotal, itemCount: lines.length } });
                const created = [];
                for (const [li, { item, o, q }] of lines.entries()) {
                    const grp = groups.get(o.hub.id);
                    const order = await tx.localOrder.create({
                        data: {
                            consumerId: c.id, checkoutId: checkout.id, productId: o.product.id, hubId: o.hub.id, farmerId: o.product.farmerId, quantityKg: item.quantityKg, pricePerKg: o.price,
                            productAmount: q.productAmount, hubFee: q.hubFee, courierFee: q.courierFee, serviceFee: q.serviceFee, totalPrice: q.total, cashbackUsed: shares[li],
                            deliveryRegion: o.hub.region, deliveryDistrict: dto.district, deliveryAddress: dto.address, contactPhone: dto.phone ?? user.phone, note: dto.note || null,
                            deliveryCode: grp.n > 1 ? grp.code : String((0, crypto_1.randomInt)(1000, 10000)), deliveryGroupId: grp.n > 1 ? grp.id : null,
                        },
                    });
                    try {
                        await (0, hub_stock_1.reserveStock)(tx, o.hub.id, o.product.id, item.quantityKg, order.id);
                    }
                    catch (e) {
                        throw this.lineError(e, item.productId, o.product.name);
                    }
                    created.push({ order: { id: order.id, farmerId: o.product.farmerId, hubId: o.hub.id }, q, cashback: shares[li] });
                }
                await this.payments.holdForCheckout(tx, checkout.id, created, user.id);
                return checkout.id;
            });
        }
        catch (e) {
            if (dto.idempotencyKey && e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
                const prior = await this.prisma.localCheckout.findUnique({ where: { consumerId_idempotencyKey: { consumerId: c.id, idempotencyKey: dto.idempotencyKey } }, select: { id: true } });
                if (prior)
                    return this.checkoutView(user, prior.id);
            }
            throw e;
        }
        const orders = await this.prisma.localOrder.findMany({ where: { checkoutId }, select: { id: true } });
        orders.forEach((o) => this.notify.localOrder(o.id, 'CREATED'));
        return this.checkoutView(user, checkoutId);
    }
    lineError(e, productId, name) {
        const msg = e?.response?.message ?? e?.message ?? 'Mahsulot sotib olinmaydi';
        const text = Array.isArray(msg) ? msg.join(', ') : String(msg);
        const status = typeof e?.getStatus === 'function' ? e.getStatus() : 409;
        const body = { message: name ? `«${name}»: ${text}` : text, productId };
        return status === 404 ? new common_1.NotFoundException(body) : status === 400 ? new common_1.BadRequestException(body) : new common_1.ConflictException(body);
    }
    async checkoutView(user, id) {
        const c = (await this.consumer(user));
        const co = await this.prisma.localCheckout.findFirst({ where: { id, consumerId: c.id }, include: { orders: { include: ORDER_INCLUDE, orderBy: { createdAt: 'asc' } } } });
        if (!co)
            throw new common_1.NotFoundException('Buyurtma topilmadi');
        const orders = co.orders.map((o) => this.shape(o, 'consumer'));
        const sum = (k) => orders.reduce((a, o) => a + o[k], 0);
        return {
            checkoutId: co.id, createdAt: co.createdAt, itemCount: co.itemCount, totalPrice: Number(co.totalPrice), currency: 'UZS',
            productAmount: sum('productAmount'), hubFee: sum('hubFee'), courierFee: sum('courierFee'), serviceFee: sum('serviceFee'),
            cashbackUsed: Number(co.cashbackUsed), payableTotal: Number(co.totalPrice) - Number(co.cashbackUsed),
            paymentRef: co.providerRef, orders,
        };
    }
};
exports.LocalOrderService = LocalOrderService;
exports.LocalOrderService = LocalOrderService = __decorate([
    (0, common_1.Injectable)(),
    __param(6, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        payment_service_1.PaymentService,
        notification_service_1.NotificationService,
        dock_service_1.DockService,
        cashback_service_1.CashbackService,
        ebol_service_1.EBolService, Object])
], LocalOrderService);
//# sourceMappingURL=local-order.service.js.map