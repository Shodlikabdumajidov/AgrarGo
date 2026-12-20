"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarketPriceModule = void 0;
const common_1 = require("@nestjs/common");
const admin_module_1 = require("../admin/admin.module");
const market_price_controller_1 = require("./market-price.controller");
const market_price_public_controller_1 = require("./market-price-public.controller");
const market_price_service_1 = require("./market-price.service");
let MarketPriceModule = class MarketPriceModule {
};
exports.MarketPriceModule = MarketPriceModule;
exports.MarketPriceModule = MarketPriceModule = __decorate([
    (0, common_1.Module)({ imports: [admin_module_1.AdminModule], controllers: [market_price_controller_1.MarketPriceController, market_price_public_controller_1.MarketPricePublicController], providers: [market_price_service_1.MarketPriceService] })
], MarketPriceModule);
//# sourceMappingURL=market-price.module.js.map