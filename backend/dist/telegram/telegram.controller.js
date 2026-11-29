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
exports.TelegramWebhookController = exports.TelegramController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const crypto_1 = require("crypto");
const app_env_module_1 = require("../config/app-env.module");
const telegram_bot_service_1 = require("./telegram-bot.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const throttle_profile_1 = require("../security/throttle-profile");
const telegram_service_1 = require("./telegram.service");
let TelegramController = class TelegramController {
    constructor(telegram) {
        this.telegram = telegram;
    }
    status(user) {
        return this.telegram.status(user.id);
    }
    link(user) {
        return this.telegram.createLinkToken(user.id);
    }
    unlink(user) {
        return this.telegram.unlink(user.id);
    }
};
exports.TelegramController = TelegramController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], TelegramController.prototype, "status", null);
__decorate([
    (0, common_1.Post)('link'),
    (0, throttle_profile_1.ThrottleProfile)('telegram'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], TelegramController.prototype, "link", null);
__decorate([
    (0, common_1.Delete)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], TelegramController.prototype, "unlink", null);
exports.TelegramController = TelegramController = __decorate([
    (0, common_1.Controller)('profile/telegram'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [telegram_service_1.TelegramService])
], TelegramController);
let TelegramWebhookController = class TelegramWebhookController {
    constructor(bot, env) {
        this.bot = bot;
        this.env = env;
    }
    async webhook(secret, update) {
        const want = Buffer.from(this.env.TELEGRAM_WEBHOOK_SECRET || '\0');
        const got = Buffer.from(String(secret ?? ''));
        if (!this.env.TELEGRAM_WEBHOOK_URL || want.length !== got.length || !(0, crypto_1.timingSafeEqual)(want, got))
            throw new common_1.ForbiddenException();
        await this.bot.handleUpdate(update).catch(() => undefined);
        return { ok: true };
    }
};
exports.TelegramWebhookController = TelegramWebhookController;
__decorate([
    (0, common_1.Post)('webhook'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Headers)('x-telegram-bot-api-secret-token')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], TelegramWebhookController.prototype, "webhook", null);
exports.TelegramWebhookController = TelegramWebhookController = __decorate([
    (0, common_1.Controller)('telegram'),
    (0, throttler_1.SkipThrottle)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [telegram_bot_service_1.TelegramBotService, Object])
], TelegramWebhookController);
//# sourceMappingURL=telegram.controller.js.map