import { escapeHtml } from './telegram-api';

/** Tasdiqlash kodi xabari (bepul OTP). Kod `<code>` ichida: Telegram'da bosib nusxalash mumkin. */
export function otpMessage(code: string, ttlSeconds: number): string {
  return `🔐 <b>AgrarGo tasdiqlash kodi</b>\n\n<code>${escapeHtml(code)}</code>\n\n⏱ ${Math.max(1, Math.round(ttlSeconds / 60))} daqiqa amal qiladi. Kodni hech kimga bermang.`;
}
