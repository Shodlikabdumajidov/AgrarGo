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
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PackGroupDto = exports.AcceptOrderDto = exports.BulkCheckoutDto = exports.CartQuoteDto = exports.CartItemDto = exports.ListLocalOrdersQuery = exports.CourierModeDto = exports.DeliverDto = exports.DamageReportDto = exports.CancelOrderDto = exports.CreateLocalOrderDto = exports.QuoteQuery = exports.LocalMarketQuery = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const clean = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
class LocalMarketQuery {
}
exports.LocalMarketQuery = LocalMarketQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 60),
    __metadata("design:type", String)
], LocalMarketQuery.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], LocalMarketQuery.prototype, "hubId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 80),
    __metadata("design:type", String)
], LocalMarketQuery.prototype, "q", void 0);
class QuoteQuery {
}
exports.QuoteQuery = QuoteQuery;
__decorate([
    (0, class_validator_1.IsUUID)('all', { message: "Mahsulot identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], QuoteQuery.prototype, "productId", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }, { message: "Miqdor kg da bo'lsin" }),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(100_000),
    __metadata("design:type", Number)
], QuoteQuery.prototype, "quantityKg", void 0);
class CreateLocalOrderDto extends QuoteQuery {
}
exports.CreateLocalOrderDto = CreateLocalOrderDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], CreateLocalOrderDto.prototype, "region", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80, { message: 'Tuman yoki mahallani kiriting' }),
    __metadata("design:type", String)
], CreateLocalOrderDto.prototype, "district", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200, { message: "Yetkazib berish manzilini to'liq kiriting (5-200 belgi)" }),
    __metadata("design:type", String)
], CreateLocalOrderDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\+998\d{9}$/, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateLocalOrderDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], CreateLocalOrderDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateLocalOrderDto.prototype, "useCashback", void 0);
class CancelOrderDto {
}
exports.CancelOrderDto = CancelOrderDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], CancelOrderDto.prototype, "reason", void 0);
class DamageReportDto {
}
exports.DamageReportDto = DamageReportDto;
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: "Qutilar soni butun son bo'lsin" }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], DamageReportDto.prototype, "totalBoxes", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: "Yaroqsiz qutilar soni butun son bo'lsin" }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], DamageReportDto.prototype, "damagedBoxes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], DamageReportDto.prototype, "note", void 0);
class DeliverDto {
}
exports.DeliverDto = DeliverDto;
__decorate([
    (0, class_validator_1.Matches)(/^\d{4}$/, { message: "Topshirish kodi 4 ta raqamdan iborat" }),
    __metadata("design:type", String)
], DeliverDto.prototype, "code", void 0);
class CourierModeDto {
}
exports.CourierModeDto = CourierModeDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CourierModeDto.prototype, "enabled", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], CourierModeDto.prototype, "hubId", void 0);
class ListLocalOrdersQuery {
}
exports.ListLocalOrdersQuery = ListLocalOrdersQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.LocalOrderStatus),
    __metadata("design:type", typeof (_a = typeof client_1.LocalOrderStatus !== "undefined" && client_1.LocalOrderStatus) === "function" ? _a : Object)
], ListLocalOrdersQuery.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], ListLocalOrdersQuery.prototype, "hubId", void 0);
class CartItemDto extends QuoteQuery {
}
exports.CartItemDto = CartItemDto;
class CartQuoteDto {
}
exports.CartQuoteDto = CartQuoteDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1, { message: "Savat bo'sh" }),
    (0, class_validator_1.ArrayMaxSize)(20, { message: "Savatda ko'pi bilan 20 ta mahsulot bo'lishi mumkin" }),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => CartItemDto),
    __metadata("design:type", Array)
], CartQuoteDto.prototype, "items", void 0);
class BulkCheckoutDto extends CartQuoteDto {
}
exports.BulkCheckoutDto = BulkCheckoutDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], BulkCheckoutDto.prototype, "region", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80, { message: 'Tuman yoki mahallani kiriting' }),
    __metadata("design:type", String)
], BulkCheckoutDto.prototype, "district", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200, { message: "Yetkazib berish manzilini to'liq kiriting (5-200 belgi)" }),
    __metadata("design:type", String)
], BulkCheckoutDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\+998\d{9}$/, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], BulkCheckoutDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], BulkCheckoutDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[A-Za-z0-9_-]{8,64}$/, { message: "Idempotentlik kaliti 8-64 belgi (harf, raqam, - va _)" }),
    __metadata("design:type", String)
], BulkCheckoutDto.prototype, "idempotencyKey", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], BulkCheckoutDto.prototype, "useCashback", void 0);
class AcceptOrderDto {
}
exports.AcceptOrderDto = AcceptOrderDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], AcceptOrderDto.prototype, "appointmentId", void 0);
class PackGroupDto {
}
exports.PackGroupDto = PackGroupDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PackGroupDto.prototype, "ready", void 0);
//# sourceMappingURL=local.dto.js.map