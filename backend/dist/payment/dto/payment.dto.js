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
exports.PreHarvestDefaultDto = exports.ListPaymentsQuery = exports.RefundPaymentDto = exports.ReleasePaymentDto = exports.InitPaymentDto = void 0;
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
class InitPaymentDto {
}
exports.InitPaymentDto = InitPaymentDto;
__decorate([
    (0, class_validator_1.IsUUID)(undefined, { message: "Bron identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], InitPaymentDto.prototype, "bookingId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], InitPaymentDto.prototype, "useCashback", void 0);
class ReleasePaymentDto {
}
exports.ReleasePaymentDto = ReleasePaymentDto;
__decorate([
    (0, class_validator_1.IsUUID)(undefined, { message: "Bron identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], ReleasePaymentDto.prototype, "bookingId", void 0);
class RefundPaymentDto {
}
exports.RefundPaymentDto = RefundPaymentDto;
__decorate([
    (0, class_validator_1.IsUUID)(undefined, { message: "Bron identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], RefundPaymentDto.prototype, "bookingId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], RefundPaymentDto.prototype, "reason", void 0);
class ListPaymentsQuery {
}
exports.ListPaymentsQuery = ListPaymentsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.PaymentStatus),
    __metadata("design:type", String)
], ListPaymentsQuery.prototype, "status", void 0);
class PreHarvestDefaultDto extends RefundPaymentDto {
}
exports.PreHarvestDefaultDto = PreHarvestDefaultDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PreHarvestDefaultDto.prototype, "forceMajeure", void 0);
//# sourceMappingURL=payment.dto.js.map