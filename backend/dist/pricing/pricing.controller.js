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
exports.PricingController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const prisma_service_1 = require("../prisma/prisma.service");
const pricing_1 = require("./pricing");
const rates_service_1 = require("../rates/rates.service");
const pricing_service_1 = require("./pricing.service");
let PricingController = class PricingController {
    constructor(pricing, prisma, rates) {
        this.pricing = pricing;
        this.prisma = prisma;
        this.rates = rates;
    }
    roadFee(origin, dest, weight, fuel = 'PROPANE', cargo = 'STANDARD') {
        const w = Number(weight);
        if (!origin || !dest || !(w > 0) || w > 1_000_000)
            throw new common_1.BadRequestException('originRegion, destRegion va weightKg (0 dan katta) kerak');
        if (!pricing_1.FUEL_TYPES.includes(fuel))
            throw new common_1.BadRequestException("fuel: METHANE, PROPANE yoki DIESEL bo'lishi kerak");
        if (!pricing_1.CARGO_CLASSES.includes(cargo))
            throw new common_1.BadRequestException("cargo: STANDARD, FRAGILE yoki REFRIGERATED bo'lishi kerak");
        const q = this.pricing.quote(origin, dest, 0, w);
        return { distanceKm: q.distanceKm, fuel, cargo, ...(0, pricing_1.recommendedRange)(q.deliveryFee, fuel, cargo), formula: this.pricing.formula(q.distanceKm, w, q.deliveryFee) };
    }
    async estimate(user, productId, qty) {
        const q = Number(qty);
        if (!productId || !(q > 0) || q > 9_999_999_999)
            throw new common_1.BadRequestException("productId va quantityKg (0 dan katta) kerak");
        if (!user.market)
            throw new common_1.BadRequestException('Market profili topilmadi');
        const p = await this.prisma.product.findFirst({ where: { id: productId, status: 'ACTIVE' }, select: { pricePerKg: true, deliveryPayer: true, farmer: { select: { region: true } } } });
        if (!p)
            throw new common_1.NotFoundException("E'lon topilmadi yoki hozir faol emas");
        const product = p.pricePerKg.mul(q);
        const quote = this.pricing.quote(p.farmer.region, user.market.region, product, q);
        const fee = quote.deliveryFee.toNumber();
        const market = quote.distanceKm > 0 ? await this.rates.compare(p.farmer.region, user.market.region, fee / quote.distanceKm) : null;
        const net = p.deliveryPayer === 'FARMER' ? product.sub(quote.deliveryFee) : product;
        return { ...(0, pricing_1.paymentBreakdown)({ ...quote, productPrice: net, deliveryPayer: p.deliveryPayer }), formula: this.pricing.formula(quote.distanceKm, q, quote.deliveryFee), marketRate: market, estimated: true };
    }
};
exports.PricingController = PricingController;
__decorate([
    (0, common_1.Get)('road-fee'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.DRIVER, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    __param(0, (0, common_1.Query)('originRegion')),
    __param(1, (0, common_1.Query)('destRegion')),
    __param(2, (0, common_1.Query)('weightKg')),
    __param(3, (0, common_1.Query)('fuel')),
    __param(4, (0, common_1.Query)('cargo')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object, Object]),
    __metadata("design:returntype", void 0)
], PricingController.prototype, "roadFee", null);
__decorate([
    (0, common_1.Get)('estimate'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('productId')),
    __param(2, (0, common_1.Query)('quantityKg')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], PricingController.prototype, "estimate", null);
exports.PricingController = PricingController = __decorate([
    (0, common_1.Controller)('pricing'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [pricing_service_1.PricingService, prisma_service_1.PrismaService, rates_service_1.RatesService])
], PricingController);
//# sourceMappingURL=pricing.controller.js.map