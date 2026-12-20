"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeHtml = exports.HttpTelegramApi = exports.TelegramApiError = exports.TELEGRAM_ALLOWED_UPDATES = exports.TELEGRAM_API = void 0;
exports.TELEGRAM_API = 'TELEGRAM_API_ADAPTER';
exports.TELEGRAM_ALLOWED_UPDATES = ['message', 'edited_message', 'callback_query'];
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
    async sendMessage(chatId, html, keyboard, reply) {
        const body = { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true };
        if (keyboard?.length)
            body.reply_markup = { inline_keyboard: keyboard.map((row) => row.map((b) => (b.webApp ? { text: b.text, web_app: { url: b.webApp } } : b.url ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.callback }))) };
        else if (reply === 'remove')
            body.reply_markup = { remove_keyboard: true };
        else if (reply?.length) {
            body.reply_markup = {
                resize_keyboard: true, one_time_keyboard: false,
                keyboard: reply.map((row) => row.map((b) => (b.webApp ? { text: b.text, web_app: { url: b.webApp } } : { text: b.text, ...(b.requestContact && { request_contact: true }), ...(b.requestLocation && { request_location: true }) }))),
            };
        }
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
    async sendPhoto(chatId, photo, captionHtml, keyboard) {
        const form = new FormData();
        form.append('chat_id', chatId);
        form.append('caption', captionHtml.slice(0, 1024));
        form.append('parse_mode', 'HTML');
        if (keyboard?.length)
            form.append('reply_markup', JSON.stringify({ inline_keyboard: keyboard.map((row) => row.map((b) => ({ text: b.text, callback_data: b.callback }))) }));
        form.append('photo', new Blob([new Uint8Array(photo.data)], { type: photo.mime }), photo.filename);
        let res;
        try {
            res = await fetch(`${this.baseUrl}/bot${this.token}/sendPhoto`, { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) });
        }
        catch {
            throw new Error('Telegram sendPhoto: tarmoq xatosi');
        }
        const data = await res.json().catch(() => null);
        if (!data || data.ok !== true)
            throw new TelegramApiError(Number(data?.error_code ?? res.status), String(data?.description ?? "noma'lum xato").slice(0, 200));
        return Number(data.result.message_id);
    }
    async editCaption(chatId, messageId, captionHtml, keyboard) {
        await this.call('editMessageCaption', { chat_id: chatId, message_id: messageId, caption: captionHtml.slice(0, 1024), parse_mode: 'HTML', reply_markup: { inline_keyboard: (keyboard ?? []).map((row) => row.map((b) => ({ text: b.text, callback_data: b.callback }))) } }, 10_000);
    }
    async setWebhook(url, secret) {
        await this.call('setWebhook', { url, secret_token: secret, allowed_updates: [...exports.TELEGRAM_ALLOWED_UPDATES], drop_pending_updates: false }, 10_000);
    }
    getUpdates(offset, timeoutSec, signal) {
        return this.call('getUpdates', { offset, timeout: timeoutSec, allowed_updates: [...exports.TELEGRAM_ALLOWED_UPDATES] }, (timeoutSec + 10) * 1000, signal);
    }
    async setMenuButton(text, url) {
        await this.call('setChatMenuButton', { menu_button: { type: 'web_app', text: text.slice(0, 16), web_app: { url } } }, 10_000);
    }
    async deleteWebhook() {
        await this.call('deleteWebhook', { drop_pending_updates: false }, 10_000);
    }
}
exports.HttpTelegramApi = HttpTelegramApi;
const escapeHtml = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
exports.escapeHtml = escapeHtml;
//# sourceMappingURL=telegram-api.js.map