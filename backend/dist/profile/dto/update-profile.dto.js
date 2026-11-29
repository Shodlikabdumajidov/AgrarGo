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
exports.UpdateMarketProfileDto = exports.UpdateConsumerProfileDto = exports.UpdateDriverProfileDto = exports.UpdateFarmerProfileDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const register_driver_dto_1 = require("../../auth/dto/register-driver.dto");
const blankToNull = ({ value }) => typeof value === 'string' && value.trim() === '' ? null : typeof value === 'string' ? value.trim() : value;
const STIR_MSG = "STIR 9 ta raqamdan iborat bo'lishi kerak";
class BaseProfileDto {
}
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.fullName !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: "Ism kamida 2 ta belgidan iborat bo'lishi kerak" }),
    __metadata("design:type", String)
], BaseProfileDto.prototype, "fullName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(({ value }) => {
        const v = typeof value === 'string' ? value.trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//i, '') : value;
        return v === '' ? null : v;
    }),
    (0, class_validator_1.Matches)(/^[A-Za-z][A-Za-z0-9_]{4,31}$/, { message: "Telegram username 5-32 belgi bo'lsin: lotin harflari, raqam va _ (masalan, agrargo_user)" }),
    __metadata("design:type", Object)
], BaseProfileDto.prototype, "telegramUsername", void 0);
class UpdateFarmerProfileDto extends BaseProfileDto {
}
exports.UpdateFarmerProfileDto = UpdateFarmerProfileDto;
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.farmName !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: "Xo'jalik nomi kamida 2 ta belgi bo'lishi kerak" }),
    __metadata("design:type", String)
], UpdateFarmerProfileDto.prototype, "farmName", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.region !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Viloyatni kiriting' }),
    __metadata("design:type", String)
], UpdateFarmerProfileDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.district !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Tumanni kiriting' }),
    __metadata("design:type", String)
], UpdateFarmerProfileDto.prototype, "district", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(blankToNull),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateFarmerProfileDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Object)
], UpdateFarmerProfileDto.prototype, "latitude", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Object)
], UpdateFarmerProfileDto.prototype, "longitude", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(blankToNull),
    (0, class_validator_1.Matches)(/^\d{9}$/, { message: STIR_MSG }),
    __metadata("design:type", Object)
], UpdateFarmerProfileDto.prototype, "stir", void 0);
class UpdateDriverProfileDto extends BaseProfileDto {
}
exports.UpdateDriverProfileDto = UpdateDriverProfileDto;
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.vehicleType !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Transport turini kiriting' }),
    __metadata("design:type", String)
], UpdateDriverProfileDto.prototype, "vehicleType", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.plateNumber !== undefined),
    (0, class_transformer_1.Transform)(register_driver_dto_1.normalizePlate),
    (0, class_validator_1.Matches)(register_driver_dto_1.PLATE_REGEX, { message: "Davlat raqami noto'g'ri: faqat KATTA lotin harflari va raqamlar (masalan, 01A777AA yoki 70777AAA)" }),
    __metadata("design:type", String)
], UpdateDriverProfileDto.prototype, "plateNumber", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.capacityKg !== undefined),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Yuk sig'imi raqam bo'lishi kerak (kg)" }),
    (0, class_validator_1.IsPositive)({ message: "Yuk sig'imi 0 dan katta bo'lishi kerak" }),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], UpdateDriverProfileDto.prototype, "capacityKg", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.region !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Viloyatni kiriting' }),
    __metadata("design:type", String)
], UpdateDriverProfileDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(blankToNull),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateDriverProfileDto.prototype, "licenseNumber", void 0);
class UpdateConsumerProfileDto extends BaseProfileDto {
}
exports.UpdateConsumerProfileDto = UpdateConsumerProfileDto;
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.region !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Viloyatni kiriting' }),
    __metadata("design:type", String)
], UpdateConsumerProfileDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.district !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Tuman yoki shaharni kiriting' }),
    __metadata("design:type", String)
], UpdateConsumerProfileDto.prototype, "district", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(blankToNull),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateConsumerProfileDto.prototype, "address", void 0);
class UpdateMarketProfileDto extends BaseProfileDto {
}
exports.UpdateMarketProfileDto = UpdateMarketProfileDto;
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.companyName !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Kompaniya nomini kiriting' }),
    __metadata("design:type", String)
], UpdateMarketProfileDto.prototype, "companyName", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.region !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Viloyatni kiriting' }),
    __metadata("design:type", String)
], UpdateMarketProfileDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.district !== undefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Tumanni kiriting' }),
    __metadata("design:type", String)
], UpdateMarketProfileDto.prototype, "district", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(blankToNull),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateMarketProfileDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(blankToNull),
    (0, class_validator_1.Matches)(/^\d{9}$/, { message: STIR_MSG }),
    __metadata("design:type", Object)
], UpdateMarketProfileDto.prototype, "stir", void 0);
//# sourceMappingURL=update-profile.dto.js.map