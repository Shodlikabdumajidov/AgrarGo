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
exports.RejectAgentDto = exports.SetCommissionDto = exports.VerifyAgentDto = exports.CreateManagedFarmerDto = exports.AgentApplyDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const register_base_dto_1 = require("../auth/dto/register-base.dto");
const escrow_math_1 = require("../payment/escrow-math");
const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
class AgentApplyDto {
}
exports.AgentApplyDto = AgentApplyDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(3, { message: 'Tuman / hududni kiriting' }),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], AgentApplyDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], AgentApplyDto.prototype, "documentInfo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], AgentApplyDto.prototype, "experience", void 0);
class CreateManagedFarmerDto {
}
exports.CreateManagedFarmerDto = CreateManagedFarmerDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(3, { message: "Dehqonning F.I.Sh. ni kiriting" }),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], CreateManagedFarmerDto.prototype, "fullName", void 0);
__decorate([
    (0, class_validator_1.Matches)(register_base_dto_1.UZ_PHONE_REGEX, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateManagedFarmerDto.prototype, "phone", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2, { message: 'Qishloq / mahalla nomini kiriting' }),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], CreateManagedFarmerDto.prototype, "village", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(9, { message: "Karta yoki telefon raqamini kiriting" }),
    (0, class_validator_1.MaxLength)(32),
    __metadata("design:type", String)
], CreateManagedFarmerDto.prototype, "payoutCardOrPhone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['uz', 'ru', 'en']),
    __metadata("design:type", String)
], CreateManagedFarmerDto.prototype, "language", void 0);
class VerifyAgentDto {
}
exports.VerifyAgentDto = VerifyAgentDto;
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 4 }),
    (0, class_validator_1.Min)(escrow_math_1.AGENT_RATE_MIN, { message: "Komissiya ulushi 0.5% dan kam bo'lmasligi kerak" }),
    (0, class_validator_1.Max)(escrow_math_1.AGENT_RATE_MAX, { message: "Komissiya ulushi 5% dan oshmasligi kerak" }),
    __metadata("design:type", Number)
], VerifyAgentDto.prototype, "commissionRate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], VerifyAgentDto.prototype, "region", void 0);
class SetCommissionDto {
}
exports.SetCommissionDto = SetCommissionDto;
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 4 }),
    (0, class_validator_1.Min)(escrow_math_1.AGENT_RATE_MIN, { message: "Komissiya ulushi 0.5% dan kam bo'lmasligi kerak" }),
    (0, class_validator_1.Max)(escrow_math_1.AGENT_RATE_MAX, { message: "Komissiya ulushi 5% dan oshmasligi kerak" }),
    __metadata("design:type", Number)
], SetCommissionDto.prototype, "commissionRate", void 0);
class RejectAgentDto {
}
exports.RejectAgentDto = RejectAgentDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], RejectAgentDto.prototype, "reason", void 0);
//# sourceMappingURL=agent.dto.js.map