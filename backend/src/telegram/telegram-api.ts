export const TELEGRAM_API = 'TELEGRAM_API_ADAPTER';

/** Inline tugma: callback (bot ichida tezkor amal) yoki url (https). */
export interface TelegramButton { text: string; callback?: string; url?: string; /** Telegram Mini App (Web App) manzili (https) */ webApp?: string }
export type TelegramKeyboard = TelegramButton[][];

/** Javob (pastki) klaviatura tugmasi: kontakt/joylashuv so'rash yoki Mini App ochish */
export interface TelegramReplyButton { text: string; requestContact?: boolean; requestLocation?: boolean; webApp?: string }
/** 'remove' — pastki klaviaturani olib tashlaydi */
export type TelegramReplyKeyboard = TelegramReplyButton[][] | 'remove';

/** Telegram Location obyekti (jonli joylashuvda live_period va heading ham keladi) */
export interface TelegramLocation { latitude: number; longitude: number; horizontal_accuracy?: number; live_period?: number; heading?: number; proximity_alert_radius?: number }
export interface TelegramContact { phone_number: string; first_name?: string; user_id?: number }
export interface TelegramMessage {
  message_id?: number;
  date?: number;
  edit_date?: number;
  from?: { id: number; is_bot?: boolean; first_name?: string };
  text?: string;
  contact?: TelegramContact;
  location?: TelegramLocation;
  chat: { id: number; type: string };
}

export interface TelegramCallbackQuery {
  id: string;
  data?: string;
  from?: { id: number; first_name?: string; username?: string };
  message?: { message_id: number; chat: { id: number; type: string } };
}

export interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
  /** Jonli joylashuv yangilanishlari shu yerda keladi (har 5–15 soniyada) */
  edited_message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

export const TELEGRAM_ALLOWED_UPDATES = ['message', 'edited_message', 'callback_query'] as const;

/** Telegram Bot API xatosi (error_code: 403 = bot bloklangan, 409 = webhook/boshqa polling bilan to'qnashuv va h.k.). */
export class TelegramApiError extends Error {
  constructor(readonly code: number, readonly description: string) {
    super(`Telegram API ${code}: ${description}`);
  }
}

/** Bot bilan ishlash adapteri: testlarda soxta amalga oshirish beriladi, production'da HTTP. */
export interface TelegramApi {
  sendMessage(chatId: string, html: string, keyboard?: TelegramKeyboard, reply?: TelegramReplyKeyboard): Promise<void>;
  /** Bot menyu tugmasi (chap pastki) Mini App'ni ochadi */
  setMenuButton?(text: string, url: string): Promise<void>;
  /** Inline tugma bosilganda "yuklanmoqda" belgisini olib tashlaydi va ixtiyoriy qisqa xabar ko'rsatadi */
  answerCallbackQuery(id: string, text?: string, alert?: boolean): Promise<void>;
  /** Xabardagi inline tugmalarni olib tashlaydi (amal bajarilgach qayta bosilmasligi uchun) */
  clearKeyboard(chatId: string, messageId: number): Promise<void>;
  /** Rasmni xotiradan (buffer) yuboradi — diskka yozilmaydi. Yuborilgan xabar ID sini qaytaradi (keyin tahrirlash uchun). Faqat HTTP adapterda */
  sendPhoto?(chatId: string, photo: { data: Buffer; filename: string; mime: string }, captionHtml: string, keyboard?: TelegramKeyboard): Promise<number>;
  /** Rasmli xabar matnini almashtiradi va inline tugmalarni olib tashlaydi (yoki yangisini qo'yadi) */
  editCaption?(chatId: string, messageId: number, captionHtml: string, keyboard?: TelegramKeyboard): Promise<void>;
  setWebhook(url: string, secret: string): Promise<void>;
  getUpdates(offset: number, timeoutSec: number, signal?: AbortSignal): Promise<TelegramUpdate[]>;
  deleteWebhook(): Promise<void>;
}

/**
 * Telegram Bot API (HTTPS). Token faqat so'rov manzilida ishlatiladi: xato xabarlari, jurnal va
 * istisnolarga yozilmaydi (URL hech qachon xatoga qo'shilmaydi).
 */
export class HttpTelegramApi implements TelegramApi {
  constructor(private readonly token: string, private readonly baseUrl = 'https://api.telegram.org') {}

