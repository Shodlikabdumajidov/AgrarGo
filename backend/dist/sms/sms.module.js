"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SmsModule = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const telegram_api_1 = require("../telegram/telegram-api");
const telegram_module_1 = require("../telegram/telegram.module");
const sms_provider_1 = require("./sms-provider");
const telegram_sms_provider_1 = require("./telegram-sms-provider");
let SmsModule = class SmsModule {
};
exports.SmsModule = SmsModule;
exports.SmsModule = SmsModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [telegram_module_1.TelegramModule],
        providers: [
            {
                provide: sms_provider_1.SMS_PROVIDER,
                inject: [app_env_module_1.APP_ENV, prisma_service_1.PrismaService, telegram_api_1.TELEGRAM_API],
                useFactory: (env, prisma, api) => env.SMS_PROVIDER === 'telegram' && api ? new telegram_sms_provider_1.TelegramSmsProvider(prisma, api) : new sms_provider_1.SimulatedSmsProvider(env.NODE_ENV !== 'production'),
            },
        ],
        exports: [sms_provider_1.SMS_PROVIDER],
    })
], SmsModule);
//# sourceMappingURL=sms.module.js.map