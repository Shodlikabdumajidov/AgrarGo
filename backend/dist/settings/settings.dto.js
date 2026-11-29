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
exports.UpdateSettingsDto = exports.LocalizedTextDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const HTTPS_URL = { protocols: ['https'], require_protocol: true, require_tld: true, max_allowed_length: 200 };
const httpsMsg = { message: "Havola https:// bilan boshlanadigan to'g'ri URL bo'lishi kerak" };
class LocalizedTextDto {
}
exports.LocalizedTextDto = LocalizedTextDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], LocalizedTextDto.prototype, "uz", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], LocalizedTextDto.prototype, "ru", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], LocalizedTextDto.prototype, "en", void 0);
class UpdateSettingsDto {
}
exports.UpdateSettingsDto = UpdateSettingsDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], UpdateSettingsDto.prototype, "siteName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(5),
    (0, class_validator_1.Matches)(/^\+?[0-9][0-9 ()-]{6,19}$/, { each: true, message: "Telefon raqam noto'g'ri formatda (masalan, +998 78 140 09 09)" }),
    __metadata("design:type", Array)
], UpdateSettingsDto.prototype, "callCenterPhones", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEmail)({}, { message: "Email manzil noto'g'ri" }),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", Object)
], UpdateSettingsDto.prototype, "supportEmail", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^@?[A-Za-z0-9_]{3,32}$/, { message: "Telegram nomi noto'g'ri (masalan, @agrargobot)" }),
    __metadata("design:type", Object)
], UpdateSettingsDto.prototype, "telegramHandle", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL, httpsMsg),
    __metadata("design:type", Object)
], UpdateSettingsDto.prototype, "telegramUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL, httpsMsg),
    __metadata("design:type", Object)
], UpdateSettingsDto.prototype, "instagramUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL, httpsMsg),
    __metadata("design:type", Object)
], UpdateSettingsDto.prototype, "facebookUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUrl)(HTTPS_URL, httpsMsg),
    __metadata("design:type", Object)
], UpdateSettingsDto.prototype, "youtubeUrl", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => LocalizedTextDto),
    __metadata("design:type", LocalizedTextDto)
], UpdateSettingsDto.prototype, "workingHours", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => LocalizedTextDto),
    __metadata("design:type", LocalizedTextDto)
], UpdateSettingsDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], UpdateSettingsDto.prototype, "warehouseRegion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], UpdateSettingsDto.prototype, "warehouseDistrict", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(150),
    __metadata("design:type", Object)
], UpdateSettingsDto.prototype, "warehouseAddress", void 0);
//# sourceMappingURL=settings.dto.js.map