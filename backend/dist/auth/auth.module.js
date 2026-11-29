"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModule = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const passport_1 = require("@nestjs/passport");
const app_env_module_1 = require("../config/app-env.module");
const auth_controller_1 = require("./auth.controller");
const telegram_webapp_controller_1 = require("./telegram-webapp.controller");
const auth_service_1 = require("./auth.service");
const password_service_1 = require("./password/password.service");
const phone_otp_service_1 = require("./password/phone-otp.service");
const jwt_strategy_1 = require("./jwt.strategy");
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_1.Module)({
        imports: [
            passport_1.PassportModule,
            jwt_1.JwtModule.registerAsync({
                inject: [app_env_module_1.APP_ENV],
                useFactory: (env) => ({
                    secret: env.JWT_SECRET,
                    signOptions: { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES_IN },
                }),
            }),
        ],
        controllers: [auth_controller_1.AuthController, telegram_webapp_controller_1.TelegramWebAppController],
        providers: [auth_service_1.AuthService, password_service_1.PasswordService, phone_otp_service_1.PhoneOtpService, jwt_strategy_1.JwtStrategy],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map