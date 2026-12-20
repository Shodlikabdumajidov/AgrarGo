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
exports.CallRequestService = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const telegram_api_1 = require("../telegram/telegram-api");
const SOURCE = { site: 'Sayt', tg: 'Telegram Mini App', bot: 'Bot' };
let CallRequestService = class CallRequestService {
    constructor(env, api) {
        this.env = env;
        this.api = api;
        this.logger = new common_1.Logger('CallRequest');
    }
    async create(dto) {
        const ok = { message: "So'rovingiz qabul qilindi! Operator tez orada sizga qo'ng'iroq qilib, e'loningizni joylab beradi." };
        if (dto.website)
            return ok;
        const chat = this.env.ADMIN_REQUESTS_CHAT_ID || this.env.ADMIN_PAYMENTS_CHAT_ID;
        if (!this.api || !chat)
            throw new common_1.ServiceUnavailableException("So'rov qabul qilish hozircha sozlanmagan. Iltimos, operatorga qo'ng'iroq qiling");
        const when = new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent' });
        const html = [
            "📞 <b>Telefon orqali e'lon so'rovi</b>",
            `☎️ Telefon: <b>${(0, telegram_api_1.escapeHtml)(dto.phone)}</b>`,
            `📝 ${(0, telegram_api_1.escapeHtml)(dto.text.trim())}`,
            `🕒 ${(0, telegram_api_1.escapeHtml)(when)}${SOURCE[dto.source ?? ''] ? ` · ${SOURCE[dto.source ?? '']}` : ''}`,
        ].join('\n');
        try {
            await this.api.sendMessage(chat, html);
        }
        catch (e) {
            this.logger.warn(`so'rov yuborilmadi: ${String(e?.message ?? e).slice(0, 160)}`);
            throw new common_1.ServiceUnavailableException("So'rovni yuborib bo'lmadi. Iltimos, operatorga qo'ng'iroq qiling yoki birozdan keyin urinib ko'ring");
        }
        return ok;
    }
};
exports.CallRequestService = CallRequestService;
exports.CallRequestService = CallRequestService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __param(1, (0, common_1.Inject)(telegram_api_1.TELEGRAM_API)),
    __metadata("design:paramtypes", [Object, Object])
], CallRequestService);
//# sourceMappingURL=call-request.service.js.map