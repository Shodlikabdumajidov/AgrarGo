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
var _a, _b, _c, _d, _e, _f, _g, _h;
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrdersQuery = exports.ItemsQuery = exports.FeedQuery = exports.DispatchDto = exports.CreateOrderDto = exports.ReadingDto = exports.CreateUnitDto = exports.CountDto = exports.SortDto = exports.MoveDto = exports.InspectDto = exports.ReceiveDto = exports.AnnounceItemDto = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const warehouse_policy_1 = require("../warehouse.policy");
const FINITE = { allowNaN: false, allowInfinity: false };
const KG = { ...FINITE, maxDecimalPlaces: 2 };
const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const emptyToUndefined = ({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value);
class AnnounceItemDto {
}
exports.AnnounceItemDto = AnnounceItemDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], AnnounceItemDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsIn)(warehouse_policy_1.WAREHOUSE_CATEGORIES, { message: `category quyidagilardan biri bo'lishi kerak: ${warehouse_policy_1.WAREHOUSE_CATEGORIES.join(', ')}` }),
    __metadata("design:type", String)
], AnnounceItemDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], AnnounceItemDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], AnnounceItemDto.prototype, "declaredWeightKg", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ ...FINITE, maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(1_000_000_000),
    __metadata("design:type", Number)
], AnnounceItemDto.prototype, "pricePerKg", void 0);
class ReceiveDto {
}
exports.ReceiveDto = ReceiveDto;
__decorate([
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], ReceiveDto.prototype, "measuredWeightKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.Matches)(/^[A-Za-z0-9-]{4,64}$/, { message: "rfidTag 4-64 ta harf, raqam yoki '-' bo'lishi kerak" }),
    __metadata("design:type", String)
], ReceiveDto.prototype, "rfidTag", void 0);
class InspectDto {
}
exports.InspectDto = InspectDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], InspectDto.prototype, "accept", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.QualityGrade),
    __metadata("design:type", typeof (_a = typeof client_1.QualityGrade !== "undefined" && client_1.QualityGrade) === "function" ? _a : Object)
], InspectDto.prototype, "grade", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], InspectDto.prototype, "rejectedKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], InspectDto.prototype, "notes", void 0);
class MoveDto {
}
exports.MoveDto = MoveDto;
__decorate([
    (0, class_validator_1.IsIn)(['STORAGE', 'SORTING', 'OUTBOUND']),
    __metadata("design:type", typeof (_b = typeof client_1.WarehouseZone !== "undefined" && client_1.WarehouseZone) === "function" ? _b : Object)
], MoveDto.prototype, "zone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], MoveDto.prototype, "unitId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], MoveDto.prototype, "override", void 0);
class SortDto {
}
exports.SortDto = SortDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.SizeClass),
    __metadata("design:type", typeof (_c = typeof client_1.SizeClass !== "undefined" && client_1.SizeClass) === "function" ? _c : Object)
], SortDto.prototype, "sizeClass", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], SortDto.prototype, "rejectedKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], SortDto.prototype, "packagingType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(1000),
    __metadata("design:type", Number)
], SortDto.prototype, "packageWeightKg", void 0);
class CountDto {
}
exports.CountDto = CountDto;
__decorate([
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], CountDto.prototype, "countedKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], CountDto.prototype, "note", void 0);
class CreateUnitDto {
}
exports.CreateUnitDto = CreateUnitDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CreateUnitDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(client_1.StorageType),
    __metadata("design:type", typeof (_d = typeof client_1.StorageType !== "undefined" && client_1.StorageType) === "function" ? _d : Object)
], CreateUnitDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(10_000_000),
    __metadata("design:type", Number)
], CreateUnitDto.prototype, "capacityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(FINITE),
    (0, class_validator_1.Min)(-30),
    (0, class_validator_1.Max)(40),
    __metadata("design:type", Number)
], CreateUnitDto.prototype, "tempMinC", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(FINITE),
    (0, class_validator_1.Min)(-30),
    (0, class_validator_1.Max)(40),
    __metadata("design:type", Number)
], CreateUnitDto.prototype, "tempMaxC", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(FINITE),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], CreateUnitDto.prototype, "humidityMin", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(FINITE),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], CreateUnitDto.prototype, "humidityMax", void 0);
class ReadingDto {
}
exports.ReadingDto = ReadingDto;
__decorate([
    (0, class_validator_1.IsNumber)(FINITE),
    (0, class_validator_1.Min)(-40),
    (0, class_validator_1.Max)(60),
    __metadata("design:type", Number)
], ReadingDto.prototype, "tempC", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(FINITE),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], ReadingDto.prototype, "humidity", void 0);
class CreateOrderDto {
}
exports.CreateOrderDto = CreateOrderDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "itemId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(KG),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], CreateOrderDto.prototype, "quantityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], CreateOrderDto.prototype, "note", void 0);
class DispatchDto {
}
exports.DispatchDto = DispatchDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], DispatchDto.prototype, "driverId", void 0);
class PageQuery {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(10_000),
    __metadata("design:type", Number)
], PageQuery.prototype, "page", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(50),
    __metadata("design:type", Number)
], PageQuery.prototype, "limit", void 0);
class FeedQuery extends PageQuery {
}
exports.FeedQuery = FeedQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], FeedQuery.prototype, "q", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(30),
    __metadata("design:type", String)
], FeedQuery.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.StorageType),
    __metadata("design:type", typeof (_e = typeof client_1.StorageType !== "undefined" && client_1.StorageType) === "function" ? _e : Object)
], FeedQuery.prototype, "storageType", void 0);
class ItemsQuery extends PageQuery {
}
exports.ItemsQuery = ItemsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], ItemsQuery.prototype, "q", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.WarehouseZone),
    __metadata("design:type", typeof (_f = typeof client_1.WarehouseZone !== "undefined" && client_1.WarehouseZone) === "function" ? _f : Object)
], ItemsQuery.prototype, "zone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.WarehouseItemStatus),
    __metadata("design:type", typeof (_g = typeof client_1.WarehouseItemStatus !== "undefined" && client_1.WarehouseItemStatus) === "function" ? _g : Object)
], ItemsQuery.prototype, "status", void 0);
class OrdersQuery {
}
exports.OrdersQuery = OrdersQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.WarehouseOrderStatus),
    __metadata("design:type", typeof (_h = typeof client_1.WarehouseOrderStatus !== "undefined" && client_1.WarehouseOrderStatus) === "function" ? _h : Object)
], OrdersQuery.prototype, "status", void 0);
//# sourceMappingURL=warehouse.dto.js.map