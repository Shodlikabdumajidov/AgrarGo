"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeHtml = exports.HttpTelegramApi = exports.TelegramApiError = exports.TELEGRAM_API = void 0;
exports.TELEGRAM_API = 'TELEGRAM_API_ADAPTER';
class TelegramApiError extends Error {
    constructor(code, description) {
        super(`Telegram API ${code}: ${description}`);
        this.code = code;
        this.description = description;
    }
}
exports.TelegramApiError = TelegramApiError;
class HttpTelegramApi {
    constructor(token, baseUrl = 'https://api.telegram.org') {
        this.token = token;
        this.baseUrl = baseUrl;
    }
    async call(method, body, timeoutMs, signal) {
        const timeout = AbortSignal.timeout(timeoutMs);
        let res;
        try {
            res = await fetch(`${this.baseUrl}/bot${this.token}/${method}`, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(body),
                signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
            });
        }
        catch (e) {
            if (signal?.aborted)
                throw new Error(`Telegram ${method}: to'xtatildi`);
            throw new Error(`Telegram ${method}: tarmoq xatosi`);
        }
        const data = await res.json().catch(() => null);
        if (!data || data.ok !== true)
            throw new TelegramApiError(Number(data?.error_code ?? res.status), String(data?.description ?? 'noma\'lum xato').slice(0, 200));
        return data.result;
    }
    async sendMessage(chatId, html, keyboard) {
        const body = { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true };
        if (keyboard?.length)
            body.reply_markup = { inline_keyboard: keyboard.map((row) => row.map((b) => (b.url ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.callback }))) };
        try {
            await this.call('sendMessage', body, 10_000);
        }
        catch (e) {
            if (e instanceof TelegramApiError && e.code === 429) {
                const wait = Math.min(Number(/retry after (\d+)/i.exec(e.description)?.[1] ?? 1), 5);
                await new Promise((r) => setTimeout(r, wait * 1000));
                await this.call('sendMessage', body, 10_000);
            }
            else
                throw e;
        }
    }
    async answerCallbackQuery(id, text, alert = false) {
        await this.call('answerCallbackQuery', { callback_query_id: id, ...(text && { text: text.slice(0, 200), show_alert: alert }) }, 10_000);
    }
    async clearKeyboard(chatId, messageId) {
        await this.call('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } }, 10_000);
    }
    async setWebhook(url, secret) {
        await this.call('setWebhook', { url, secret_token: secret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: false }, 10_000);
    }
    getUpdates(offset, timeoutSec, signal) {
        return this.call('getUpdates', { offset, timeout: timeoutSec, allowed_updates: ['message', 'callback_query'] }, (timeoutSec + 10) * 1000, signal);
    }
    async deleteWebhook() {
        await this.call('deleteWebhook', { drop_pending_updates: false }, 10_000);
    }
}
exports.HttpTelegramApi = HttpTelegramApi;
const escapeHtml = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
exports.escapeHtml = escapeHtml;
//# sourceMappingURL=telegram-api.js.map