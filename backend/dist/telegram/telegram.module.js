"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramModule = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const notification_service_1 = require("./notification.service");
const telegram_api_1 = require("./telegram-api");
const telegram_bot_service_1 = require("./telegram-bot.service");
const telegram_controller_1 = require("./telegram.controller");
const telegram_service_1 = require("./telegram.service");
let TelegramModule = class TelegramModule {
};
exports.TelegramModule = TelegramModule;
exports.TelegramModule = TelegramModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        controllers: [telegram_controller_1.TelegramController, telegram_controller_1.TelegramWebhookController],
        providers: [
            { provide: telegram_api_1.TELEGRAM_API, inject: [app_env_module_1.APP_ENV], useFactory: (env) => (env.TELEGRAM_BOT_TOKEN ? new telegram_api_1.HttpTelegramApi(env.TELEGRAM_BOT_TOKEN) : null) },
            telegram_service_1.TelegramService,
            telegram_bot_service_1.TelegramBotService,
            notification_service_1.NotificationService,
        ],
        exports: [notification_service_1.NotificationService, telegram_service_1.TelegramService, telegram_api_1.TELEGRAM_API],
    })
], TelegramModule);
//# sourceMappingURL=telegram.module.js.map