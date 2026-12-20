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
exports.MarketPricePublicController = void 0;
const common_1 = require("@nestjs/common");
const market_price_dto_1 = require("./dto/market-price.dto");
const market_price_service_1 = require("./market-price.service");
let MarketPricePublicController = class MarketPricePublicController {
    constructor(prices) {
        this.prices = prices;
    }
    async list(query) {
        const rows = await this.prices.list(query);
        return rows.slice(0, 120).map((r) => ({ id: r.id, marketName: r.marketName, productName: r.productName, priceToday: r.priceToday, priceYesterday: r.priceYesterday, diff: r.diff, changePercent: r.changePercent, trend: r.trend, createdAt: r.createdAt }));
    }
};
exports.MarketPricePublicController = MarketPricePublicController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [market_price_dto_1.ListMarketPricesQuery]),
    __metadata("design:returntype", Promise)
], MarketPricePublicController.prototype, "list", null);
exports.MarketPricePublicController = MarketPricePublicController = __decorate([
    (0, common_1.Controller)('public/market-prices'),
    __metadata("design:paramtypes", [market_price_service_1.MarketPriceService])
], MarketPricePublicController);
//# sourceMappingURL=market-price-public.controller.js.map