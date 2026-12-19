import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { TelegramBotService } from '../src/telegram/telegram-bot.service';
import { PASSWORD, TestApp, bootApp, nextPhone, resetDb } from './helpers';

const FAKE_TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';

describe("Telegram bot orqali bepul OTP (send-otp / bot / verify-otp) (e2e)", () => {
  let t: TestApp;
  let bot: TelegramBotService;
  let sent: { chatId: string; text: string; keyboard?: any; reply?: any }[];

  beforeAll(async () => {
    t = await bootApp({
      REGISTER_OTP_ENFORCE: 'true', TELEGRAM_BOT_TOKEN: FAKE_TOKEN, TELEGRAM_BOT_USERNAME: 'AgrarGoBot', SMS_PROVIDER: 'telegram', WEBAPP_URL: 'https://agrargo.uz/tg-app',
    });
    const api: any = t.app.get(TELEGRAM_API);
    api.sendMessage = async (chatId: string, text: string, keyboard?: any, reply?: any) => { sent.push({ chatId, text, keyboard, reply }); };
    bot = t.app.get(TelegramBotService);
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); await t.prisma.phoneVerification.deleteMany(); sent = []; });

  const send = (phone: string) => t.http().post('/auth/send-otp').send({ phone, purpose: 'REGISTER' });
  const verify = (phone: string, code: string) => t.http().post('/auth/verify-otp').send({ phone, code, purpose: 'REGISTER' });
  const consumer = (phone: string, otpToken: string) => t.http().post('/auth/consumer/register').send({ phone, password: PASSWORD, fullName: 'Dilnoza Xaridor', region: 'Samarqand', district: 'Siyob', otpToken });
  const start = (chat: number, arg = '') => bot.handleUpdate({ update_id: 1, message: { text: `/start ${arg}`.trim(), chat: { id: chat, type: 'private' }, from: { id: chat } } });
  const share = (chat: number, phone: string, userId = chat) => bot.handleUpdate({ update_id: 2, message: { chat: { id: chat, type: 'private' }, from: { id: chat }, contact: { phone_number: phone.replace('+', ''), user_id: userId } } });
  const tokenOf = (botUrl: string) => botUrl.split('start=otp_')[1];
  const codeIn = (chat: number) => { const m = sent.filter((s) => s.chatId === String(chat)).map((s) => /<code>(\d+)<\/code>/.exec(s.text)?.[1]).filter(Boolean); return m[m.length - 1] as string | undefined; };
  const last = () => sent[sent.length - 1];
  const cooldown = () => new Promise((r) => setTimeout(r, 5300));

  it("ulanmagan raqam: kod yaratilmaydi, javobda botUrl; devCode yo'q; 5 daqiqalik muddat; hech narsa yuborilmaydi", async () => {
    const phone = nextPhone();
    const res = await send(phone);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ delivery: 'telegram_link', otpLength: 6, expiresInSeconds: 300 });
    expect(res.body.botUrl).toMatch(/^https:\/\/t\.me\/AgrarGoBot\?start=otp_[A-Za-z0-9_-]{32}$/);
    expect(res.body.devCode).toBeUndefined();
    expect(sent).toHaveLength(0);
    const row = await t.prisma.phoneVerification.findFirstOrThrow({ where: { phone }, orderBy: { createdAt: 'desc' } });
    expect(row.linkTokenHash).not.toBeNull();
    expect(row.linkTokenHash).not.toContain(tokenOf(res.body.botUrl)); // ochiq token saqlanmaydi
    expect(row.chatId).toBeNull();
    expect(Math.round((row.expiresAt.getTime() - row.createdAt.getTime()) / 1000)).toBe(300);
  });

  it("havola -> Start -> kontakt so'raladi (kod hali yo'q) -> noto'g'ri/begona kontakt rad -> to'g'ri kontakt -> 6 xonali kod chatga -> verify -> ro'yxatdan o'tish va chat ulanadi", async () => {
    const phone = nextPhone();
    const { botUrl } = (await send(phone)).body;
    await start(901, `otp_${tokenOf(botUrl)}`);
    expect(codeIn(901)).toBeUndefined();
    expect(last().reply[0][0]).toMatchObject({ requestContact: true });

    await share(901, '+998901112233'); // boshqa raqam
    expect(codeIn(901)).toBeUndefined();
    expect(last().text).toContain('mos kelmadi');
    await share(901, phone, 555); // begona kontakt (user_id mos emas)
    expect(codeIn(901)).toBeUndefined();

    await share(901, phone);
    const code = codeIn(901)!;
    expect(code).toMatch(/^\d{6}$/);
    const row = await t.prisma.phoneVerification.findFirstOrThrow({ where: { phone }, orderBy: { createdAt: 'desc' } });
    expect(row).toMatchObject({ chatId: '901', chatVerified: true });
    expect(row.codeHash).not.toContain(code); // kod ochiq saqlanmaydi

    expect((await verify(phone, code === '000000' ? '000001' : '000000')).status).toBe(400);
    const ok = await verify(phone, code);
    expect(ok.status).toBe(200);
    const reg = await consumer(phone, ok.body.otpToken);
    expect(reg.status).toBe(201);
    expect((await t.prisma.user.findUniqueOrThrow({ where: { phone } })).telegramChatId).toBe('901'); // chat akkauntga ulandi
  });

  it("raqam shu chatga tasdiqlangan bo'lsa keyingi so'rovda kod botga darhol keladi (delivery=telegram)", async () => {
    const phone = nextPhone();
    const { botUrl } = (await send(phone)).body;
    await start(902, `otp_${tokenOf(botUrl)}`);
    await share(902, phone);
    sent = [];
    await cooldown();
    const again = await send(phone);
    expect(again.body.delivery).toBe('telegram');
    expect(again.body.devCode).toBeUndefined();
    const code = codeIn(902)!;
    expect(code).toMatch(/^\d{6}$/);
    expect((await verify(phone, code)).status).toBe(200);
  });

  it("yaroqsiz yoki muddati o'tgan havola kod bermaydi", async () => {
    await start(903, 'otp_' + 'x'.repeat(32));
    expect(last().text).toContain('yaroqsiz');
    const phone = nextPhone();
    const { botUrl } = (await send(phone)).body;
    await t.prisma.phoneVerification.updateMany({ where: { phone }, data: { expiresAt: new Date(Date.now() - 1000) } });
    sent = [];
    await start(903, `otp_${tokenOf(botUrl)}`);
    expect(last().text).toContain('yaroqsiz');
    expect(codeIn(903)).toBeUndefined();
  });

  it("/start: bitta xush kelibsiz xabari va 6 ta Inline tugma (web_app: ilova, bozor, e'lon, buyurtmalar)", async () => {
    await start(904);
    expect(sent).toHaveLength(1);
    const kb = sent[0].keyboard as { text: string; webApp?: string; callback?: string }[][];
    const flat = kb.flat();
    expect(flat.map((b) => b.text)).toEqual(['🌾 AgrarGo Ilovasini Ochish', '🔐 Kod olish / Raqamni ulash', '🛒 Mahsulotlar bozori', "➕ E'lon joylash", '📦 Buyurtmalarim', "📞 Qo'llab-quvvatlash"]);
    expect(flat.filter((b) => b.webApp).map((b) => b.webApp)).toEqual(['https://agrargo.uz/tg-app', 'https://agrargo.uz/tg-app#market', 'https://agrargo.uz/tg-app#add', 'https://agrargo.uz/tg-app#orders']);
    // "Kod olish" tugmasi kontakt so'raydi
    sent = [];
    await bot.handleCallback({ id: 'cb1', data: 'lk:c', message: { message_id: 1, chat: { id: 904, type: 'private' } } });
    expect(last().reply[0][0]).toMatchObject({ requestContact: true });
  });

  it("production'da simulyatsiya (SMS_ALLOW_SIMULATION bilan ham) devCode hech qachon qaytmaydi", async () => {
    const tp = await bootApp({ NODE_ENV: 'production', CORS_ORIGINS: 'https://agrargo.uz', SMS_PROVIDER: 'simulated', SMS_ALLOW_SIMULATION: 'true', REGISTER_OTP_ENFORCE: 'true', TELEGRAM_BOT_TOKEN: undefined });
    try {
      const res = await tp.http().post('/auth/send-otp').send({ phone: nextPhone(), purpose: 'REGISTER' });
      expect(res.status).toBe(200);
      expect(res.body.devCode).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toMatch(/"\d{6}"/);
    } finally { await tp.close(); }
  });
});
