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
exports.RatesController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const prisma_service_1 = require("../prisma/prisma.service");
const roles_guard_1 = require("../common/roles.guard");
const rates_service_1 = require("./rates.service");
const clean = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
class DaysQuery {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsIn)([30, 60]),
    __metadata("design:type", Number)
], DaysQuery.prototype, "days", void 0);
class RouteCompareQuery extends DaysQuery {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 120),
    __metadata("design:type", String)
], RouteCompareQuery.prototype, "route", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], RouteCompareQuery.prototype, "origin", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], RouteCompareQuery.prototype, "dest", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(10_000_000),
    __metadata("design:type", Number)
], RouteCompareQuery.prototype, "ratePerKm", void 0);
class ProductCompareQuery {
}
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80),
    __metadata("design:type", String)
], ProductCompareQuery.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(1_000_000_000),
    __metadata("design:type", Number)
], ProductCompareQuery.prototype, "pricePerKg", void 0);
let RatesController = class RatesController {
    constructor(rates, prisma) {
        this.rates = rates;
        this.prisma = prisma;
    }
    routes(q) {
        return this.rates.index(q.days);
    }
    async compare(q) {
        const days = q.days ?? 30;
        if (!q.route && !(q.origin && q.dest))
            throw new common_1.BadRequestException('route yoki origin va dest yuboring');
        const cmp = q.origin && q.dest ? await this.rates.compare(q.origin, q.dest, q.ratePerKm, days) : await this.rates.compareText(q.route, q.ratePerKm, null, days);
        return { days, compare: cmp };
    }
    async product(q) {
        const like = `%${q.name.replace(/[\\%_]/g, '\\$&')}%`;
        const rows = await this.prisma.$queryRaw(client_1.Prisma.sql `
      SELECT AVG("priceToday")::float AS avg, COUNT(*)::int AS n FROM (
        SELECT DISTINCT ON ("marketName", lower("productName")) "priceToday"
        FROM "MarketPrice" WHERE "productName" ILIKE ${like}
        ORDER BY "marketName", lower("productName"), "createdAt" DESC) t`);
        const avg = rows[0]?.avg ? Math.round(rows[0].avg) : null;
        const diff = avg && q.pricePerKg ? Math.round(((q.pricePerKg - avg) / avg) * 1000) / 10 : null;
        return { name: q.name, avgPricePerKg: avg, markets: rows[0]?.n ?? 0, pricePerKg: q.pricePerKg ?? null, diffPercent: diff };
    }
};
exports.RatesController = RatesController;
__decorate([
    (0, common_1.Get)('routes'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [DaysQuery]),
    __metadata("design:returntype", void 0)
], RatesController.prototype, "routes", null);
__decorate([
    (0, common_1.Get)('compare'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RouteCompareQuery]),
    __metadata("design:returntype", Promise)
], RatesController.prototype, "compare", null);
__decorate([
    (0, common_1.Get)('product'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [ProductCompareQuery]),
    __metadata("design:returntype", Promise)
], RatesController.prototype, "product", null);
exports.RatesController = RatesController = __decorate([
    (0, common_1.Controller)('rates'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [rates_service_1.RatesService, prisma_service_1.PrismaService])
], RatesController);
//# sourceMappingURL=rates.controller.js.map