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
exports.ListMarketPricesQuery = exports.CreateMarketPriceDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const market_names_1 = require("../market-names");
const clean = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
class CreateMarketPriceDto {
}
exports.CreateMarketPriceDto = CreateMarketPriceDto;
__decorate([
    (0, class_validator_1.IsIn)(market_names_1.MARKET_NAMES, { message: "Bozor nomi ro'yxatdan tanlanishi kerak" }),
    __metadata("design:type", String)
], CreateMarketPriceDto.prototype, "marketName", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80, { message: "Mahsulot nomi 2-80 belgi bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateMarketPriceDto.prototype, "productName", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: "Bugungi narx butun son (so'm) bo'lishi kerak" }),
    (0, class_validator_1.Min)(1, { message: "Narx 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(1_000_000_000),
    __metadata("design:type", Number)
], CreateMarketPriceDto.prototype, "priceToday", void 0);
class ListMarketPricesQuery {
}
exports.ListMarketPricesQuery = ListMarketPricesQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 80),
    __metadata("design:type", String)
], ListMarketPricesQuery.prototype, "q", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 120),
    __metadata("design:type", String)
], ListMarketPricesQuery.prototype, "market", void 0);
//# sourceMappingURL=market-price.dto.js.map