  private async call<T>(method: string, body: Record<string, unknown>, timeoutMs: number, signal?: AbortSignal): Promise<T> {
    const timeout = AbortSignal.timeout(timeoutMs);
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/bot${this.token}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (e) {
      if (signal?.aborted) throw new Error(`Telegram ${method}: to'xtatildi`);
      throw new Error(`Telegram ${method}: tarmoq xatosi`);
    }
    const data: any = await res.json().catch(() => null);
    if (!data || data.ok !== true) throw new TelegramApiError(Number(data?.error_code ?? res.status), String(data?.description ?? 'noma\'lum xato').slice(0, 200));
    return data.result as T;
  }

  async sendMessage(chatId: string, html: string, keyboard?: TelegramKeyboard, reply?: TelegramReplyKeyboard): Promise<void> {
    const body: Record<string, unknown> = { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true };
    if (keyboard?.length) body.reply_markup = { inline_keyboard: keyboard.map((row) => row.map((b) => (b.webApp ? { text: b.text, web_app: { url: b.webApp } } : b.url ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.callback }))) };
    else if (reply === 'remove') body.reply_markup = { remove_keyboard: true };
    else if (reply?.length) {
      body.reply_markup = {
        resize_keyboard: true, one_time_keyboard: false,
        keyboard: reply.map((row) => row.map((b) => (b.webApp ? { text: b.text, web_app: { url: b.webApp } } : { text: b.text, ...(b.requestContact && { request_contact: true }), ...(b.requestLocation && { request_location: true }) }))),
      };
    }
    try {
      await this.call('sendMessage', body, 10_000);
    } catch (e) {
      // 429 (juda ko'p so'rov): Telegram aytgan kutish vaqtidan keyin bir marta qayta uriniladi
      if (e instanceof TelegramApiError && e.code === 429) {
        const wait = Math.min(Number(/retry after (\d+)/i.exec(e.description)?.[1] ?? 1), 5);
        await new Promise((r) => setTimeout(r, wait * 1000));
        await this.call('sendMessage', body, 10_000);
      } else throw e;
    }
  }

  async answerCallbackQuery(id: string, text?: string, alert = false): Promise<void> {
    await this.call('answerCallbackQuery', { callback_query_id: id, ...(text && { text: text.slice(0, 200), show_alert: alert }) }, 10_000);
  }

  async clearKeyboard(chatId: string, messageId: number): Promise<void> {
    await this.call('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } }, 10_000);
  }

  async sendPhoto(chatId: string, photo: { data: Buffer; filename: string; mime: string }, captionHtml: string, keyboard?: TelegramKeyboard): Promise<number> {
    const form = new FormData();
    form.append('chat_id', chatId);
    form.append('caption', captionHtml.slice(0, 1024));
    form.append('parse_mode', 'HTML');
    if (keyboard?.length) form.append('reply_markup', JSON.stringify({ inline_keyboard: keyboard.map((row) => row.map((b) => ({ text: b.text, callback_data: b.callback }))) }));
    form.append('photo', new Blob([new Uint8Array(photo.data)], { type: photo.mime }), photo.filename);
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/bot${this.token}/sendPhoto`, { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) });
    } catch { throw new Error('Telegram sendPhoto: tarmoq xatosi'); }
    const data: any = await res.json().catch(() => null);
    if (!data || data.ok !== true) throw new TelegramApiError(Number(data?.error_code ?? res.status), String(data?.description ?? "noma'lum xato").slice(0, 200));
    return Number(data.result.message_id);
  }

  async editCaption(chatId: string, messageId: number, captionHtml: string, keyboard?: TelegramKeyboard): Promise<void> {
    await this.call('editMessageCaption', { chat_id: chatId, message_id: messageId, caption: captionHtml.slice(0, 1024), parse_mode: 'HTML', reply_markup: { inline_keyboard: (keyboard ?? []).map((row) => row.map((b) => ({ text: b.text, callback_data: b.callback }))) } }, 10_000);
  }

  async setWebhook(url: string, secret: string): Promise<void> {
    await this.call('setWebhook', { url, secret_token: secret, allowed_updates: [...TELEGRAM_ALLOWED_UPDATES], drop_pending_updates: false }, 10_000);
  }

  getUpdates(offset: number, timeoutSec: number, signal?: AbortSignal): Promise<TelegramUpdate[]> {
    return this.call('getUpdates', { offset, timeout: timeoutSec, allowed_updates: [...TELEGRAM_ALLOWED_UPDATES] }, (timeoutSec + 10) * 1000, signal);
  }

  async setMenuButton(text: string, url: string): Promise<void> {
    await this.call('setChatMenuButton', { menu_button: { type: 'web_app', text: text.slice(0, 16), web_app: { url } } }, 10_000);
  }

  async deleteWebhook(): Promise<void> {
    await this.call('deleteWebhook', { drop_pending_updates: false }, 10_000);
  }
}

export const escapeHtml = (s: unknown) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
