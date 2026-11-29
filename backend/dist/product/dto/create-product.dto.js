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
exports.CreateProductDto = void 0;
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
class CreateProductDto {
}
exports.CreateProductDto = CreateProductDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: "Mahsulot nomi kamida 2 ta belgidan iborat bo'lishi kerak" }),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateProductDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Kategoriyani kiriting' }),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], CreateProductDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Vazn raqam bo'lishi kerak (kg)" }),
    (0, class_validator_1.IsPositive)({ message: "Vazn 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "quantityKg", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Narx raqam bo'lishi kerak (so'm)" }),
    (0, class_validator_1.IsPositive)({ message: "Narx 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "pricePerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)({}, { message: "O'rim-yig'im sanasi YYYY-MM-DD formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "harvestDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], CreateProductDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.DeliveryPayer, { message: "Yetkazib berish to'lovchisi BUYER yoki FARMER bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "deliveryPayer", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('4', { message: "Dehqon identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "managedFarmerId", void 0);
//# sourceMappingURL=create-product.dto.js.map