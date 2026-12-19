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
exports.TrackingStore = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const geo_1 = require("./geo");
const tracking_math_1 = require("./tracking.math");
const tracking_hub_1 = require("./tracking.hub");
let TrackingStore = class TrackingStore {
    constructor(prisma, hub) {
        this.prisma = prisma;
        this.hub = hub;
    }
    async upsertPoint(p) {
        const prev = await this.prisma.shipmentTracking.findUnique({ where: { shipmentId: p.shipmentId }, select: { status: true, updatedAt: true } });
        if (prev && prev.updatedAt > p.recordedAt)
            return { wasLost: false };
        const data = {
            driverId: p.driverId, lat: p.lat, lng: p.lng, speedKmh: p.speedKmh ?? null, heading: p.heading ?? null, accuracyM: p.accuracyM ?? null,
            livePeriod: p.livePeriod ?? null, source: p.source, status: client_1.TrackingStatus.LIVE, updatedAt: p.recordedAt, lostAt: null,
        };
        await this.prisma.shipmentTracking.upsert({ where: { shipmentId: p.shipmentId }, create: { shipmentId: p.shipmentId, ...data }, update: data });
        const dest = (0, geo_1.regionCenter)(p.destRegion);
        const m = dest ? (0, tracking_math_1.routeMetrics)({ lat: p.lat, lng: p.lng }, dest, p.speedKmh, p.recordedAt) : null;
        const wasLost = prev?.status === client_1.TrackingStatus.SIGNAL_LOST;
        this.hub.publish({
            type: 'location', shipmentId: p.shipmentId, status: 'LIVE', lat: p.lat, lng: p.lng, speedKmh: p.speedKmh ?? null, heading: p.heading ?? null,
            recordedAt: p.recordedAt.toISOString(), source: p.source, ...(m && { remainingKm: m.remainingKm, etaMinutes: m.etaMinutes, etaAt: m.etaAt }),
        });
        return { wasLost };
    }
};
exports.TrackingStore = TrackingStore;
exports.TrackingStore = TrackingStore = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, tracking_hub_1.TrackingHub])
], TrackingStore);
//# sourceMappingURL=tracking.store.js.map