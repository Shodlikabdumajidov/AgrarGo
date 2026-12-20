import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TelegramApi } from '../telegram/telegram-api';
import { SmsProvider } from './sms-provider';

const logger = new Logger('TelegramOtp');

/**
 * Pullik SMS o'rniga Telegram bot: raqam egasining `telegramChatId` si bazada bo'lsa xabar (kod) shu chatga yuboriladi.
 * Chat ulanmagan bo'lsa hech narsa yuborilmaydi (jim): foydalanuvchi akkauntini botga ulagach kod oladi.
 * Ro'yxatdan o'tishda (akkaunt hali yo'q) kod botga o'tish havolasi orqali beriladi (PhoneOtpService + TelegramService).
 */
export class TelegramSmsProvider implements SmsProvider {
  readonly name = 'telegram';
  constructor(private readonly prisma: PrismaService, private readonly api: TelegramApi) {}

  async send(to: string, text: string): Promise<{ delivered: boolean }> {
    const u = await this.prisma.user.findUnique({ where: { phone: to }, select: { telegramChatId: true, isActive: true } });
    if (!u?.telegramChatId || !u.isActive) {
      logger.warn(`${to.slice(0, 7)}*** uchun Telegram chat ulanmagan: kod yuborilmadi`);
      return { delivered: false };
    }
    await this.api.sendMessage(u.telegramChatId, `🔐 <b>AgrarGo</b>\n\n${text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string))}`);
    return { delivered: true };
  }
}
