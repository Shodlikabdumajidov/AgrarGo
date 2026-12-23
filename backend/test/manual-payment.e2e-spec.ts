import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { TelegramBotService } from '../src/telegram/telegram-bot.service';
import { approve, book, bearer, bootApp, createAdmin, createProduct, pay, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

const FAKE_TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const ADMIN_CHAT = '-1001234567890';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

describe("Chek orqali qo'lda kafolatli to'lov (e2e)", () => {
  let t: TestApp;
  let photos: { chatId: string; bytes: number; caption: string; kb: any }[];
  let edits: { chatId: string; messageId: number; caption: string }[];
  let msgs: string[];
  let failPhoto = false;
  let bot: TelegramBotService;

  beforeAll(async () => {
    t = await bootApp({
      TELEGRAM_BOT_TOKEN: FAKE_TOKEN, PAYMENT_MODE: 'manual', PAYMENT_CARD_NUMBER: '8600123412341234', PAYMENT_CARD_HOLDER: 'AGRARGO LLC',
      ADMIN_PAYMENTS_CHAT_ID: ADMIN_CHAT, ADMIN_PAYMENTS_USER_IDS: '777',
    });
    const api: any = t.app.get(TELEGRAM_API);
    api.sendMessage = async (_c: string, text: string) => { msgs.push(text); };
    api.sendPhoto = async (chatId: string, f: { data: Buffer }, caption: string, kb: any) => {
      if (failPhoto) throw new Error('tg down');
      photos.push({ chatId, bytes: f.data.length, caption, kb });
      return 4242;
    };
    api.editCaption = async (chatId: string, messageId: number, caption: string) => { edits.push({ chatId, messageId, caption }); };
    api.answerCallbackQuery = async () => undefined;
    bot = t.app.get(TelegramBotService);
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); photos = []; edits = []; msgs = []; failPhoto = false; });

  async function setup() {
    const farmer = await registerFarmer(t.http);
    const market = await registerMarket(t.http);
    const product = await createProduct(t.http, farmer);
    const bk = await book(t.http, market, product.id, 100);
    await approve(t.http, farmer, bk.body.id);
    return { farmer, market, bookingId: bk.body.id as string };
  }
  const send = (market: any, bookingId: string, buf: Buffer = PNG) =>
    t.http().post(`/payments/manual/${bookingId}/proof`).set('Authorization', bearer(market)).attach('receipt', buf, { filename: 'c.png', contentType: 'image/png' });
  const click = (data: string, chat = ADMIN_CHAT, from = 777) =>
    bot.handleCallback({ id: 'cb', data, from: { id: from }, message: { message_id: 4242, chat: { id: Number(chat), type: 'supergroup' } } } as any);

  it("oddiy /payments/init manual rejimda bloklanadi, info rekvizit va summani beradi", async () => {
    const { market, bookingId } = await setup();
    expect((await pay(t.http, market, bookingId)).status).toBe(409);
    const info = await t.http().get(`/payments/manual/info/${bookingId}`).set('Authorization', bearer(market));
    expect(info.status).toBe(200);
    expect(info.body).toMatchObject({ cardNumber: '8600123412341234', cardHolder: 'AGRARGO LLC', status: 'PENDING', canSubmit: true });
    expect(info.body.orderLabel).toMatch(/^#ARG-\d+$/);
    expect(info.body.amount).toBeGreaterThan(0);
  });

  it('chek -> PAYMENT_REVIEW, rasm Telegram guruhiga ketadi; tasdiqlash -> HELD', async () => {
    const { market, farmer, bookingId } = await setup();
    const res = await send(market, bookingId);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('PAYMENT_REVIEW');
    expect(photos).toHaveLength(1);
    expect(photos[0].chatId).toBe(ADMIN_CHAT);
    expect(photos[0].caption).toContain('#ARG-');
    expect(photos[0].kb[0].map((b: any) => b.callback)).toEqual([expect.stringMatching(/^mp:y:/), expect.stringMatching(/^mp:n:/)]);
    // takroriy yuborish mumkin emas
    expect((await send(market, bookingId)).status).toBe(409);
    const p = await t.prisma.payment.findFirstOrThrow({ where: { bookingId } });
    expect(p.status).toBe('PAYMENT_REVIEW');
    expect(p.reviewMessageId).toBe(4242);
    // begona chat / begona admin bosa olmaydi
    await click(`mp:y:${p.id}`, '-100999');
    await click(`mp:y:${p.id}`, ADMIN_CHAT, 1);
    expect((await t.prisma.payment.findUniqueOrThrow({ where: { id: p.id } })).status).toBe('PAYMENT_REVIEW');
    await click(`mp:y:${p.id}`);
    const after = await t.prisma.payment.findUniqueOrThrow({ where: { id: p.id } });
    expect(after.status).toBe('HELD');
    expect(after.heldAt).not.toBeNull();
    expect(edits[0].caption).toContain('Tasdiqlandi');
    // ikkinchi bosish ta'sir qilmaydi
    await click(`mp:n:${p.id}`);
    expect((await t.prisma.payment.findUniqueOrThrow({ where: { id: p.id } })).status).toBe('HELD');
    void farmer;
  });

  it('rad etish -> PAYMENT_REJECTED, xaridor qayta yubora oladi', async () => {
    const { market, bookingId } = await setup();
    await send(market, bookingId);
    const p = await t.prisma.payment.findFirstOrThrow({ where: { bookingId } });
    await click(`mp:n:${p.id}`);
    expect((await t.prisma.payment.findUniqueOrThrow({ where: { id: p.id } })).status).toBe('PAYMENT_REJECTED');
    const info = await t.http().get(`/payments/manual/info/${bookingId}`).set('Authorization', bearer(market));
    expect(info.body.canSubmit).toBe(true);
    // rad etilgan chekning o'zi qayta yuborilmaydi (receiptHash); yangi chek qabul qilinadi
    const dup = await send(market, bookingId);
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('Bu chek avval yuborilgan');
    expect((await send(market, bookingId, Buffer.concat([PNG, Buffer.from('yangi-chek')]))).status).toBe(200);
  });

  it("noto'g'ri fayl rad etiladi; Telegram ishlamasa holat qaytariladi; begona xaridor 404", async () => {
    const { market, bookingId } = await setup();
    expect((await send(market, bookingId, Buffer.from('not an image at all'))).status).toBe(400);
    failPhoto = true;
    expect((await send(market, bookingId)).status).toBe(503);
    expect((await t.prisma.payment.findFirstOrThrow({ where: { bookingId } })).status).toBe('PENDING');
    failPhoto = false;
    const other = await registerMarket(t.http);
    expect((await send(other, bookingId)).status).toBe(404);
  });

  it("yetkazilgach taqsimot: faqat ADMIN ko'radi va «To'landi» belgilaydi", async () => {
    const { market, farmer, bookingId } = await setup();
    await send(market, bookingId);
    const p = await t.prisma.payment.findFirstOrThrow({ where: { bookingId } });
    await click(`mp:y:${p.id}`);
    const admin = await createAdmin(t, 'ADMIN', 'FINANCE_ADMIN');
    expect((await t.http().get('/payments/manual/payouts').set('Authorization', bearer(farmer))).status).toBe(403);
    await t.prisma.payment.update({ where: { id: p.id }, data: { status: 'RELEASED', releasedAt: new Date() } });
    const list = await t.http().get('/payments/manual/payouts').set('Authorization', bearer(admin));
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ payoutStatus: 'AWAITING_PAYOUT' });
    const done = await t.http().post(`/payments/manual/payouts/${p.id}/paid-out`).set('Authorization', bearer(admin)).send({ note: 'Click' });
    expect(done.status).toBe(200);
    expect(done.body.payoutStatus).toBe('PAID_OUT');
    expect((await t.http().post(`/payments/manual/payouts/${p.id}/paid-out`).set('Authorization', bearer(admin)).send({})).status).toBe(409);
    expect((await t.http().get('/payments/manual/payouts?paid=true').set('Authorization', bearer(admin))).body).toHaveLength(1);
  });
});
