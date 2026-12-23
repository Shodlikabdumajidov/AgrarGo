import { randomBytes } from 'crypto';
import { NotificationService } from '../src/telegram/notification.service';
import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { TelegramBotService } from '../src/telegram/telegram-bot.service';
import { approve, book, bearer, bootApp, createAdmin, createProduct, registerDriver, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

const FAKE_TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const ADMIN_CHAT = '-1001234567890';
const PNG_HEAD = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const img = () => Buffer.concat([PNG_HEAD, randomBytes(24)]);

describe('Idempotentlik, yuklash dalili rollari va nizolarni hal qilish (e2e)', () => {
  let t: TestApp;
  let sent: { chatId: string; text: string }[];
  let bot: TelegramBotService;
  let notify: NotificationService;

  beforeAll(async () => {
    t = await bootApp({
      TELEGRAM_BOT_TOKEN: FAKE_TOKEN, PAYMENT_MODE: 'manual', PAYMENT_CARD_NUMBER: '8600123412341234', PAYMENT_CARD_HOLDER: 'AGRARGO LLC',
      ADMIN_PAYMENTS_CHAT_ID: ADMIN_CHAT, ADMIN_PAYMENTS_USER_IDS: '777',
    });
    const api: any = t.app.get(TELEGRAM_API);
    api.sendMessage = async (chatId: string, text: string) => { sent.push({ chatId, text }); };
    api.sendPhoto = async () => 4242;
    api.editCaption = async () => undefined;
    api.answerCallbackQuery = async () => undefined;
    bot = t.app.get(TelegramBotService);
    notify = t.app.get(NotificationService);
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); sent = []; });

  const link = (who: any, chat: string) => t.prisma.user.updateMany({ where: { phone: who.phone }, data: { telegramChatId: chat, telegramLinkedAt: new Date() } });
  const click = (data: string) => bot.handleCallback({ id: 'cb', data, from: { id: 777 }, message: { message_id: 4242, chat: { id: Number(ADMIN_CHAT), type: 'supergroup' } } } as any);
  const textsTo = (chat: string) => sent.filter((s) => s.chatId === chat);
  const receipt = (market: any, id: string, stage: 'deposit' | 'final') =>
    t.http().post(`/deals/${id}/payments/${stage}/receipt`).set('Authorization', bearer(market)).attach('receipt', img(), { filename: 'c.png', contentType: 'image/png' });
  const loadReq = (who: any, id: string) => t.http().post(`/deals/${id}/loading`).set('Authorization', bearer(who))
    .field('weightKg', '100').attach('overview', img(), 'a.png').attach('closeup', img(), 'b.png').attach('scale', img(), 'c.png');

  async function deal(opts: { deposit?: boolean } = { deposit: true }) {
    const farmer = await registerFarmer(t.http), market = await registerMarket(t.http);
    const product = await createProduct(t.http, farmer);
    const bk = await book(t.http, market, product.id, 100);
    await approve(t.http, farmer, bk.body.id);
    const id = bk.body.id as string;
    await t.http().post(`/deals/${id}/staged`).set('Authorization', bearer(market)).send({ depositPercent: 15 });
    if (opts.deposit) {
      await receipt(market, id, 'deposit');
      const dp = await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: id } });
      await click(`dp:y:${dp.id}`);
    }
    return { farmer, market, id };
  }

  it('bir xil idempotency kaliti bilan 2 ta parallel bildirishnoma: Telegram stub\'ga faqat 1 marta', async () => {
    const farmer = await registerFarmer(t.http);
    await link(farmer, '501');
    const uid = (await t.prisma.user.findFirstOrThrow({ where: { phone: farmer.phone } })).id;
    const [a, b] = await Promise.all([
      notify.sendOnce('booking', 'B404', 'DEPOSIT_APPROVED', [uid], 'salom'),
      notify.sendOnce('booking', 'B404', 'DEPOSIT_APPROVED', [uid], 'salom'),
    ]);
    expect(a + b).toBe(1);
    expect(await notify.sendOnce('booking', 'B404', 'DEPOSIT_APPROVED', [uid], 'salom')).toBe(0); // keyinroq ham qayta ketmaydi
    expect(textsTo('501')).toHaveLength(1);
    expect(await t.prisma.notificationLog.findMany()).toEqual([expect.objectContaining({ idempotencyKey: `booking:B404:DEPOSIT_APPROVED:${uid}` })]);
    expect(await notify.sendOnce('booking', 'B404', 'FINAL_APPROVED', [uid], 'boshqa voqea')).toBe(1); // boshqa voqea — boshqa kalit
    expect(textsTo('501')).toHaveLength(2);
  });

  it("dp:y ikki marta (va parallel) bosilganda holat va xabar faqat 1 marta o'zgaradi", async () => {
    const { farmer, market, id } = await deal({ deposit: false });
    await link(farmer, '601'); await link(market, '602');
    expect((await receipt(market, id, 'deposit')).status).toBe(200);
    const dp = await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: id } });
    await Promise.all([click(`dp:y:${dp.id}`), click(`dp:y:${dp.id}`)]);
    await click(`dp:y:${dp.id}`);
    await notify.flush();
    const after = await t.prisma.booking.findUniqueOrThrow({ where: { id } });
    expect(after.dealStage).toBe('DEPOSIT_PAID');
    expect(await t.prisma.dealHistory.count({ where: { dealId: id, toStatus: 'DEPOSIT_PAID' } })).toBe(1);
    expect(textsTo('601').filter((s) => s.text.includes("Bo'nak tasdiqlandi"))).toHaveLength(1);
    expect(textsTo('602').filter((s) => s.text.includes("Bo'nak tasdiqlandi"))).toHaveLength(1);
    // admin endpoint ham takror bosilsa xato emas, xabar yo'q
    const admin = await createAdmin(t);
    const again = await t.http().post(`/deals/payments/${dp.id}/approve`).set('Authorization', bearer(admin)).send({});
    expect(again.status).toBe(200);
    expect(again.body.alreadyProcessed).toBe(true);
    await notify.flush();
    expect(textsTo('601').filter((s) => s.text.includes("Bo'nak tasdiqlandi"))).toHaveLength(1);
    // rad etish dp:n ham allaqachon ko'rib chiqilganni o'zgartirmaydi
    await click(`dp:n:${dp.id}`);
    expect((await t.prisma.dealPayment.findUniqueOrThrow({ where: { id: dp.id } })).status).toBe('APPROVED');
  });

  it('yuklash dalilini fermer, biriktirilgan haydovchi va operator yuklay oladi; begona 403; DealHistory aktorni yozadi', async () => {
    const a = await deal();
    const driver = await registerDriver(t.http, { capacityKg: 5000 });
    const stranger = await registerDriver(t.http, { capacityKg: 5000 });
    const otherFarmer = await registerFarmer(t.http);
    const admin = await createAdmin(t);
    const sid = (await t.prisma.shipment.findFirstOrThrow({ where: { bookingId: a.id } })).id;
    // begona: biriktirilmagan haydovchi, boshqa fermer, xaridor -> 403
    expect((await loadReq(stranger, a.id)).status).toBe(403);
    expect((await loadReq(otherFarmer, a.id)).status).toBe(403);
    expect((await loadReq(a.market, a.id)).status).toBe(403);
    const acc = await t.http().post(`/shipments/${sid}/accept`).set('Authorization', bearer(driver)); expect(acc.status).toBeLessThan(300);
    const strangerView = await t.http().get(`/deals/${a.id}`).set('Authorization', bearer(stranger));
    expect(strangerView.status).toBe(404);
    // biriktirilgan haydovchi yuklaydi
    const r = await loadReq(driver, a.id);
    expect(r.status).toBe(200);
    expect(r.body.dealStage).toBe('LOADED');
    const driverUser = await t.prisma.user.findFirstOrThrow({ where: { phone: driver.phone } });
    const h = await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: a.id, toStatus: 'LOADED' } });
    expect(h).toMatchObject({ actorId: driverUser.id, actorRole: 'DRIVER' });
    expect(h.note).toContain('haydovchi');
    // ikkinchi bitim: fermer nomidan operator/admin
    const b = await deal();
    expect((await loadReq(admin, b.id)).status).toBe(200);
    const adminUser = await t.prisma.user.findFirstOrThrow({ where: { phone: admin.phone } });
    expect(await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: b.id, toStatus: 'LOADED' } })).toMatchObject({ actorId: adminUser.id, actorRole: 'ADMIN' });
    expect((await t.http().get('/deals/admin/awaiting-loading').set('Authorization', bearer(admin))).body).toEqual([]);
    // uchinchi bitim: fermerning o'zi
    const c = await deal();
    expect((await t.http().get('/deals/admin/awaiting-loading').set('Authorization', bearer(admin))).body.map((x: any) => x.id)).toEqual([c.id]);
    expect((await loadReq(c.farmer, c.id)).status).toBe(200);
    expect(await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: c.id, toStatus: 'LOADED' } })).toMatchObject({ actorRole: 'FARMER' });
  });

  it("bosqichli bitimda haydovchi yukni faqat bo'nak tasdiqlangach oladi (escrow HELD shart emas)", async () => {
    const a = await deal({ deposit: false });
    const driver = await registerDriver(t.http, { capacityKg: 5000 });
    const sid = (await t.prisma.shipment.findFirstOrThrow({ where: { bookingId: a.id } })).id;
    expect((await t.http().post(`/shipments/${sid}/accept`).set('Authorization', bearer(driver))).status).toBe(409);
    await receipt(a.market, a.id, 'deposit');
    await click(`dp:y:${(await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: a.id } })).id}`);
    expect((await t.http().post(`/shipments/${sid}/accept`).set('Authorization', bearer(driver))).status).toBeLessThan(300);
  });

  it("admin statistikasi: KYC'si PENDING/yo'q tomon bilan to'lov bosqichidan o'tgan bitimlar soni", async () => {
    const admin = await createAdmin(t);
    const a = await deal(); // bo'nak cheki yuborilgan (to'lov bosqichi)
    await t.prisma.user.updateMany({ where: { phone: a.market.phone }, data: { kycStatus: 'PENDING' } });
    const st = await t.http().get('/admin/stats').set('Authorization', bearer(admin));
    expect(st.body.kyc).toMatchObject({ pendingDeals: 1, missingDeals: 1, mode: 'warn' });
    await t.prisma.user.updateMany({ where: { phone: a.farmer.phone }, data: { kycStatus: 'VERIFIED' } });
    await t.prisma.user.updateMany({ where: { phone: a.market.phone }, data: { kycStatus: 'VERIFIED' } });
    expect((await t.http().get('/admin/stats').set('Authorization', bearer(admin))).body.kyc).toMatchObject({ pendingDeals: 0, missingDeals: 0 });
  });

  it('admin «Ochiq nizolar»: fermer yoki xaridor foydasiga hal qiladi, sabab majburiy, DealHistory va xabar (1 martadan)', async () => {
    const admin = await createAdmin(t);
    const openDispute = async () => {
      const d = await deal();
      await link(d.farmer, `7${Math.floor(Math.random() * 1e6)}`); await link(d.market, `8${Math.floor(Math.random() * 1e6)}`);
      expect((await loadReq(d.farmer, d.id)).status).toBe(200);
      await t.prisma.shipment.update({ where: { bookingId: d.id }, data: { status: 'DELIVERED', deliveredAt: new Date(Date.now() - 600_000) } });
      const r = await t.http().post(`/deals/${d.id}/dispute`).set('Authorization', bearer(d.market)).field('spoilagePercent', '40').field('note', 'chirigan').attach('photos', img(), 'x.png');
      expect(r.status).toBe(200);
      return d;
    };
    const a = await openDispute();
    const list = await t.http().get('/deals/admin/disputes').set('Authorization', bearer(admin));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ id: a.id, allowedSpoilagePercent: expect.anything(), farmer: expect.objectContaining({ name: expect.any(String) }) });
    expect(list.body[0].loadingPhotos).toHaveLength(3);
    expect(list.body[0].deliveryPhotos.length).toBeGreaterThanOrEqual(1);
    const resolve = (id: string, body: object) => t.http().post(`/deals/${id}/dispute/resolve`).set('Authorization', bearer(admin)).send(body);
    expect((await resolve(a.id, { kind: 'FULL' })).status).toBe(400); // sabab majburiy
    expect((await resolve(a.id, { kind: 'PARTIAL', note: 'qisman' })).status).toBe(400); // summa majburiy
    const before = await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } });
    const part = await resolve(a.id, { kind: 'PARTIAL', note: 'Rasmlar nobud 40% ni tasdiqlaydi', refundAmount: 20000 });
    expect(part.status).toBe(200);
    expect(part.body).toMatchObject({ disputeStatus: 'RESOLVED_PARTIAL', refundAmount: 20000 });
    const row = await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } });
    expect(Number(row.disputeRefundAmount)).toBe(20000);
    expect(Number(row.remainingAmount)).toBe(Math.max(0, Number(before.remainingAmount) - 20000));
    expect(row.disputeResolutionNote).toContain('nobud');
    expect(await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: a.id, toStatus: 'RESOLVED_PARTIAL' } })).toMatchObject({ actorRole: 'ADMIN' });
    expect((await resolve(a.id, { kind: 'FULL', note: 'qayta' })).status).toBe(409); // ikki marta hal qilinmaydi
    await notify.flush();
    expect(sent.filter((s) => s.text.includes('Nizo qisman hal qilindi'))).toHaveLength(2); // fermer + xaridor, har biriga 1 marta
    // fermer foydasiga
    const b = await openDispute();
    expect((await resolve(b.id, { kind: 'FULL', note: "Nobud ruxsat etilgan doirada" })).status).toBe(200);
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: b.id } })).disputeStatus).toBe('RESOLVED_FULL');
    expect(await t.prisma.dealHistory.count({ where: { dealId: b.id, toStatus: 'RESOLVED_FULL' } })).toBe(1);
    await notify.flush();
    expect(sent.filter((s) => s.text.includes('fermer foydasiga'))).toHaveLength(2);
    expect((await t.http().get('/deals/admin/disputes').set('Authorization', bearer(admin))).body).toEqual([]);
  });
});
