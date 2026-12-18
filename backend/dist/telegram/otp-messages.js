"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.otpMessage = otpMessage;
const telegram_api_1 = require("./telegram-api");
function otpMessage(code, ttlSeconds) {
    return `🔐 <b>AgrarGo tasdiqlash kodi</b>\n\n<code>${(0, telegram_api_1.escapeHtml)(code)}</code>\n\n⏱ ${Math.max(1, Math.round(ttlSeconds / 60))} daqiqa amal qiladi. Kodni hech kimga bermang.`;
}
//# sourceMappingURL=otp-messages.js.map