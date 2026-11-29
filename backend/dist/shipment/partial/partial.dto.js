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
exports.ResolveDisputeDto = exports.PartialDisputeDto = exports.PartialPreviewQuery = exports.PartialAcceptDto = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
const bool = ({ value }) => (value === 'true' || value === '1' || value === true ? true : value === 'false' || value === '0' || value === false ? false : value);
class PartialAcceptDto {
}
exports.PartialAcceptDto = PartialAcceptDto;
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }, { message: "Qabul qilingan miqdor raqam bo'lishi kerak (kg)" }),
    (0, class_validator_1.Min)(0, { message: "Qabul qilingan miqdor manfiy bo'lmasligi kerak" }),
    __metadata("design:type", Number)
], PartialAcceptDto.prototype, "acceptedQuantity", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(client_1.RejectionReason, { message: 'Sabab: DAMAGED_IN_TRANSIT, LOW_QUALITY yoki SHORTAGE' }),
    __metadata("design:type", String)
], PartialAcceptDto.prototype, "rejectionReason", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], PartialAcceptDto.prototype, "comment", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.Matches)(/^\d{4}$/, { message: "PIN-kod 4 xonali raqam bo'lishi kerak" }),
    __metadata("design:type", String)
], PartialAcceptDto.prototype, "pin", void 0);
class PartialPreviewQuery {
}
exports.PartialPreviewQuery = PartialPreviewQuery;
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false }),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], PartialPreviewQuery.prototype, "acceptedQuantity", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(client_1.RejectionReason),
    __metadata("design:type", String)
], PartialPreviewQuery.prototype, "rejectionReason", void 0);
class PartialDisputeDto {
}
exports.PartialDisputeDto = PartialDisputeDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 500),
    __metadata("design:type", String)
], PartialDisputeDto.prototype, "note", void 0);
class ResolveDisputeDto {
}
exports.ResolveDisputeDto = ResolveDisputeDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], ResolveDisputeDto.prototype, "farmerPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(bool),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ResolveDisputeDto.prototype, "driverFault", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ResolveDisputeDto.prototype, "note", void 0);
//# sourceMappingURL=partial.dto.js.map