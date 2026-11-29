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
exports.TrackingService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const app_env_module_1 = require("../../config/app-env.module");
const prisma_service_1 = require("../../prisma/prisma.service");
const notification_service_1 = require("../../telegram/notification.service");
const geo_1 = require("./geo");
const location_service_1 = require("./location.service");
const tracking_hub_1 = require("./tracking.hub");
const tracking_math_1 = require("./tracking.math");
const tracking_types_1 = require("./tracking.types");
const SWEEP_INTERVAL_MS = 60_000;
let TrackingService = class TrackingService {
    constructor(prisma, locations, hub, notify, env) {
        this.prisma = prisma;
        this.locations = locations;
        this.hub = hub;
        this.notify = notify;
        this.env = env;
        this.logger = new common_1.Logger('Tracking');
        this.timer = null;
    }
    onModuleInit() {
        if (this.env.NODE_ENV === 'test')
            return;
        this.timer = setInterval(() => { void this.sweep().catch((e) => this.logger.warn(`sweep: ${e.message}`)); }, SWEEP_INTERVAL_MS);
        this.timer.unref?.();
    }
    onModuleDestroy() { if (this.timer)
        clearInterval(this.timer); }
    async ingestTelegram(driverId, p, at) {
        const shipments = await this.prisma.shipment.findMany({ where: { driverId, status: client_1.ShipmentStatus.IN_TRANSIT }, select: { id: true, lastLat: true, lastLng: true, lastLocationAt: true } });
        if (!shipments.length)
            return { shipmentIds: [], reason: 'no_active_shipment', rejected: 0 };
        const ids = [];
        let rejected = 0;
        for (const s of shipments) {
            const speed = (0, tracking_math_1.speedFromPoints)(s.lastLat !== null && s.lastLng !== null && s.lastLocationAt ? { lat: s.lastLat, lng: s.lastLng, at: s.lastLocationAt } : null, { lat: p.latitude, lng: p.longitude, at });
            try {
                const r = await this.locations.record(driverId, s.id, {
                    lat: p.latitude, lng: p.longitude, timestamp: at.toISOString(), speedKmh: speed ?? undefined, accuracyM: p.horizontal_accuracy, source: client_1.LocationSource.GPS,
                }, { heading: p.heading ?? null, livePeriod: p.live_period ?? null, via: 'telegram' });
                if (r.accepted)
                    ids.push(s.id);
                else if (r.reason !== 'duplicate')
                    rejected++;
            }
            catch {
                rejected++;
            }
        }
        return { shipmentIds: ids, rejected, ...(ids.length ? {} : { reason: 'rejected' }) };
    }
    liveBlock(row, destRegion, now) {
        if (!row)
            return { status: 'NONE', signalLost: false, message: null, heading: null, source: null, updatedAt: null, metrics: null };
        const lost = row.status === client_1.TrackingStatus.SIGNAL_LOST || (row.status === client_1.TrackingStatus.LIVE && (0, tracking_math_1.isSignalLost)(row.updatedAt, now, this.env.TRACKING_SIGNAL_LOST_MINUTES));
        const dest = (0, geo_1.regionCenter)(destRegion);
        return {
            status: lost ? 'SIGNAL_LOST' : row.status, signalLost: lost, message: lost ? tracking_types_1.SIGNAL_LOST_MESSAGE : null,
            heading: row.heading, source: row.source === 'telegram' ? 'telegram' : 'app', updatedAt: row.updatedAt.toISOString(),
            metrics: dest && row.status !== client_1.TrackingStatus.ENDED ? (0, tracking_math_1.routeMetrics)({ lat: row.lat, lng: row.lng }, dest, row.speedKmh, now) : null,
        };
    }
    async snapshot(user, shipmentId) {
        const base = await this.locations.current(user, shipmentId);
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { originLat: true, originLng: true, destRegion: true, cargoName: true, weightKg: true, tracking: true } });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        const now = new Date();
        const originPoint = s.originLat !== null && s.originLng !== null ? { lat: s.originLat, lng: s.originLng } : base.route.origin.center;
        return {
            ...base,
            cargo: { name: s.cargoName, weightKg: Number(s.weightKg) },
            route: { ...base.route, originPoint, destinationPoint: base.route.destination.center },
            live: this.liveBlock(s.tracking, s.destRegion, now),
        };
    }
    async activeFor(user) {
        const where = { status: client_1.ShipmentStatus.IN_TRANSIT };
        if (user.role === client_1.Role.DRIVER && user.driver)
            where.driverId = user.driver.id;
        else if (user.role === client_1.Role.FARMER && user.farmer)
            where.farmerId = user.farmer.id;
        else if (user.role === client_1.Role.MARKET && user.market)
            where.marketId = user.market.id;
        else if (user.role !== client_1.Role.ADMIN)
            throw new common_1.ForbiddenException("Bu rol uchun kuzatuv mavjud emas");
        const rows = await this.prisma.shipment.findMany({
            where, orderBy: { updatedAt: 'desc' }, take: 20,
            select: {
                id: true, cargoName: true, weightKg: true, originRegion: true, originDistrict: true, destRegion: true, destDistrict: true, status: true,
                deliveryPin: true, pickupPin: true, bookingId: true, agreedDeliveryFee: true, tracking: true,
                driver: { select: { plateNumber: true, user: { select: { fullName: true } } } },
            },
        });
        const now = new Date();
        return rows.map((r) => ({
            id: r.id, cargoName: r.cargoName, weightKg: Number(r.weightKg), status: r.status,
            origin: { region: r.originRegion, district: r.originDistrict }, destination: { region: r.destRegion, district: r.destDistrict },
            driver: r.driver ? { name: r.driver.user.fullName, plate: r.driver.plateNumber } : null,
            ...(user.role === client_1.Role.MARKET && r.deliveryPin ? { deliveryPin: r.deliveryPin } : {}),
            live: this.liveBlock(r.tracking, r.destRegion, now),
        }));
    }
    async assertAccess(user, shipmentId) {
        const own = user.role === client_1.Role.ADMIN ? {}
            : user.role === client_1.Role.DRIVER && user.driver ? { driverId: user.driver.id }
                : user.role === client_1.Role.FARMER && user.farmer ? { farmerId: user.farmer.id }
                    : user.role === client_1.Role.MARKET && user.market ? { marketId: user.market.id }
                        : null;
        if (!own)
            throw new common_1.ForbiddenException('Bu rol uchun kuzatuv mavjud emas');
        const ok = await this.prisma.shipment.findFirst({ where: { id: shipmentId, ...own }, select: { id: true } });
        if (!ok)
            throw new common_1.NotFoundException('Yuk topilmadi');
    }
    async sweep(now = new Date()) {
        const limit = new Date(now.getTime() - this.env.TRACKING_SIGNAL_LOST_MINUTES * 60_000);
        const stale = await this.prisma.shipmentTracking.findMany({
            where: { status: client_1.TrackingStatus.LIVE, updatedAt: { lte: limit }, shipment: { status: client_1.ShipmentStatus.IN_TRANSIT } }, select: { shipmentId: true, lat: true, lng: true },
        });
        const lost = [];
        for (const r of stale) {
            const c = await this.prisma.shipmentTracking.updateMany({ where: { shipmentId: r.shipmentId, status: client_1.TrackingStatus.LIVE, updatedAt: { lte: limit } }, data: { status: client_1.TrackingStatus.SIGNAL_LOST, lostAt: now } });
            if (c.count !== 1)
                continue;
            lost.push(r.shipmentId);
            this.hub.publish({ type: 'status', shipmentId: r.shipmentId, status: 'SIGNAL_LOST', lat: r.lat, lng: r.lng, message: tracking_types_1.SIGNAL_LOST_MESSAGE });
            this.notify.signalLost(r.shipmentId);
        }
        const done = await this.prisma.shipmentTracking.findMany({ where: { status: { not: client_1.TrackingStatus.ENDED }, shipment: { status: { not: client_1.ShipmentStatus.IN_TRANSIT } } }, select: { shipmentId: true } });
        const ended = [];
        for (const r of done) {
            const c = await this.prisma.shipmentTracking.updateMany({ where: { shipmentId: r.shipmentId, status: { not: client_1.TrackingStatus.ENDED } }, data: { status: client_1.TrackingStatus.ENDED } });
            if (c.count === 1) {
                ended.push(r.shipmentId);
                this.hub.publish({ type: 'status', shipmentId: r.shipmentId, status: 'ENDED', message: 'Yuk yetkazildi' });
            }
        }
        return { lost, ended };
    }
    distanceToDestKm(lat, lng, destRegion) {
        const d = (0, geo_1.regionCenter)(destRegion);
        return d ? Math.round((0, geo_1.haversineKm)({ lat, lng }, d) * 10) / 10 : null;
    }
};
exports.TrackingService = TrackingService;
exports.TrackingService = TrackingService = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        location_service_1.LocationService,
        tracking_hub_1.TrackingHub,
        notification_service_1.NotificationService, Object])
], TrackingService);
//# sourceMappingURL=tracking.service.js.map