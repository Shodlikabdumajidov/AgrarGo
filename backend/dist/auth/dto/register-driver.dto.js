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
exports.RegisterDriverDto = exports.normalizePlate = exports.PLATE_REGEX = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const password_policy_1 = require("../password/password-policy");
const register_base_dto_1 = require("./register-base.dto");
exports.PLATE_REGEX = /^\d{2}(?:[A-Z]\d{3}[A-Z]{2}|\d{3}[A-Z]{3})$/;
const normalizePlate = ({ value }) => (typeof value === 'string' ? value.replace(/[\s-]/g, '').toUpperCase() : value);
exports.normalizePlate = normalizePlate;
class RegisterDriverDto {
}
exports.RegisterDriverDto = RegisterDriverDto;
__decorate([
    (0, class_validator_1.Matches)(register_base_dto_1.UZ_PHONE_REGEX, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, password_policy_1.IsStrongPassword)(),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "fullName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "otpToken", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], RegisterDriverDto.prototype, "acceptOffer", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Transport turini kiriting' }),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "vehicleType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(exports.normalizePlate),
    (0, class_validator_1.Matches)(exports.PLATE_REGEX, { message: "Davlat raqami noto'g'ri: faqat KATTA lotin harflari va raqamlar (masalan, 01A777AA yoki 70777AAA)" }),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "plateNumber", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Yuk sig'imi raqam bo'lishi kerak (kg)" }),
    (0, class_validator_1.IsPositive)({ message: "Yuk sig'imi 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], RegisterDriverDto.prototype, "capacityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RegisterDriverDto.prototype, "licenseNumber", void 0);
//# sourceMappingURL=register-driver.dto.js.map