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
exports.CounterOfferDto = exports.CreateOfferDto = void 0;
const class_validator_1 = require("class-validator");
class CreateOfferDto {
}
exports.CreateOfferDto = CreateOfferDto;
__decorate([
    (0, class_validator_1.IsUUID)(undefined, { message: "E'lon identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], CreateOfferDto.prototype, "productId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Miqdor raqam bo'lishi kerak (kg)" }),
    (0, class_validator_1.IsPositive)({ message: "Miqdor 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateOfferDto.prototype, "quantityKg", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Narx raqam bo'lishi kerak (so'm/kg)" }),
    (0, class_validator_1.IsPositive)({ message: "Narx 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CreateOfferDto.prototype, "pricePerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], CreateOfferDto.prototype, "message", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateOfferDto.prototype, "acknowledgeRisk", void 0);
class CounterOfferDto {
}
exports.CounterOfferDto = CounterOfferDto;
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Narx raqam bo'lishi kerak (so'm/kg)" }),
    (0, class_validator_1.IsPositive)({ message: "Narx 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CounterOfferDto.prototype, "pricePerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Miqdor raqam bo'lishi kerak (kg)" }),
    (0, class_validator_1.IsPositive)({ message: "Miqdor 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], CounterOfferDto.prototype, "quantityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], CounterOfferDto.prototype, "message", void 0);
//# sourceMappingURL=offer.dto.js.map