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
    (0, class_validator_1.IsEnum)(client_1.PackagingKind, { message: "Qadoq turi BAG, CRATE yoki STANDARD_CRATE bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "packagingKind", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "priceBagPerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "priceCratePerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "priceStdCratePerKg", void 0);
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
    (0, class_validator_1.IsIn)(['YASHIK', 'QOP'], { message: "Sotuv birligi YASHIK yoki QOP bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "saleUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(2000),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "unitWeightKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "unitPrice", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], CreateProductDto.prototype, "weightUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(20),
    __metadata("design:type", String)
], CreateProductDto.prototype, "caliberUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.StdQualityGrade, { message: "Nav OLIY (PREMIUM), 1-nav (FIRST) yoki 2-nav (SECOND) bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "qualityGrade", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)({ message: "Kalibr butun son bo'lishi kerak (mm)" }),
    (0, class_validator_1.Min)(10),
    (0, class_validator_1.Max)(300),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "caliberMm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(10),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "defectPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], CreateProductDto.prototype, "recommendedTempC", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.PackagingType, { message: "Qadoq turi noto'g'ri" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "packagingType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)({ message: "Yashiklar soni butun son bo'lishi kerak" }),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "crateCount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Brutto vazn raqam bo'lishi kerak (kg)" }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "grossWeightKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], CreateProductDto.prototype, "scaleCertNumber", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('4', { message: "Dehqon identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "managedFarmerId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateProductDto.prototype, "isPreHarvest", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)({}, { message: "Kutilayotgan hosil sanasi YYYY-MM-DD formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateProductDto.prototype, "expectedHarvestDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)({ message: "Avans foizi butun son bo'lishi kerak" }),
    (0, class_validator_1.Min)(10, { message: "Avans kamida 10% bo'lishi kerak" }),
    (0, class_validator_1.Max)(30, { message: "Avans ko'pi bilan 30% bo'lishi mumkin" }),
    __metadata("design:type", Number)
], CreateProductDto.prototype, "advancePercent", void 0);
//# sourceMappingURL=create-product.dto.js.map