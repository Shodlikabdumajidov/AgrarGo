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
exports.AvailableDriversQuery = exports.AssignDriverDto = exports.AcknowledgeRiskDto = exports.AvailableShipmentsFilterQuery = exports.AvailableShipmentsQuery = exports.ListShipmentsQuery = void 0;
const geo_search_1 = require("../../common/geo-search");
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const emptyNumber = ({ value }) => (value === undefined || (typeof value === 'string' && value.trim() === '') ? undefined : Number(value));
const emptyToUndefined = ({ value }) => typeof value === 'string' && value.trim() === '' ? undefined : value;
class ListShipmentsQuery {
}
exports.ListShipmentsQuery = ListShipmentsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.ShipmentStatus),
    __metadata("design:type", typeof (_a = typeof client_1.ShipmentStatus !== "undefined" && client_1.ShipmentStatus) === "function" ? _a : Object)
], ListShipmentsQuery.prototype, "status", void 0);
class AvailableShipmentsQuery extends geo_search_1.RadiusQuery {
}
exports.AvailableShipmentsQuery = AvailableShipmentsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], AvailableShipmentsQuery.prototype, "originRegion", void 0);
class AvailableShipmentsFilterQuery extends AvailableShipmentsQuery {
}
exports.AvailableShipmentsFilterQuery = AvailableShipmentsFilterQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], AvailableShipmentsFilterQuery.prototype, "destRegion", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], AvailableShipmentsFilterQuery.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyNumber),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], AvailableShipmentsFilterQuery.prototype, "minKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyNumber),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], AvailableShipmentsFilterQuery.prototype, "maxKg", void 0);
class AcknowledgeRiskDto {
}
exports.AcknowledgeRiskDto = AcknowledgeRiskDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcknowledgeRiskDto.prototype, "acknowledgeRisk", void 0);
class AssignDriverDto extends AcknowledgeRiskDto {
}
exports.AssignDriverDto = AssignDriverDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], AssignDriverDto.prototype, "driverId", void 0);
class AvailableDriversQuery {
}
exports.AvailableDriversQuery = AvailableDriversQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyNumber),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], AvailableDriversQuery.prototype, "weightKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], AvailableDriversQuery.prototype, "region", void 0);
//# sourceMappingURL=list-shipments.query.js.map