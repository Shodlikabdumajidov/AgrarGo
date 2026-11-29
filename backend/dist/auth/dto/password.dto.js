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
exports.ResetPasswordDto = exports.VerifyOtpDto = exports.SendOtpDto = exports.OTP_PURPOSES = exports.VerifyResetCodeDto = exports.ForgotPasswordDto = exports.ChangePasswordDto = void 0;
const class_validator_1 = require("class-validator");
const password_policy_1 = require("../password/password-policy");
const otp_1 = require("../password/otp");
const register_base_dto_1 = require("./register-base.dto");
const PHONE_MSG = "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak";
class ChangePasswordDto {
}
exports.ChangePasswordDto = ChangePasswordDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1, { message: 'Joriy parolni kiriting' }),
    (0, class_validator_1.MaxLength)(128),
    __metadata("design:type", String)
], ChangePasswordDto.prototype, "currentPassword", void 0);
__decorate([
    (0, password_policy_1.IsStrongPassword)(),
    __metadata("design:type", String)
], ChangePasswordDto.prototype, "newPassword", void 0);
class ForgotPasswordDto {
}
exports.ForgotPasswordDto = ForgotPasswordDto;
__decorate([
    (0, class_validator_1.Matches)(register_base_dto_1.UZ_PHONE_REGEX, { message: PHONE_MSG }),
    __metadata("design:type", String)
], ForgotPasswordDto.prototype, "phone", void 0);
class VerifyResetCodeDto {
}
exports.VerifyResetCodeDto = VerifyResetCodeDto;
__decorate([
    (0, class_validator_1.Matches)(register_base_dto_1.UZ_PHONE_REGEX, { message: PHONE_MSG }),
    __metadata("design:type", String)
], VerifyResetCodeDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^\d{4,8}$/, { message: "Kod faqat raqamlardan iborat bo'lishi kerak" }),
    __metadata("design:type", String)
], VerifyResetCodeDto.prototype, "code", void 0);
exports.OTP_PURPOSES = ['REGISTER', 'RESET'];
class SendOtpDto {
}
exports.SendOtpDto = SendOtpDto;
__decorate([
    (0, class_validator_1.Matches)(register_base_dto_1.UZ_PHONE_REGEX, { message: PHONE_MSG }),
    __metadata("design:type", String)
], SendOtpDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsIn)(exports.OTP_PURPOSES, { message: 'purpose: REGISTER yoki RESET' }),
    __metadata("design:type", String)
], SendOtpDto.prototype, "purpose", void 0);
class VerifyOtpDto extends SendOtpDto {
}
exports.VerifyOtpDto = VerifyOtpDto;
__decorate([
    (0, class_validator_1.Matches)(/^\d{4,8}$/, { message: "Kod faqat raqamlardan iborat bo'lishi kerak" }),
    __metadata("design:type", String)
], VerifyOtpDto.prototype, "code", void 0);
class ResetPasswordDto {
}
exports.ResetPasswordDto = ResetPasswordDto;
__decorate([
    (0, class_validator_1.Matches)(otp_1.RESET_TOKEN_REGEX, { message: "Tiklash tokeni noto'g'ri" }),
    __metadata("design:type", String)
], ResetPasswordDto.prototype, "resetToken", void 0);
__decorate([
    (0, password_policy_1.IsStrongPassword)(),
    __metadata("design:type", String)
], ResetPasswordDto.prototype, "newPassword", void 0);
//# sourceMappingURL=password.dto.js.map