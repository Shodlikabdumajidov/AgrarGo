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
var _a, _b, _c, _d, _e, _f, _g, _h, _j;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreateOfferDto = exports.ListDriverPostsQuery = exports.UpdateDriverPostDto = exports.CreateDriverPostDto = void 0;
const client_1 = require("@prisma/client");
const geo_search_1 = require("../../common/geo-search");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const clean = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const cleanList = ({ value }) => (Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : v)) : value);
const emptyToUndef = ({ value }) => (value === '' || value === null ? undefined : value);
class CreateDriverPostDto {
}
exports.CreateDriverPostDto = CreateDriverPostDto;
__decorate([
    (0, class_validator_1.IsEnum)(client_1.DriverPostStatus, { message: "Holat AVAILABLE yoki ON_ROUTE bo'lishi kerak" }),
    __metadata("design:type", typeof (_a = typeof client_1.DriverPostStatus !== "undefined" && client_1.DriverPostStatus) === "function" ? _a : Object)
], CreateDriverPostDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(client_1.TrailerType, { message: "Tirkama turi noto'g'ri" }),
    __metadata("design:type", typeof (_b = typeof client_1.TrailerType !== "undefined" && client_1.TrailerType) === "function" ? _b : Object)
], CreateDriverPostDto.prototype, "trailerType", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: "Sig'im butun son (kg) bo'lishi kerak" }),
    (0, class_validator_1.Min)(100, { message: "Sig'im kamida 100 kg" }),
    (0, class_validator_1.Max)(60_000),
    __metadata("design:type", Number)
], CreateDriverPostDto.prototype, "capacityKg", void 0);
__decorate([
    (0, class_transformer_1.Transform)(cleanList),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(8, { message: "Yo'nalishlar 8 tadan oshmasligi kerak" }),
    (0, class_validator_1.IsString)({ each: true }),
    (0, class_validator_1.Length)(2, 60, { each: true, message: "Har bir yo'nalish 2-60 belgi bo'lishi kerak" }),
    __metadata("design:type", Array)
], CreateDriverPostDto.prototype, "routes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 60),
    __metadata("design:type", String)
], CreateDriverPostDto.prototype, "workHours", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.LoadMode, { message: "Yuk tashish rejimi FTL yoki LTL bo'lishi kerak" }),
    __metadata("design:type", typeof (_c = typeof client_1.LoadMode !== "undefined" && client_1.LoadMode) === "function" ? _c : Object)
], CreateDriverPostDto.prototype, "loadMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(60_000),
    __metadata("design:type", Number)
], CreateDriverPostDto.prototype, "availableCapacityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-90),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], CreateDriverPostDto.prototype, "lat", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-180),
    (0, class_validator_1.Max)(180),
    __metadata("design:type", Number)
], CreateDriverPostDto.prototype, "lng", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80, { message: "Joriy joylashuv 2-80 belgi bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateDriverPostDto.prototype, "currentLocation", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(2880),
    __metadata("design:type", Number)
], CreateDriverPostDto.prototype, "pickupEtaMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], CreateDriverPostDto.prototype, "pricePerKm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 120),
    __metadata("design:type", String)
], CreateDriverPostDto.prototype, "priceNote", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayUnique)(),
    (0, class_validator_1.IsEnum)(client_1.DriverExtra, { each: true, message: "Qo'shimcha xizmat turi noto'g'ri" }),
    __metadata("design:type", Array)
], CreateDriverPostDto.prototype, "extras", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 500),
    __metadata("design:type", String)
], CreateDriverPostDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Date),
    (0, class_validator_1.IsDate)(),
    __metadata("design:type", Date)
], CreateDriverPostDto.prototype, "deliveryEtaAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Date),
    (0, class_validator_1.IsDate)(),
    __metadata("design:type", Date)
], CreateDriverPostDto.prototype, "returnPickupAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateDriverPostDto.prototype, "wantsBackhaul", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateDriverPostDto.prototype, "isActive", void 0);
class UpdateDriverPostDto {
}
exports.UpdateDriverPostDto = UpdateDriverPostDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.DriverPostStatus),
    __metadata("design:type", typeof (_d = typeof client_1.DriverPostStatus !== "undefined" && client_1.DriverPostStatus) === "function" ? _d : Object)
], UpdateDriverPostDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.TrailerType),
    __metadata("design:type", typeof (_e = typeof client_1.TrailerType !== "undefined" && client_1.TrailerType) === "function" ? _e : Object)
], UpdateDriverPostDto.prototype, "trailerType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(100),
    (0, class_validator_1.Max)(60_000),
    __metadata("design:type", Number)
], UpdateDriverPostDto.prototype, "capacityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(cleanList),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(8),
    (0, class_validator_1.IsString)({ each: true }),
    (0, class_validator_1.Length)(2, 60, { each: true }),
    __metadata("design:type", Array)
], UpdateDriverPostDto.prototype, "routes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 60),
    __metadata("design:type", String)
], UpdateDriverPostDto.prototype, "workHours", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80),
    __metadata("design:type", String)
], UpdateDriverPostDto.prototype, "currentLocation", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.LoadMode),
    __metadata("design:type", typeof (_f = typeof client_1.LoadMode !== "undefined" && client_1.LoadMode) === "function" ? _f : Object)
], UpdateDriverPostDto.prototype, "loadMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(60_000),
    __metadata("design:type", Number)
], UpdateDriverPostDto.prototype, "availableCapacityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-90),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], UpdateDriverPostDto.prototype, "lat", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-180),
    (0, class_validator_1.Max)(180),
    __metadata("design:type", Number)
], UpdateDriverPostDto.prototype, "lng", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(2880),
    __metadata("design:type", Number)
], UpdateDriverPostDto.prototype, "pickupEtaMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], UpdateDriverPostDto.prototype, "pricePerKm", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 120),
    __metadata("design:type", String)
], UpdateDriverPostDto.prototype, "priceNote", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayUnique)(),
    (0, class_validator_1.IsEnum)(client_1.DriverExtra, { each: true }),
    __metadata("design:type", Array)
], UpdateDriverPostDto.prototype, "extras", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 500),
    __metadata("design:type", String)
], UpdateDriverPostDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Date),
    (0, class_validator_1.IsDate)(),
    __metadata("design:type", Date)
], UpdateDriverPostDto.prototype, "deliveryEtaAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Date),
    (0, class_validator_1.IsDate)(),
    __metadata("design:type", Date)
], UpdateDriverPostDto.prototype, "returnPickupAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateDriverPostDto.prototype, "wantsBackhaul", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateDriverPostDto.prototype, "isActive", void 0);
class ListDriverPostsQuery extends geo_search_1.RadiusQuery {
}
exports.ListDriverPostsQuery = ListDriverPostsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.LoadMode),
    __metadata("design:type", typeof (_g = typeof client_1.LoadMode !== "undefined" && client_1.LoadMode) === "function" ? _g : Object)
], ListDriverPostsQuery.prototype, "loadMode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 80),
    __metadata("design:type", String)
], ListDriverPostsQuery.prototype, "q", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.DriverPostStatus),
    __metadata("design:type", typeof (_h = typeof client_1.DriverPostStatus !== "undefined" && client_1.DriverPostStatus) === "function" ? _h : Object)
], ListDriverPostsQuery.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.TrailerType),
    __metadata("design:type", typeof (_j = typeof client_1.TrailerType !== "undefined" && client_1.TrailerType) === "function" ? _j : Object)
], ListDriverPostsQuery.prototype, "trailerType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 60),
    __metadata("design:type", String)
], ListDriverPostsQuery.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 120),
    __metadata("design:type", String)
], ListDriverPostsQuery.prototype, "extras", void 0);
class CreateOfferDto {
}
exports.CreateOfferDto = CreateOfferDto;
__decorate([
    (0, class_validator_1.IsUUID)('all', { message: "Yuk identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], CreateOfferDto.prototype, "shipmentId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndef),
    (0, class_transformer_1.Type)(() => Date),
    (0, class_validator_1.IsDate)(),
    __metadata("design:type", Date)
], CreateOfferDto.prototype, "pickupAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], CreateOfferDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateOfferDto.prototype, "acknowledgeRisk", void 0);
//# sourceMappingURL=driver-post.dto.js.map