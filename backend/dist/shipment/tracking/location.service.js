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
exports.LocationService = exports.TRAIL_LIMIT = exports.MAX_PLAUSIBLE_KMH = exports.MAX_AGE_MS = exports.MAX_FUTURE_MS = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const app_env_module_1 = require("../../config/app-env.module");
const prisma_service_1 = require("../../prisma/prisma.service");
const eld_1 = require("./eld");
const geo_1 = require("./geo");
const tracking_store_1 = require("./tracking.store");
exports.MAX_FUTURE_MS = 30_000;
exports.MAX_AGE_MS = 10 * 60_000;
exports.MAX_PLAUSIBLE_KMH = 200;
exports.TRAIL_LIMIT = 200;
const ELD_ROW_CAP = 30_000;
let LocationService = class LocationService {
    constructor(prisma, env, store) {
        this.prisma = prisma;
        this.env = env;
        this.store = store;
    }
    async record(driverId, shipmentId, dto, meta = {}) {
        const source = dto.source ?? client_1.LocationSource.GPS;
        if (source === client_1.LocationSource.SIMULATED && !this.env.LOCATION_ALLOW_SIMULATION) {
            throw new common_1.ForbiddenException("Simulyatsiya (demo) rejimi bu serverda o'chirilgan");
        }
        const now = Date.now();
        const recordedAt = dto.timestamp ? new Date(dto.timestamp) : new Date(now);
        if (Number.isNaN(recordedAt.getTime()))
            throw new common_1.BadRequestException("timestamp noto'g'ri");
        if (recordedAt.getTime() > now + exports.MAX_FUTURE_MS)
            throw new common_1.BadRequestException('timestamp kelajakda bo\'lishi mumkin emas');
        if (recordedAt.getTime() < now - exports.MAX_AGE_MS)
            throw new common_1.BadRequestException('timestamp juda eski (10 daqiqadan ortiq)');
        const shipment = await this.prisma.shipment.findFirst({
            where: { id: shipmentId, driverId },
            select: { status: true, lastLat: true, lastLng: true, lastLocationAt: true, destRegion: true },
        });
        if (!shipment)
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (shipment.status !== client_1.ShipmentStatus.IN_TRANSIT) {
            throw new common_1.ConflictException("Joylashuvni faqat yo'ldagi (YO'LDA) yuk uchun yuborish mumkin");
        }
        if (shipment.lastLat !== null && shipment.lastLng !== null && shipment.lastLocationAt && recordedAt > shipment.lastLocationAt) {
            const hours = Math.max(recordedAt.getTime() - shipment.lastLocationAt.getTime(), 1000) / 3_600_000;
            const km = (0, geo_1.haversineKm)({ lat: shipment.lastLat, lng: shipment.lastLng }, { lat: dto.lat, lng: dto.lng });
            if (km / hours > exports.MAX_PLAUSIBLE_KMH) {
                throw new common_1.UnprocessableEntityException("Joylashuv oldingi nuqtadan juda uzoq: GPS signalini tekshiring");
            }
        }
        try {
            const result = await this.prisma.$transaction(async (tx) => {
                const updated = await tx.shipment.updateMany({
                    where: {
                        id: shipmentId, driverId, status: client_1.ShipmentStatus.IN_TRANSIT,
                        OR: [{ lastLocationAt: null }, { lastLocationAt: { lt: recordedAt } }],
                    },
                    data: {
                        lastLat: dto.lat, lastLng: dto.lng, lastSpeedKmh: dto.speedKmh ?? null,
                        lastLocationAt: recordedAt, lastLocationSource: source,
                    },
                });
                if (updated.count === 0) {
                    const still = await tx.shipment.findFirst({ where: { id: shipmentId, driverId, status: client_1.ShipmentStatus.IN_TRANSIT }, select: { id: true } });
                    if (!still)
                        throw new common_1.ConflictException("Joylashuvni faqat yo'ldagi (YO'LDA) yuk uchun yuborish mumkin");
                }
                await tx.locationLog.create({
                    data: {
                        shipmentId, driverId, lat: dto.lat, lng: dto.lng, speedKmh: dto.speedKmh ?? null,
                        accuracyM: dto.accuracyM ?? null, source, recordedAt,
                    },
                });
                return { accepted: true, latest: updated.count === 1, recordedAt };
            });
            if (result.latest) {
                await this.store.upsertPoint({
                    shipmentId, driverId, destRegion: shipment.destRegion, lat: dto.lat, lng: dto.lng, speedKmh: dto.speedKmh ?? null,
                    heading: meta.heading ?? null, accuracyM: dto.accuracyM ?? null, livePeriod: meta.livePeriod ?? null, source: meta.via ?? 'app', recordedAt,
                }).catch(() => undefined);
            }
            return result;
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
                return { accepted: false, latest: false, recordedAt, reason: 'duplicate' };
            }
            throw e;
        }
    }
    async current(user, shipmentId) {
        const s = await this.prisma.shipment.findFirst({
            where: { id: shipmentId, ...this.ownership(user) },
            select: {
                id: true, status: true, originRegion: true, originDistrict: true, destRegion: true, destDistrict: true,
                lastLat: true, lastLng: true, lastSpeedKmh: true, lastLocationAt: true, lastLocationSource: true,
            },
        });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        const tracking = s.status === client_1.ShipmentStatus.IN_TRANSIT;
        const live = tracking && s.lastLat !== null && s.lastLng !== null && s.lastLocationAt;
        const trail = tracking
            ? (await this.prisma.locationLog.findMany({
                where: { shipmentId },
                orderBy: { recordedAt: 'desc' },
                take: exports.TRAIL_LIMIT,
                select: { lat: true, lng: true, recordedAt: true },
            })).reverse()
            : [];
        return {
            shipmentId: s.id,
            status: s.status,
            tracking,
            route: {
                origin: { region: s.originRegion, district: s.originDistrict, center: (0, geo_1.regionCenter)(s.originRegion) },
                destination: { region: s.destRegion, district: s.destDistrict, center: (0, geo_1.regionCenter)(s.destRegion) },
                approximate: true,
            },
            location: live
                ? {
                    lat: s.lastLat, lng: s.lastLng, speedKmh: s.lastSpeedKmh, recordedAt: s.lastLocationAt,
                    source: s.lastLocationSource,
                }
                : null,
            trail,
            serverTime: new Date(),
            ...(user.role === client_1.Role.DRIVER ? { simulationAllowed: this.env.LOCATION_ALLOW_SIMULATION } : {}),
        };
    }
    ownership(user) {
        if (user.role === client_1.Role.ADMIN)
            return {};
        if (user.role === client_1.Role.DRIVER && user.driver)
            return { driverId: user.driver.id };
        if (user.role === client_1.Role.FARMER && user.farmer)
            return { farmerId: user.farmer.id };
        if (user.role === client_1.Role.MARKET && user.market)
            return { marketId: user.market.id };
        throw new common_1.ForbiddenException("Bu rol uchun joylashuv mavjud emas");
    }
    async eld(driverId, days) {
        const dayMs = 86_400_000;
        const localMidnight = Math.floor((Date.now() + eld_1.TASHKENT_OFFSET_MS) / dayMs) * dayMs - eld_1.TASHKENT_OFFSET_MS;
        const since = new Date(localMidnight - (days - 1) * dayMs);
        const rows = (await this.prisma.locationLog.findMany({
            where: { driverId, recordedAt: { gte: since } },
            orderBy: { recordedAt: 'desc' },
            take: ELD_ROW_CAP,
            select: { shipmentId: true, lat: true, lng: true, recordedAt: true },
        })).reverse();
        const summaries = (0, eld_1.summarizeDays)(rows);
        const active = await this.prisma.shipment.findFirst({
            where: { driverId, status: client_1.ShipmentStatus.IN_TRANSIT },
            select: { id: true, cargoName: true, lastLocationAt: true, lastLocationSource: true },
        });
        return {
            timezone: 'Asia/Tashkent',
            dailyDrivingLimitMinutes: eld_1.DAILY_DRIVING_LIMIT_MIN,
            days: summaries,
            recentStops: summaries.flatMap((d) => d.stops).sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime()).slice(0, 10),
            current: active
                ? { shipmentId: active.id, cargoName: active.cargoName, lastLocationAt: active.lastLocationAt, source: active.lastLocationSource }
                : null,
            truncated: rows.length >= ELD_ROW_CAP,
        };
    }
};
exports.LocationService = LocationService;
exports.LocationService = LocationService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, tracking_store_1.TrackingStore])
], LocationService);
//# sourceMappingURL=location.service.js.map