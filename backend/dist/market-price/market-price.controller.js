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
exports.MarketPriceController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const client_1 = require("@prisma/client");
const multer_1 = require("multer");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const market_price_dto_1 = require("./dto/market-price.dto");
const market_price_service_1 = require("./market-price.service");
let MarketPriceController = class MarketPriceController {
    constructor(prices) {
        this.prices = prices;
    }
    list(query) {
        return this.prices.list(query);
    }
    markets() {
        return this.prices.markets();
    }
    create(dto, file) {
        return this.prices.create(dto, file);
    }
};
exports.MarketPriceController = MarketPriceController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [market_price_dto_1.ListMarketPricesQuery]),
    __metadata("design:returntype", void 0)
], MarketPriceController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('markets'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], MarketPriceController.prototype, "markets", null);
__decorate([
    (0, common_1.Post)(),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN, client_1.Role.DISPATCHER),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('image', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: market_price_service_1.MAX_PRICE_IMAGE_BYTES, files: 1 } })),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [market_price_dto_1.CreateMarketPriceDto, Object]),
    __metadata("design:returntype", void 0)
], MarketPriceController.prototype, "create", null);
exports.MarketPriceController = MarketPriceController = __decorate([
    (0, common_1.Controller)('market-prices'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [market_price_service_1.MarketPriceService])
], MarketPriceController);
//# sourceMappingURL=market-price.controller.js.map