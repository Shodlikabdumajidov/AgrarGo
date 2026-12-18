"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const otp_1 = require("../auth/password/otp");
const otp_messages_1 = require("../telegram/otp-messages");
const telegram_api_1 = require("../telegram/telegram-api");
async function main() {
    const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
    if (!token) {
        console.log("TELEGRAM_BOT_TOKEN berilmagan: jonli tekshiruv o'tkazib yuborildi (unit/e2e testlar mock Bot API bilan ishlaydi).");
        return;
    }
    const me = await fetch(`https://api.telegram.org/bot${token}/getMe`).then((r) => r.json()).catch(() => null);
    if (!me?.ok) {
        console.error("getMe muvaffaqiyatsiz: token noto'g'ri yoki api.telegram.org ga chiqib bo'lmaydi");
        process.exitCode = 1;
        return;
    }
    console.log(`Bot: @${me.result.username} (id ${me.result.id})`);
    console.log(`Kod olish havolasi namunasi: https://t.me/${me.result.username}?start=otp_<linkToken>`);
    const chat = (process.env.TELEGRAM_TEST_CHAT_ID ?? '').trim();
    if (!chat) {
        console.log("TELEGRAM_TEST_CHAT_ID yo'q: sinov kodi yuborilmadi.");
        return;
    }
    const code = (0, otp_1.generateOtp)(Number(process.env.OTP_LENGTH ?? 6));
    await new telegram_api_1.HttpTelegramApi(token).sendMessage(chat, (0, otp_messages_1.otpMessage)(code, Number(process.env.OTP_TTL_SECONDS ?? 300)));
    console.log(`Sinov kodi ${chat} chatiga yuborildi (kod: ${code.slice(0, 2)}****).`);
}
main().catch((e) => { console.error(String(e?.message ?? e)); process.exitCode = 1; });
//# sourceMappingURL=telegram-otp-check.js.map