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
exports.ShipmentService = exports.newPin = exports.MAX_ACTIVE_SHIPMENTS = void 0;
const deal_guarantee_1 = require("../deal/deal-guarantee");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const settings_service_1 = require("../settings/settings.service");
const trust_service_1 = require("../trust/trust.service");
const pricing_1 = require("../pricing/pricing");
const pricing_service_1 = require("../pricing/pricing.service");
const notification_service_1 = require("../telegram/notification.service");
const geo_search_1 = require("../common/geo-search");
const geo_1 = require("../trust/geo");
const rates_service_1 = require("../rates/rates.service");
const rates_1 = require("../rates/rates");
const crypto_1 = require("crypto");
const ebol_service_1 = require("../ebol/ebol.service");
const risk_1 = require("../complaint/risk");
const leaderboard_service_1 = require("../leaderboard/leaderboard.service");
const payment_service_1 = require("../payment/payment.service");
const app_env_module_1 = require("../config/app-env.module");
const ltl_1 = require("./ltl");
const trihaul_1 = require("./trihaul");
exports.MAX_ACTIVE_SHIPMENTS = 1;
const ACTIVE = [client_1.ShipmentStatus.LOADING, client_1.ShipmentStatus.IN_TRANSIT];
const SHIPMENT_INCLUDE = {
    events: { orderBy: { createdAt: client_1.Prisma.SortOrder.asc } },
    driver: {
        select: { userId: true, vehicleType: true, plateNumber: true, capacityKg: true, user: { select: { fullName: true, phone: true, penaltyPoints: true } } },
    },
    booking: { select: { id: true, stagedPayment: true, dealStage: true, product: { select: { createdByAgentId: true, managedFarmer: { select: { fullName: true, village: true } } } }, payment: { select: { status: true, amount: true, feeAmount: true, deliveryFee: true, serviceFee: true, distanceKm: true, currency: true, deliveryPayer: true } } } },
    warehouseOrder: { select: { id: true, status: true, payment: { select: { status: true, amount: true, feeAmount: true, deliveryFee: true, serviceFee: true, distanceKm: true, currency: true, deliveryPayer: true } } } },
    farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true, penaltyPoints: true } } } },
    market: { select: { companyName: true, user: { select: { fullName: true, phone: true, penaltyPoints: true } } } },
};
const newPin = () => String((0, crypto_1.randomInt)(1000, 10000));
exports.newPin = newPin;
const MAX_PIN_ATTEMPTS = 5;
let ShipmentService = class ShipmentService {
    constructor(prisma, settings, notify, trust, pricing, rates, ebol, payments, leaderboard, env) {
        this.prisma = prisma;
        this.settings = settings;
        this.notify = notify;
        this.trust = trust;
        this.pricing = pricing;
        this.rates = rates;
        this.ebol = ebol;
        this.payments = payments;
        this.leaderboard = leaderboard;
        this.env = env;
    }
    async listAvailable(driver, query) {
        const radius = (0, geo_search_1.parseRadius)(query);
        let distances;
        let idFilter = {};
        if (radius) {
            const hits = await (0, geo_search_1.idsWithinRadius)(this.prisma, 'Shipment', radius, 'originLat', 'originLng', client_1.Prisma.sql `status = 'OPEN' AND "driverId" IS NULL`);
            distances = new Map(hits.map((h) => [h.id, h.distanceKm]));
            idFilter = { id: { in: hits.map((h) => h.id) } };
        }
        const rows = await this.prisma.shipment.findMany({
            where: {
                status: client_1.ShipmentStatus.OPEN,
                driverId: null,
                ...idFilter,
                ...(query.originRegion && { originRegion: { equals: query.originRegion, mode: 'insensitive' } }),
                ...(query.destRegion && { destRegion: { equals: query.destRegion, mode: 'insensitive' } }),
                ...(query.category && { category: { equals: query.category, mode: 'insensitive' } }),
                ...((query.minKg !== undefined || query.maxKg !== undefined) && { weightKg: { ...(query.minKg !== undefined && { gte: query.minKg }), ...(query.maxKg !== undefined && { lte: query.maxKg }) } }),
            },
            orderBy: { createdAt: 'desc' },
            include: SHIPMENT_INCLUDE,
        });
        if (distances)
            rows.sort((a, b) => distances.get(a.id) - distances.get(b.id));
        const wh = await this.warehouseContact(rows);
        let fit = driver.capacityKg;
        if (driver.id) {
            const ltl = await this.prisma.driverPost.aggregate({ where: { driverId: driver.id, isActive: true, loadMode: 'LTL' }, _max: { availableCapacityKg: true } });
            if (ltl._max.availableCapacityKg !== null)
                fit = new client_1.Prisma.Decimal(ltl._max.availableCapacityKg);
        }
        const out = rows.map((s) => ({ ...this.shape(s, 'driver-open', fit, wh), ...(distances && { distanceKm: distances.get(s.id) }) }));
        return this.withRate(out);
    }
    async listUnassigned() {
        const rows = await this.prisma.shipment.findMany({
            where: { status: client_1.ShipmentStatus.OPEN, driverId: null },
            orderBy: { createdAt: 'desc' },
            take: 200,
            include: SHIPMENT_INCLUDE,
        });
        const wh = await this.warehouseContact(rows);
        return rows.map((r) => this.shape(r, 'staff', undefined, wh));
    }
    async listDisputed() {
        const rows = await this.prisma.shipment.findMany({ where: { disputedAt: { not: null } }, orderBy: { disputedAt: 'desc' }, take: 200, include: SHIPMENT_INCLUDE });
        const wh = await this.warehouseContact(rows);
        return rows.map((r) => this.shape(r, 'staff', undefined, wh));
    }
    async availableDrivers(query) {
        const drivers = await this.prisma.driver.findMany({
            where: {
                user: { isActive: true },
                ...(query.region && { region: { equals: query.region, mode: 'insensitive' } }),
            },
            include: {
                user: { select: { fullName: true, phone: true, penaltyPoints: true } },
                posts: { where: { isActive: true, loadMode: 'LTL' }, select: { availableCapacityKg: true } },
                shipments: { where: { status: { in: ACTIVE } }, select: { id: true, ltlKg: true } },
            },
            orderBy: { createdAt: 'desc' },
            take: 300,
        });
        const trust = await this.trust.summaries(drivers.map((d) => d.userId));
        return drivers.flatMap((d) => {
            const ltlRoom = d.posts.length ? Math.max(...d.posts.map((p) => p.availableCapacityKg)) : null;
            const busy = d.shipments.some((x) => (ltlRoom === null ? true : x.ltlKg === null));
            if (busy)
                return [];
            const room = ltlRoom ?? Number(d.capacityKg);
            if (query.weightKg !== undefined && query.weightKg > room)
                return [];
            return [{
                    id: d.id, userId: d.userId, fullName: d.user.fullName, phone: d.user.phone, penaltyPoints: d.user.penaltyPoints, vehicleType: d.vehicleType, plateNumber: d.plateNumber,
                    capacityKg: Number(d.capacityKg), freeKg: room, region: d.region, trust: trust.get(d.userId) ?? null,
                }];
        });
    }
    async assignDriver(id, driverId, acknowledgeRisk) {
        const driver = await this.prisma.driver.findUnique({ where: { id: driverId }, select: { id: true, userId: true, capacityKg: true, user: { select: { isActive: true, penaltyPoints: true } } } });
        if (!driver || !driver.user.isActive)
            throw new common_1.NotFoundException('Haydovchi topilmadi');
        (0, risk_1.assertRiskAcknowledged)(driver.user.penaltyPoints, acknowledgeRisk);
        await this.prisma.$transaction((tx) => this.acceptTx(tx, driver, id));
        this.notify.shipmentAssigned(id);
        this.notify.driverAssigned(id);
        const row = await this.prisma.shipment.findUniqueOrThrow({ where: { id }, include: SHIPMENT_INCLUDE });
        return this.shape(row, 'staff', undefined, await this.warehouseContact([row]));
    }
    async assignInTx(tx, driverId, id, acknowledgeRisk) {
        const driver = await tx.driver.findUnique({ where: { id: driverId }, select: { id: true, userId: true, capacityKg: true, user: { select: { isActive: true, penaltyPoints: true } } } });
        if (!driver || !driver.user.isActive)
            throw new common_1.NotFoundException('Haydovchi topilmadi');
        (0, risk_1.assertRiskAcknowledged)(driver.user.penaltyPoints, acknowledgeRisk);
        await this.acceptTx(tx, driver, id);
    }
    async openDispute(viewer, id, reason) {
        const s = await this.prisma.shipment.findUnique({ where: { id }, select: { status: true, driverId: true, marketId: true, disputedAt: true, disputeStatus: true } });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        const mine = (viewer.role === client_1.Role.DRIVER && !!viewer.driverId && s.driverId === viewer.driverId) || (viewer.role === client_1.Role.MARKET && !!viewer.marketId && s.marketId === viewer.marketId);
        if (!mine)
            throw new common_1.ForbiddenException("Bu yuk bo'yicha nizo ochish huquqingiz yo'q");
        if (s.status !== client_1.ShipmentStatus.IN_TRANSIT)
            throw new common_1.ConflictException("Nizo faqat yo'ldagi (topshirilayotgan) yuk uchun ochiladi");
        if (s.disputedAt)
            throw new common_1.ConflictException('Bu yuk bo\'yicha nizo allaqachon ochilgan');
        if (s.disputeStatus !== 'NONE')
            throw new common_1.ConflictException("Bu yuk bo'yicha qisman qabul qilish jarayoni ketmoqda");
        await this.prisma.shipment.update({ where: { id }, data: { disputedAt: new Date(), disputeReason: reason.trim(), disputedByRole: viewer.role } });
        return this.reload(id, viewer.role === client_1.Role.DRIVER ? 'driver-own' : 'market');
    }
    async resolveDispute(id) {
        const s = await this.prisma.shipment.findUnique({ where: { id }, select: { disputedAt: true } });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (!s.disputedAt)
            throw new common_1.ConflictException('Bu yuk bo\'yicha ochiq nizo yo\'q');
        await this.prisma.shipment.update({ where: { id }, data: { disputedAt: null, disputeReason: null, disputedByRole: null } });
        return this.reload(id, 'staff');
    }
    async accept(driver, id, acknowledgeRisk) {
        await this.assertPartnersSafe(id, acknowledgeRisk);
        await this.prisma.$transaction((tx) => this.acceptTx(tx, driver, id));
        this.notify.driverAssigned(id);
        return { ...(await this.reload(id, 'driver-own')), ltl: await this.ltlInfo(id) };
    }
    async assertPartnersSafe(shipmentId, acknowledged) {
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { farmer: { select: { user: { select: { penaltyPoints: true } } } }, market: { select: { user: { select: { penaltyPoints: true } } } } } });
        if (s)
            (0, risk_1.assertRiskAcknowledged)(Math.max(s.farmer.user.penaltyPoints, s.market.user.penaltyPoints), acknowledged);
    }
    async acceptTx(tx, driver, id, skipLimit = false) {
        {
            await tx.$executeRaw `SELECT pg_advisory_xact_lock(hashtext(${driver.id}))`;
            const hasLtl = (await tx.driverPost.count({ where: { driverId: driver.id, isActive: true, loadMode: 'LTL' } })) > 0;
            const active = await tx.shipment.count({ where: { driverId: driver.id, status: { in: ACTIVE }, ...(hasLtl && { ltlKg: null }) } });
            if (!skipLimit && active >= exports.MAX_ACTIVE_SHIPMENTS) {
                throw new common_1.ConflictException("Sizda yakunlanmagan yuk bor. Avval uni yetkazib bering yoki qaytarib bering");
            }
            const shipment = await tx.shipment.findUnique({ where: { id } });
            if (!shipment)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (shipment.status !== client_1.ShipmentStatus.OPEN || shipment.driverId) {
                throw new common_1.ConflictException('Bu yuk allaqachon boshqa haydovchiga biriktirilgan');
            }
            const payment = await tx.payment.findFirst({
                where: shipment.bookingId ? { bookingId: shipment.bookingId } : { warehouseOrderId: shipment.warehouseOrderId },
                select: { status: true },
            });
            const dealOk = shipment.bookingId ? (0, deal_guarantee_1.isDepositGuaranteed)(await tx.booking.findUnique({ where: { id: shipment.bookingId }, select: { stagedPayment: true, dealStage: true } })) : false;
            if (payment?.status !== client_1.PaymentStatus.HELD && !dealOk) {
                throw new common_1.ConflictException("Xaridor to'lovi hali kafolatlanmagan. To'lov escrow'ga o'tgandan keyin yukni olish mumkin");
            }
            if (!hasLtl && shipment.weightKg.gt(driver.capacityKg)) {
                throw new common_1.ConflictException(`Yuk og'irligi (${shipment.weightKg} kg) transportingiz sig'imidan (${driver.capacityKg} kg) ko'p`);
            }
            const claimed = await tx.shipment.updateMany({
                where: { id, status: client_1.ShipmentStatus.OPEN, driverId: null },
                data: { driverId: driver.id, status: client_1.ShipmentStatus.LOADING, assignedAt: new Date(), ...(shipment.bookingId && { pickupPin: (0, exports.newPin)(), deliveryPin: (0, exports.newPin)(), pickupPinAttempts: 0, deliveryPinAttempts: 0 }) },
            });
            if (claimed.count === 0)
                throw new common_1.ConflictException('Bu yuk allaqachon boshqa haydovchiga biriktirilgan');
            if (hasLtl)
                await (0, ltl_1.reserveLtl)(tx, driver.id, shipment);
            await tx.shipmentEvent.create({ data: { shipmentId: id, status: client_1.ShipmentStatus.LOADING } });
            if (shipment.warehouseOrderId)
                await tx.warehouseOrder.updateMany({ where: { id: shipment.warehouseOrderId }, data: { driverId: driver.id } });
        }
    }
    async release(driverId, id) {
        await this.prisma.$transaction(async (tx) => {
            const released = await tx.shipment.updateMany({
                where: { id, driverId, status: client_1.ShipmentStatus.LOADING },
                data: { driverId: null, status: client_1.ShipmentStatus.OPEN, assignedAt: null, pickupPin: null, deliveryPin: null },
            });
            if (released.count === 0)
                await this.explainFailure(tx, id, driverId, "Yukni faqat yo'lga chiqishdan oldin qaytarish mumkin");
            await (0, ltl_1.restoreLtl)(tx, id);
            await tx.$executeRaw `UPDATE "Shipment" SET "chainId" = NULL, "chainSeq" = NULL WHERE "chainId" = (SELECT "chainId" FROM "Shipment" WHERE id = ${id}) AND "chainId" IS NOT NULL`;
            await tx.shipmentEvent.create({ data: { shipmentId: id, status: client_1.ShipmentStatus.OPEN } });
            const sh = await tx.shipment.findUnique({ where: { id }, select: { warehouseOrderId: true, bookingId: true } });
            if (sh?.warehouseOrderId)
                await tx.warehouseOrder.updateMany({ where: { id: sh.warehouseOrderId }, data: { driverId: null } });
            if (sh?.bookingId) {
                const bk = await tx.booking.findUnique({ where: { id: sh.bookingId }, select: { stagedPayment: true, dealStage: true } });
                if (bk?.stagedPayment && bk.dealStage)
                    await tx.dealHistory.create({ data: { dealId: sh.bookingId, fromStatus: bk.dealStage, toStatus: bk.dealStage, changedBy: `DRIVER:${driverId}`, actorId: driverId, actorRole: 'DRIVER', note: "Haydovchi yukni qaytardi: yangi haydovchi qidiriladi (bitim bosqichi o'zgarmadi)" } });
            }
        });
        return this.reload(id, 'driver-own');
    }
    async advance(driverId, id) {
        let reached = null;
        await this.prisma.$transaction(async (tx) => {
            const current = await tx.shipment.findFirst({ where: { id, driverId }, select: { disputeStatus: true, status: true, warehouseOrderId: true, chainId: true, chainSeq: true, isSigned: true, pickupPin: true } });
            if (!current)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (current.disputeStatus !== 'NONE')
                throw new common_1.ConflictException("Xaridor yukni qisman qabul qilish so'rovini yuborgan: fermer yoki moderator qaroriga qadar topshirib bo'lmaydi");
            if (this.env.PIN_ENFORCE && current.pickupPin) {
                throw new common_1.ConflictException(current.status === client_1.ShipmentStatus.LOADING ? "Yo'lga chiqish uchun fermer haydovchining PIN-kodini kiritishi kerak" : "Topshirish uchun marketning PIN-kodini kiriting");
            }
            if (this.ebol.enforced && current.status === client_1.ShipmentStatus.LOADING && !current.isSigned)
                throw new common_1.ConflictException("Yo'lga chiqish uchun e-BOL imzolanishi kerak: fermer kodini kiriting");
            if (current.chainId && current.chainSeq === 2 && current.status === client_1.ShipmentStatus.LOADING) {
                const first = await tx.shipment.findFirst({ where: { chainId: current.chainId, chainSeq: 1 }, select: { status: true } });
                if (first && first.status !== client_1.ShipmentStatus.DELIVERED && first.status !== client_1.ShipmentStatus.PARTIALLY_COMPLETED && first.status !== client_1.ShipmentStatus.CANCELLED)
                    throw new common_1.ConflictException("Zanjirli bron: avval birinchi yukni yetkazing");
            }
            if (current.warehouseOrderId && current.status === client_1.ShipmentStatus.LOADING) {
                throw new common_1.ConflictException("Ombor yukini dispetcher yuklab jo'natadi. Yuklash tasdiqlanishini kuting");
            }
            const next = current.status === client_1.ShipmentStatus.LOADING ? client_1.ShipmentStatus.IN_TRANSIT
                : current.status === client_1.ShipmentStatus.IN_TRANSIT ? client_1.ShipmentStatus.DELIVERED
                    : null;
            if (!next) {
                throw new common_1.ConflictException(current.status === client_1.ShipmentStatus.CANCELLED ? 'Bu yuk bekor qilingan' : 'Bu yuk allaqachon yetkazib berilgan');
            }
            const moved = await tx.shipment.updateMany({
                where: { id, driverId, status: current.status },
                data: { status: next, ...(next === client_1.ShipmentStatus.DELIVERED && { deliveredAt: new Date() }) },
            });
            if (moved.count === 0)
                throw new common_1.ConflictException("Yuk holati allaqachon o'zgargan. Sahifani yangilang");
            await tx.shipmentEvent.create({ data: { shipmentId: id, status: next } });
            if (next === client_1.ShipmentStatus.DELIVERED)
                await (0, ltl_1.restoreLtl)(tx, id);
            reached = next;
            if (next === client_1.ShipmentStatus.DELIVERED && current.warehouseOrderId) {
                const done = await tx.warehouseOrder.updateMany({
                    where: { id: current.warehouseOrderId, status: 'DISPATCHED' }, data: { status: 'DELIVERED', deliveredAt: new Date() },
                });
                if (done.count === 0)
                    throw new common_1.ConflictException("Buyurtma holati mos kelmaydi. Dispetcherga murojaat qiling");
            }
        });
        if (reached === client_1.ShipmentStatus.DELIVERED)
            await this.invalidateTrust(id);
        if (reached)
            this.notify.shipmentStatus(id, reached);
        const rewards = reached === client_1.ShipmentStatus.DELIVERED ? await this.leaderboard.recordDelivery(id).catch(() => null) : null;
        return { ...(await this.reload(id, 'driver-own')), ...(rewards && { rewards }) };
    }
    async checkPin(tx, id, kind, given, expected, attempts) {
        const field = kind === 'pickup' ? 'pickupPinAttempts' : 'deliveryPinAttempts';
        if (attempts >= MAX_PIN_ATTEMPTS)
            throw new common_1.ConflictException("PIN-kod ko'p marta noto'g'ri kiritildi va bloklandi. Dispetcherga murojaat qiling");
        if (given !== expected) {
            await tx.shipment.update({ where: { id }, data: { [field]: { increment: 1 } } });
            return false;
        }
        return true;
    }
    async confirmPickup(farmerId, id, pin) {
        const ok = await this.prisma.$transaction(async (tx) => {
            const s = await tx.shipment.findFirst({ where: { id, farmerId }, select: { status: true, pickupPin: true, pickupPinAttempts: true, bookingId: true, driverId: true } });
            if (!s)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (!s.bookingId || !s.pickupPin || !s.driverId)
                throw new common_1.ConflictException("Bu yuk uchun PIN-kod tasdiqlash mavjud emas");
            if (s.status !== client_1.ShipmentStatus.LOADING)
                throw new common_1.ConflictException("PIN-kod faqat yuklanayotgan yuk uchun kiritiladi");
            if (!(await this.checkPin(tx, id, 'pickup', pin, s.pickupPin, s.pickupPinAttempts)))
                return false;
            const moved = await tx.shipment.updateMany({ where: { id, status: client_1.ShipmentStatus.LOADING }, data: { status: client_1.ShipmentStatus.IN_TRANSIT, pickupPinVerifiedAt: new Date() } });
            if (moved.count === 0)
                throw new common_1.ConflictException("Yuk holati allaqachon o'zgargan. Sahifani yangilang");
            await tx.shipmentEvent.create({ data: { shipmentId: id, status: client_1.ShipmentStatus.IN_TRANSIT } });
            return true;
        });
        if (!ok)
            throw new common_1.BadRequestException("PIN-kod noto'g'ri. Haydovchidan 4 xonali kodni qayta so'rang");
        this.notify.shipmentStatus(id, client_1.ShipmentStatus.IN_TRANSIT);
        return this.reload(id, 'farmer');
    }
    async confirmDelivery(driverId, id, pin) {
        const ok = await this.prisma.$transaction(async (tx) => {
            const s = await tx.shipment.findFirst({ where: { id, driverId }, select: { status: true, deliveryPin: true, deliveryPinAttempts: true, bookingId: true, disputedAt: true, disputeStatus: true } });
            if (!s)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (s.disputeStatus !== 'NONE')
                throw new common_1.ConflictException("Xaridor yukni qisman qabul qilish so'rovini yuborgan: fermer yoki moderator qaroriga qadar topshirib bo'lmaydi");
            if (s.disputedAt)
                throw new common_1.ConflictException("Bu yuk bo'yicha nizo ochilgan: dispetcher qaroriga qadar topshirib bo'lmaydi");
            if (!s.bookingId || !s.deliveryPin)
                throw new common_1.ConflictException("Bu yuk uchun PIN-kod tasdiqlash mavjud emas");
            if (s.status !== client_1.ShipmentStatus.IN_TRANSIT)
                throw new common_1.ConflictException("PIN-kod faqat yo'ldagi yuk uchun kiritiladi");
            if (!(await this.checkPin(tx, id, 'delivery', pin, s.deliveryPin, s.deliveryPinAttempts)))
                return false;
            const moved = await tx.shipment.updateMany({ where: { id, driverId, status: client_1.ShipmentStatus.IN_TRANSIT }, data: { status: client_1.ShipmentStatus.DELIVERED, deliveredAt: new Date(), deliveryPinVerifiedAt: new Date() } });
            if (moved.count === 0)
                throw new common_1.ConflictException("Yuk holati allaqachon o'zgargan. Sahifani yangilang");
            await tx.shipmentEvent.create({ data: { shipmentId: id, status: client_1.ShipmentStatus.DELIVERED } });
            await (0, ltl_1.restoreLtl)(tx, id);
            return true;
        });
        if (!ok)
            throw new common_1.BadRequestException("PIN-kod noto'g'ri. Xaridordan 4 xonali kodni qayta so'rang");
        await this.invalidateTrust(id);
        this.notify.shipmentStatus(id, client_1.ShipmentStatus.DELIVERED);
        const bookingId = (await this.prisma.shipment.findUniqueOrThrow({ where: { id }, select: { bookingId: true } })).bookingId;
        const released = await this.payments.releaseOnDelivery(bookingId);
        const rewards = await this.leaderboard.recordDelivery(id).catch(() => null);
        return { ...(await this.reload(id, 'driver-own')), paymentReleased: released, ...(rewards && { rewards }) };
    }
    async arrived(driverId, id) {
        const s = await this.prisma.shipment.findFirst({
            where: { id, driverId }, select: { status: true, isSigned: true, warehouseOrderId: true, pickupPin: true, farmer: { select: { user: { select: { phone: true, telegramChatId: true } } } } },
        });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (this.env.PIN_ENFORCE && s.pickupPin && s.status === client_1.ShipmentStatus.LOADING && !s.warehouseOrderId) {
            this.notify.driverArrived(id);
            return { notified: true, telegramLinked: !!s.farmer.user.telegramChatId, botLink: `https://t.me/${this.env.TELEGRAM_BOT_USERNAME}` };
        }
        this.assertSignable(s);
        return this.ebol.issue('SHIPMENT', id, s.farmer.user.phone);
    }
    async sign(driverId, id, code) {
        const s = await this.prisma.shipment.findFirst({ where: { id, driverId }, select: { status: true, isSigned: true, warehouseOrderId: true } });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        this.assertSignable(s);
        await this.ebol.verify('SHIPMENT', id, code);
        await this.prisma.$transaction(async (tx) => {
            const cur = await tx.shipment.findFirst({ where: { id, driverId }, select: { status: true, farmerId: true, chainId: true, chainSeq: true } });
            if (!cur || cur.status !== client_1.ShipmentStatus.LOADING)
                throw new common_1.ConflictException("Yuk holati o'zgargan. Sahifani yangilang");
            if (cur.chainId && cur.chainSeq === 2) {
                const first = await tx.shipment.findFirst({ where: { chainId: cur.chainId, chainSeq: 1 }, select: { status: true } });
                if (first && first.status !== client_1.ShipmentStatus.DELIVERED && first.status !== client_1.ShipmentStatus.CANCELLED)
                    throw new common_1.ConflictException('Zanjirli bron: avval birinchi yukni yetkazing');
            }
            await this.ebol.finalize(tx, { kind: 'SHIPMENT', id, driverId, farmerId: cur.farmerId });
            const moved = await tx.shipment.updateMany({ where: { id, driverId, status: client_1.ShipmentStatus.LOADING }, data: { status: client_1.ShipmentStatus.IN_TRANSIT } });
            if (moved.count === 0)
                throw new common_1.ConflictException("Yuk holati allaqachon o'zgargan. Sahifani yangilang");
            await tx.shipmentEvent.create({ data: { shipmentId: id, status: client_1.ShipmentStatus.IN_TRANSIT } });
        });
        this.notify.shipmentStatus(id, client_1.ShipmentStatus.IN_TRANSIT);
        return this.reload(id, 'driver-own');
    }
    assertSignable(s) {
        if (s.warehouseOrderId)
            throw new common_1.ConflictException("Ombor yukini dispetcher yuklab jo'natadi: e-BOL talab qilinmaydi");
        if (s.isSigned)
            throw new common_1.ConflictException('Yuk allaqachon imzolangan');
        if (s.status !== client_1.ShipmentStatus.LOADING)
            throw new common_1.ConflictException('e-BOL faqat yuklash bosqichida imzolanadi');
    }
    async listMine(user, query) {
        const statusFilter = query.status ? { status: query.status } : {};
        if (user.role === client_1.Role.DRIVER && user.driver) {
            const rows = await this.prisma.shipment.findMany({
                where: { driverId: user.driver.id, ...statusFilter },
                orderBy: { updatedAt: 'desc' },
                include: SHIPMENT_INCLUDE,
            });
            const wh = await this.warehouseContact(rows);
            return this.withRate(rows.map((s) => this.shape(s, 'driver-own', undefined, wh)));
        }
        if (user.role === client_1.Role.FARMER && user.farmer) {
            const rows = await this.prisma.shipment.findMany({
                where: { farmerId: user.farmer.id, ...statusFilter },
                orderBy: { updatedAt: 'desc' },
                include: SHIPMENT_INCLUDE,
            });
            return this.withTrust(rows.map((s) => this.shape(s, 'farmer', undefined, undefined)));
        }
        if (user.role === client_1.Role.MARKET && user.market) {
            const rows = await this.prisma.shipment.findMany({
                where: { marketId: user.market.id, ...statusFilter },
                orderBy: { updatedAt: 'desc' },
                include: SHIPMENT_INCLUDE,
            });
            const wh = await this.warehouseContact(rows);
            return this.withTrust(rows.map((s) => this.shape(s, 'market', undefined, wh)));
        }
        throw new common_1.ForbiddenException("Bu rol uchun yuklar mavjud emas");
    }
    async invalidateTrust(shipmentId) {
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { farmer: { select: { userId: true } }, market: { select: { userId: true } }, driver: { select: { userId: true } } } });
        if (s)
            this.trust.invalidate(s.farmer.userId, s.market.userId, ...(s.driver ? [s.driver.userId] : []));
    }
    priceOf(s, viewer) {
        const p = s.booking?.payment ?? s.warehouseOrder?.payment;
        if (!p)
            return null;
        const formula = this.pricing.formula(p.distanceKm, s.weightKg, p.deliveryFee);
        const base = { deliveryFee: Number(p.deliveryFee), distanceKm: p.distanceKm, currency: p.currency, formula };
        if (viewer === 'driver-open' || viewer === 'driver-own')
            return base;
        const b = (0, pricing_1.paymentBreakdown)({ productPrice: p.amount, deliveryFee: p.deliveryFee, serviceFee: p.serviceFee, distanceKm: p.distanceKm, currency: p.currency, deliveryPayer: p.deliveryPayer });
        return { ...b, formula, warehouseFee: Number(p.feeAmount), farmerShare: Number(p.amount) - Number(p.feeAmount), driverShare: b.deliveryFee, platformShare: b.serviceFee + Number(p.feeAmount) };
    }
    async withTrust(items) {
        const map = await this.trust.summaries(items.flatMap((i) => (i.driver ? [i.driver.userId] : [])));
        return items.map((i) => (i.driver ? { ...i, driver: { ...i.driver, trust: map.get(i.driver.userId) ?? null } } : i));
    }
    async explainFailure(tx, id, driverId, wrongStateMsg) {
        const s = await tx.shipment.findFirst({ where: { id, driverId }, select: { id: true } });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        throw new common_1.ConflictException(wrongStateMsg);
    }
    async reload(id, viewer) {
        const row = await this.prisma.shipment.findUniqueOrThrow({ where: { id }, include: SHIPMENT_INCLUDE });
        return this.shape(row, viewer, undefined, await this.warehouseContact([row]));
    }
    async warehouseContact(rows) {
        if (!rows.some((r) => r.warehouseOrderId))
            return undefined;
        const st = await this.settings.getPublic();
        return { farmName: `${st.siteName} omborxonasi`, fullName: 'Dispetcher', phone: st.callCenterPhones[0] ?? '' };
    }
    triLoad(s) {
        const fee = Number(s.booking?.payment?.deliveryFee ?? s.warehouseOrder?.payment?.deliveryFee ?? 0);
        return { id: s.id, cargoName: s.cargoName, originRegion: s.originRegion, destRegion: s.destRegion, weightKg: Number(s.weightKg), fee };
    }
    async heldOpenLoads() {
        const rows = await this.prisma.shipment.findMany({ where: { status: client_1.ShipmentStatus.OPEN, driverId: null }, orderBy: { createdAt: 'desc' }, take: 300, include: SHIPMENT_INCLUDE });
        return rows
            .filter((r) => (r.booking?.payment?.status ?? r.warehouseOrder?.payment?.status) === client_1.PaymentStatus.HELD || (0, deal_guarantee_1.isDepositGuaranteed)(r.booking))
            .map((row) => ({ row, tri: this.triLoad(row) }));
    }
    async capacityOf(driver) {
        const ltl = await this.prisma.driverPost.aggregate({ where: { driverId: driver.id, isActive: true, loadMode: 'LTL' }, _max: { availableCapacityKg: true } });
        return ltl._max.availableCapacityKg ?? Number(driver.capacityKg);
    }
    async trihaul(driver, id) {
        const base = await this.prisma.shipment.findFirst({ where: { id, OR: [{ status: client_1.ShipmentStatus.OPEN, driverId: null }, { driverId: driver.id }] }, include: SHIPMENT_INCLUDE });
        if (!base)
            throw new common_1.NotFoundException('Yuk topilmadi');
        const l1 = this.triLoad(base);
        const empty = { eligible: false, directReturn: false, base: l1, options: [] };
        if (base.status === client_1.ShipmentStatus.CANCELLED || base.status === client_1.ShipmentStatus.DELIVERED || base.chainId)
            return empty;
        const pool = (await this.heldOpenLoads()).map((x) => x.tri);
        const r = (0, trihaul_1.triOptions)(l1, pool, await this.capacityOf(driver));
        return { eligible: r.options.length > 0, directReturn: r.directReturn, base: l1, options: r.options };
    }
    async trihaulBatch(driver) {
        const held = await this.heldOpenLoads();
        const pool = held.map((x) => x.tri), cap = await this.capacityOf(driver);
        const items = {};
        for (const l1 of pool.slice(0, 120)) {
            const best = (0, trihaul_1.triOptions)(l1, pool, cap, 1).options[0];
            if (best)
                items[l1.id] = best;
        }
        return { items };
    }
    async acceptChain(driver, firstId, secondId) {
        if (firstId === secondId)
            throw new common_1.BadRequestException('Zanjir uchun ikkita turli yuk kerak');
        const held = await this.heldOpenLoads();
        const l1 = held.find((x) => x.tri.id === firstId)?.tri, l2 = held.find((x) => x.tri.id === secondId)?.tri;
        if (!l1 || !l2)
            throw new common_1.ConflictException("Yuklardan biri allaqachon band yoki to'lovi kafolatlanmagan");
        if ((0, trihaul_1.hasDirectReturn)(l1, held.map((x) => x.tri)) || !(0, trihaul_1.evaluate)(l1, l2))
            throw new common_1.BadRequestException("Bu ikki yuk uchburchak (TriHaul) zanjirini hosil qilmaydi");
        const chainId = (0, crypto_1.randomUUID)();
        await this.prisma.$transaction(async (tx) => {
            await this.acceptTx(tx, driver, firstId);
            await this.acceptTx(tx, driver, secondId, true);
            await tx.shipment.update({ where: { id: firstId }, data: { chainId, chainSeq: 1 } });
            await tx.shipment.update({ where: { id: secondId }, data: { chainId, chainSeq: 2 } });
        });
        const [a, b] = await Promise.all([this.reload(firstId, 'driver-own'), this.reload(secondId, 'driver-own')]);
        return { chainId, first: { ...a, ltl: await this.ltlInfo(firstId) }, second: { ...b, ltl: await this.ltlInfo(secondId) } };
    }
    async withRate(list) {
        const idx = await this.rates.index();
        return list.map((s) => {
            const fee = Number(s.price?.deliveryFee ?? 0), km = Number(s.price?.distanceKm ?? 0);
            return { ...s, marketRate: km > 0 && fee > 0 ? (0, rates_1.compareRate)(idx, fee / km, s.origin.region, s.destination.region) : null };
        });
    }
    async ltlInfo(shipmentId) {
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { ltlKg: true, ltlPost: { select: { id: true, routes: true, maxCapacityKg: true, availableCapacityKg: true } } } });
        if (!s?.ltlPost)
            return null;
        const p = s.ltlPost;
        return { postId: p.id, maxCapacityKg: p.maxCapacityKg, availableCapacityKg: p.availableCapacityKg, usedCapacityKg: p.maxCapacityKg - p.availableCapacityKg, reservedKg: s.ltlKg };
    }
    async ltlSuggestions(driverId, shipmentId) {
        const base = await this.prisma.shipment.findFirst({ where: { id: shipmentId, driverId }, select: { ltlPostId: true, originRegion: true, destRegion: true, originLat: true, originLng: true } });
        if (!base)
            throw new common_1.NotFoundException('Yuk topilmadi');
        const info = await this.ltlInfo(shipmentId);
        if (!info || !base.ltlPostId)
            return { ltl: null, remainingKg: 0, suggestions: [] };
        const remaining = info.availableCapacityKg;
        if (remaining <= 0)
            return { ltl: info, remainingKg: 0, suggestions: [] };
        const open = await this.prisma.shipment.findMany({
            where: { status: client_1.ShipmentStatus.OPEN, driverId: null, id: { not: shipmentId }, destRegion: { equals: base.destRegion, mode: 'insensitive' }, weightKg: { lte: remaining } },
            orderBy: { createdAt: 'desc' }, take: 40, include: SHIPMENT_INCLUDE,
        });
        const near = open.filter((o) => {
            if (o.originRegion.toLowerCase() === base.originRegion.toLowerCase())
                return true;
            return base.originLat != null && base.originLng != null && o.originLat != null && o.originLng != null && (0, geo_1.haversineKm)(base.originLat, base.originLng, o.originLat, o.originLng) <= 80;
        });
        const held = await this.prisma.payment.findMany({
            where: { status: client_1.PaymentStatus.HELD, OR: [{ bookingId: { in: near.map((o) => o.booking?.id).filter((x) => !!x) } }, { warehouseOrderId: { in: near.map((o) => o.warehouseOrderId).filter((x) => !!x) } }] },
            select: { bookingId: true, warehouseOrderId: true },
        });
        const ok = new Set(held.flatMap((h) => [h.bookingId, h.warehouseOrderId]).filter(Boolean));
        near.forEach((o) => { if ((0, deal_guarantee_1.isDepositGuaranteed)(o.booking))
            ok.add(o.booking.id); });
        const list = near.filter((o) => ok.has(o.booking?.id ?? '') || ok.has(o.warehouseOrderId ?? '')).slice(0, 6);
        const wh = await this.warehouseContact(list);
        return { ltl: info, remainingKg: remaining, suggestions: list.map((s) => this.shape(s, 'driver-open', new client_1.Prisma.Decimal(remaining), wh)) };
    }
    shape(s, viewer, capacityKg, wh) {
        const warehouse = !!s.warehouseOrderId;
        const farmer = warehouse && wh ? { farmName: wh.farmName, user: { fullName: wh.fullName, phone: wh.phone } } : s.farmer;
        const market = s.market;
        const full = viewer !== 'driver-open';
        return {
            id: s.id,
            source: warehouse ? 'WAREHOUSE' : 'BOOKING',
            bookingId: s.booking?.id ?? null,
            warehouseOrderId: s.warehouseOrderId,
            warehouseOrderStatus: s.warehouseOrder?.status ?? null,
            status: s.status,
            chainId: s.chainId,
            chainSeq: s.chainSeq,
            urgent: s.urgent,
            cargoName: s.cargoName,
            proxy: s.booking?.product?.createdByAgentId ? { managedFarmer: s.booking.product.managedFarmer ?? null } : null,
            category: s.category,
            weightKg: s.weightKg,
            origin: { region: s.originRegion, district: s.originDistrict, address: full ? s.originAddress : null, lat: s.originLat, lng: s.originLng },
            destination: { region: s.destRegion, district: s.destDistrict, address: full ? s.destAddress : null },
            createdAt: s.createdAt,
            assignedAt: s.assignedAt,
            deliveredAt: s.deliveredAt,
            penalty: { farmer: s.farmer?.user?.penaltyPoints ?? 0, market: s.market?.user?.penaltyPoints ?? 0, driver: s.driver?.user?.penaltyPoints ?? 0 },
            isSigned: s.isSigned,
            dispute: s.disputedAt ? { at: s.disputedAt, reason: s.disputeReason, by: s.disputedByRole } : null,
            partial: s.disputeStatus === 'NONE' ? null : { status: s.disputeStatus, deadlineAt: s.partialDeadlineAt, acceptedQuantity: s.acceptedQuantity, rejectedQuantity: s.rejectedQuantity, reason: s.rejectionReason },
            agreedDeliveryFee: s.agreedDeliveryFee ? Number(s.agreedDeliveryFee) : null,
            pin: s.pickupPin ? {
                enforced: this.env.PIN_ENFORCE,
                pickup: viewer === 'driver-own' || viewer === 'staff' ? s.pickupPin : null,
                delivery: viewer === 'market' || viewer === 'staff' ? s.deliveryPin : null,
                awaiting: s.status === client_1.ShipmentStatus.LOADING ? 'PICKUP' : s.status === client_1.ShipmentStatus.IN_TRANSIT ? 'DELIVERY' : null,
            } : null,
            ebolRequired: this.ebol.enforced && !s.warehouseOrderId,
            events: s.events.map((e) => ({ status: e.status, createdAt: e.createdAt })),
            paymentStatus: s.booking?.payment?.status ?? s.warehouseOrder?.payment?.status ?? null,
            price: this.priceOf(s, viewer),
            ...(viewer === 'driver-open' && capacityKg ? { fitsCapacity: s.weightKg.lte(capacityKg) } : {}),
            farmer: viewer === 'driver-own' || viewer === 'market' || viewer === 'staff'
                ? { farmName: farmer.farmName, fullName: farmer.user.fullName, phone: farmer.user.phone }
                : null,
            market: viewer === 'driver-own' || viewer === 'farmer' || viewer === 'staff'
                ? { companyName: market.companyName, fullName: market.user.fullName, phone: market.user.phone }
                : null,
            driver: (viewer === 'farmer' || viewer === 'market' || viewer === 'staff') && s.driver
                ? {
                    userId: s.driver.userId,
                    penaltyPoints: s.driver.user.penaltyPoints,
                    fullName: s.driver.user.fullName,
                    phone: s.driver.user.phone,
                    vehicleType: s.driver.vehicleType,
                    plateNumber: s.driver.plateNumber,
                }
                : null,
        };
    }
};
exports.ShipmentService = ShipmentService;
exports.ShipmentService = ShipmentService = __decorate([
    (0, common_1.Injectable)(),
    __param(9, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, settings_service_1.SettingsService, notification_service_1.NotificationService, trust_service_1.TrustService, pricing_service_1.PricingService, rates_service_1.RatesService, ebol_service_1.EBolService, payment_service_1.PaymentService, leaderboard_service_1.LeaderboardService, Object])
], ShipmentService);
//# sourceMappingURL=shipment.service.js.map