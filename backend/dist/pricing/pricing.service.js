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
exports.PricingService = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const pricing_1 = require("./pricing");
let PricingService = class PricingService {
    constructor(env) {
        this.cfg = { deliveryBase: env.DELIVERY_BASE_FEE, deliveryPerKm: env.DELIVERY_FEE_PER_KM, deliveryPerTonKm: env.DELIVERY_FEE_PER_TON_KM, servicePercent: env.SERVICE_FEE_PERCENT, serviceCap: env.SERVICE_FEE_CAP };
    }
    formula(distanceKm, weightKg, storedFee) {
        return (0, pricing_1.deliveryFormula)(this.cfg, distanceKm, weightKg, storedFee);
    }
    quote(originRegion, destRegion, productPrice, weightKg) {
        return (0, pricing_1.quote)(this.cfg, originRegion, destRegion, productPrice, weightKg);
    }
};
exports.PricingService = PricingService;
exports.PricingService = PricingService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [Object])
], PricingService);
//# sourceMappingURL=pricing.service.js.map