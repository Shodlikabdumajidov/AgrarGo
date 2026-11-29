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
exports.RatesService = exports.RATE_WINDOWS = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const pricing_service_1 = require("../pricing/pricing.service");
const geo_1 = require("../trust/geo");
const rates_1 = require("./rates");
const CACHE_MS = 10 * 60_000;
exports.RATE_WINDOWS = [30, 60];
let RatesService = class RatesService {
    constructor(prisma, pricing) {
        this.prisma = prisma;
        this.pricing = pricing;
        this.cache = new Map();
    }
    clearCache() { this.cache.clear(); }
    async index(days = 30) {
        const d = days >= 60 ? 60 : 30;
        const hit = this.cache.get(d);
        if (hit && Date.now() - hit.at < CACHE_MS)
            return hit.v;
        const rows = await this.prisma.$queryRaw `
      SELECT s."originRegion" AS origin, s."destRegion" AS dest, SUM(p."deliveryFee")::float AS fee, SUM(p."distanceKm")::float AS km, COUNT(*)::int AS n
      FROM "Shipment" s
      JOIN "Payment" p ON (p."bookingId" = s."bookingId" OR p."warehouseOrderId" = s."warehouseOrderId")
      WHERE s.status = 'DELIVERED' AND s."deliveredAt" >= now() - make_interval(days => ${d}::int)
        AND p.status IN ('HELD', 'RELEASED') AND p."deliveryFee" > 0 AND p."distanceKm" > 0
      GROUP BY 1, 2`;
        const agg = (0, rates_1.aggregateRoutes)(rows);
        const v = { days: d, asOf: new Date().toISOString(), global: agg.global, routes: agg.routes, tariffPerKm: this.pricing.cfg.deliveryPerKm };
        this.cache.set(d, { at: Date.now(), v });
        return v;
    }
    async compareText(routeText, ratePerKm, fallbackRegion, days = 30) {
        const names = (0, geo_1.findRegionNames)(routeText ?? '');
        const [a, b] = names.length >= 2 ? [names[0], names[1]] : [fallbackRegion ?? names[0] ?? null, null];
        return (0, rates_1.compareRate)(await this.index(days), ratePerKm, a, b);
    }
    async compare(origin, dest, ratePerKm, days = 30) {
        return (0, rates_1.compareRate)(await this.index(days), ratePerKm, (0, geo_1.normRegion)(origin), (0, geo_1.normRegion)(dest));
    }
};
exports.RatesService = RatesService;
exports.RatesService = RatesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, pricing_service_1.PricingService])
], RatesService);
//# sourceMappingURL=rates.service.js.map