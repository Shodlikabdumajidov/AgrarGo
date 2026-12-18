/**
 * Telegram OTP jonli tekshiruvi (terminalda): `npm run build && npm run telegram:check`
 *  - TELEGRAM_BOT_TOKEN yo'q bo'lsa tekshiruv o'tkazib yuboriladi;
 *  - token bo'lsa getMe bilan bot tekshiriladi va start-havolasi chiqadi;
 *  - TELEGRAM_TEST_CHAT_ID berilsa (botga /start bosgan chat) shu chatga haqiqiy 6 xonali sinov kodi yuboriladi.
 */
import 'dotenv/config';
import { generateOtp } from '../auth/password/otp';
import { otpMessage } from '../telegram/otp-messages';
import { HttpTelegramApi } from '../telegram/telegram-api';

async function main() {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
  if (!token) { console.log("TELEGRAM_BOT_TOKEN berilmagan: jonli tekshiruv o'tkazib yuborildi (unit/e2e testlar mock Bot API bilan ishlaydi)."); return; }
  const me: any = await fetch(`https://api.telegram.org/bot${token}/getMe`).then((r) => r.json()).catch(() => null);
  if (!me?.ok) { console.error("getMe muvaffaqiyatsiz: token noto'g'ri yoki api.telegram.org ga chiqib bo'lmaydi"); process.exitCode = 1; return; }
  console.log(`Bot: @${me.result.username} (id ${me.result.id})`);
  console.log(`Kod olish havolasi namunasi: https://t.me/${me.result.username}?start=otp_<linkToken>`);
  const chat = (process.env.TELEGRAM_TEST_CHAT_ID ?? '').trim();
  if (!chat) { console.log("TELEGRAM_TEST_CHAT_ID yo'q: sinov kodi yuborilmadi."); return; }
  const code = generateOtp(Number(process.env.OTP_LENGTH ?? 6));
  await new HttpTelegramApi(token).sendMessage(chat, otpMessage(code, Number(process.env.OTP_TTL_SECONDS ?? 300)));
  console.log(`Sinov kodi ${chat} chatiga yuborildi (kod: ${code.slice(0, 2)}****).`);
}
main().catch((e) => { console.error(String(e?.message ?? e)); process.exitCode = 1; });
