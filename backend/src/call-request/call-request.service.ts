import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { escapeHtml, TELEGRAM_API, TelegramApi } from '../telegram/telegram-api';
import { CreateCallRequestDto } from './call-request.dto';

const SOURCE: Record<string, string> = { site: 'Sayt', tg: 'Telegram Mini App', bot: 'Bot' };

@Injectable()
export class CallRequestService {
  private readonly logger = new Logger('CallRequest');

  constructor(@Inject(APP_ENV) private readonly env: AppEnv, @Inject(TELEGRAM_API) private readonly api: TelegramApi | null) {}

  /** So'rov Telegram admin guruhiga yuboriladi (ADMIN_REQUESTS_CHAT_ID, bo'lmasa ADMIN_PAYMENTS_CHAT_ID). */
  async create(dto: CreateCallRequestDto) {
    const ok = { message: "So'rovingiz qabul qilindi! Operator tez orada sizga qo'ng'iroq qilib, e'loningizni joylab beradi." };
    if (dto.website) return ok; // bot tuzog'i: jim qabul qilingandek ko'rsatiladi
    const chat = this.env.ADMIN_REQUESTS_CHAT_ID || this.env.ADMIN_PAYMENTS_CHAT_ID;
    if (!this.api || !chat) throw new ServiceUnavailableException("So'rov qabul qilish hozircha sozlanmagan. Iltimos, operatorga qo'ng'iroq qiling");
    const when = new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent' });
    const html = [
      "📞 <b>Telefon orqali e'lon so'rovi</b>",
      `☎️ Telefon: <b>${escapeHtml(dto.phone)}</b>`,
      `📝 ${escapeHtml(dto.text.trim())}`,
      `🕒 ${escapeHtml(when)}${SOURCE[dto.source ?? ''] ? ` · ${SOURCE[dto.source ?? '']}` : ''}`,
    ].join('\n');
    try {
      await this.api.sendMessage(chat, html);
    } catch (e: any) {
      this.logger.warn(`so'rov yuborilmadi: ${String(e?.message ?? e).slice(0, 160)}`);
      throw new ServiceUnavailableException("So'rovni yuborib bo'lmadi. Iltimos, operatorga qo'ng'iroq qiling yoki birozdan keyin urinib ko'ring");
    }
    return ok;
  }
}
