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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const current_user_decorator_1 = require("../common/current-user.decorator");
const auth_service_1 = require("./auth.service");
const login_dto_1 = require("./dto/login.dto");
const password_dto_1 = require("./dto/password.dto");
const register_driver_dto_1 = require("./dto/register-driver.dto");
const register_farmer_dto_1 = require("./dto/register-farmer.dto");
const register_consumer_dto_1 = require("./dto/register-consumer.dto");
const register_market_dto_1 = require("./dto/register-market.dto");
const throttle_profile_1 = require("../security/throttle-profile");
const jwt_auth_guard_1 = require("./guards/jwt-auth.guard");
const password_service_1 = require("./password/password.service");
const phone_otp_service_1 = require("./password/phone-otp.service");
let AuthController = class AuthController {
    constructor(auth, passwords, phoneOtp) {
        this.auth = auth;
        this.passwords = passwords;
        this.phoneOtp = phoneOtp;
    }
    registerFarmer(dto, ip, userAgent) {
        return this.auth.registerFarmer(dto, { ip, userAgent });
    }
    registerDriver(dto, ip, userAgent) {
        return this.auth.registerDriver(dto, { ip, userAgent });
    }
    registerMarket(dto, ip, userAgent) {
        return this.auth.registerMarket(dto, { ip, userAgent });
    }
    registerConsumer(dto, ip, userAgent) {
        return this.auth.registerConsumer(dto, { ip, userAgent });
    }
    login(dto) {
        return this.auth.login(dto);
    }
    changePassword(user, dto) {
        return this.passwords.changePassword(user.id, dto);
    }
    sendOtp(dto) {
        return dto.purpose === 'REGISTER' ? this.phoneOtp.send(dto.phone) : this.passwords.forgotPassword(dto.phone);
    }
    async verifyOtp(dto) {
        if (dto.purpose === 'REGISTER')
            return this.phoneOtp.verify(dto.phone, dto.code);
        return { verified: true, ...(await this.passwords.verifyResetCode(dto.phone, dto.code)) };
    }
    forgotPassword(dto) {
        return this.passwords.forgotPassword(dto.phone);
    }
    verifyResetCode(dto) {
        return this.passwords.verifyResetCode(dto.phone, dto.code);
    }
    otpLoginSend(dto) {
        return this.passwords.forgotPassword(dto.phone, 'login');
    }
    async otpLogin(dto) {
        await this.passwords.consumeLoginCode(dto.phone, dto.code);
        return this.auth.loginVerifiedPhone(dto.phone);
    }
    resetPassword(dto) {
        return this.passwords.resetPassword(dto.resetToken, dto.newPassword);
    }
    me(user) {
        return user;
    }
};
exports.AuthController = AuthController;
__decorate([
    (0, common_1.Post)('farmer/register'),
    (0, throttle_profile_1.ThrottleProfile)('register'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Ip)()),
    __param(2, (0, common_1.Headers)('user-agent')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [register_farmer_dto_1.RegisterFarmerDto, String, String]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "registerFarmer", null);
__decorate([
    (0, common_1.Post)('driver/register'),
    (0, throttle_profile_1.ThrottleProfile)('register'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Ip)()),
    __param(2, (0, common_1.Headers)('user-agent')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [register_driver_dto_1.RegisterDriverDto, String, String]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "registerDriver", null);
__decorate([
    (0, common_1.Post)('market/register'),
    (0, throttle_profile_1.ThrottleProfile)('register'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Ip)()),
    __param(2, (0, common_1.Headers)('user-agent')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [register_market_dto_1.RegisterMarketDto, String, String]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "registerMarket", null);
__decorate([
    (0, common_1.Post)('consumer/register'),
    (0, throttle_profile_1.ThrottleProfile)('register'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Ip)()),
    __param(2, (0, common_1.Headers)('user-agent')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [register_consumer_dto_1.RegisterConsumerDto, String, String]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "registerConsumer", null);
__decorate([
    (0, common_1.Post)('login'),
    (0, throttle_profile_1.ThrottleProfile)('login'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [login_dto_1.LoginDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "login", null);
__decorate([
    (0, common_1.Post)('change-password'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, throttle_profile_1.ThrottleProfile)('pwchange'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, password_dto_1.ChangePasswordDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "changePassword", null);
__decorate([
    (0, common_1.Post)('send-otp'),
    (0, throttle_profile_1.ThrottleProfile)('forgot'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [password_dto_1.SendOtpDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "sendOtp", null);
__decorate([
    (0, common_1.Post)('verify-otp'),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [password_dto_1.VerifyOtpDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "verifyOtp", null);
__decorate([
    (0, common_1.Post)('forgot-password'),
    (0, throttle_profile_1.ThrottleProfile)('forgot'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [password_dto_1.ForgotPasswordDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "forgotPassword", null);
__decorate([
    (0, common_1.Post)('verify-reset-code'),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [password_dto_1.VerifyResetCodeDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "verifyResetCode", null);
__decorate([
    (0, common_1.Post)('otp/login/send'),
    (0, throttle_profile_1.ThrottleProfile)('forgot'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [password_dto_1.ForgotPasswordDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "otpLoginSend", null);
__decorate([
    (0, common_1.Post)('otp/login'),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [password_dto_1.VerifyResetCodeDto]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "otpLogin", null);
__decorate([
    (0, common_1.Post)('reset-password'),
    (0, throttle_profile_1.ThrottleProfile)('reset'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [password_dto_1.ResetPasswordDto]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "resetPassword", null);
__decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Get)('me'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "me", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)('auth'),
    __metadata("design:paramtypes", [auth_service_1.AuthService, password_service_1.PasswordService, phone_otp_service_1.PhoneOtpService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map