import { randomBytes } from 'crypto';
import { DealExpiryService } from '../src/deal/deal-expiry.service';
import { NotificationService } from '../src/telegram/notification.service';
import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { TelegramBotService } from '../src/telegram/telegram-bot.service';
import { approve, book, bearer, bootApp, createAdmin, createProduct, registerDriver, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

const FAKE_TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const ADMIN_CHAT = '-1001234567890';
const PNG_HEAD = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const img = () => Buffer.concat([PNG_HEAD, randomBytes(24)]);

describe("Bildirishnoma holatlari, qo'lda qaytarish va bosqichli bitim oqimlari: bekor qilish, muddat, haydovchi almashtirish, qisman qabul (e2e)", () => {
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


  const pay = (who: any) => t.http().post('/payments/refund').set('Authorization', bearer(who));
  const driverAccept = (drv: any, id: string) => t.http().post(`/shipments/${id}/accept`).set('Authorization', bearer(drv));
  const shipOf = (dealId: string) => t.prisma.shipment.findFirstOrThrow({ where: { bookingId: dealId } });

  it("Telegram xato bersa NotificationLog FAILED (attempts, lastError), qayta urinishda SENT; SENT qayta ketmaydi; 3 urinishdan keyin to'xtaydi; admin retry", async () => {
    const farmer = await registerFarmer(t.http); await link(farmer, '901');
    const uid = (await t.prisma.user.findFirstOrThrow({ where: { phone: farmer.phone } })).id;
    const api: any = t.app.get(TELEGRAM_API); const ok = api.sendMessage;
    let fail = true;
    api.sendMessage = async (chatId: string, text: string) => { if (fail) throw new Error('Telegram 502 Bad Gateway'); sent.push({ chatId, text }); };
    const key = `booking:K1:DEPOSIT_APPROVED:${uid}`;
    expect(await notify.sendOnce('booking', 'K1', 'DEPOSIT_APPROVED', [uid], 'bir')).toBe(0);
    let row = await t.prisma.notificationLog.findUniqueOrThrow({ where: { idempotencyKey: key } });
    expect(row).toMatchObject({ status: 'FAILED', attempts: 1, sentAt: null });
    expect(row.lastError).toContain('502');
    expect(textsTo('901')).toHaveLength(0);
    fail = false; // qayta urinish -> SENT
    expect(await notify.sendOnce('booking', 'K1', 'DEPOSIT_APPROVED', [uid], 'bir')).toBe(1);
    row = await t.prisma.notificationLog.findUniqueOrThrow({ where: { idempotencyKey: key } });
    expect(row).toMatchObject({ status: 'SENT', attempts: 1 }); expect(row.sentAt).not.toBeNull();
    expect(await notify.sendOnce('booking', 'K1', 'DEPOSIT_APPROVED', [uid], 'bir')).toBe(0); // SENT: o'tkazib yuboriladi
    expect(textsTo('901')).toHaveLength(1);
    // 3 urinishdan keyin avtomatik qayta urinish to'xtaydi; admin `force` bilan qayta yuboradi
    fail = true;
    for (let i = 0; i < 5; i++) await notify.sendOnce('booking', 'K2', 'FINAL_APPROVED', [uid], 'ikki');
    const k2 = await t.prisma.notificationLog.findFirstOrThrow({ where: { entityId: 'K2' } });
    expect(k2).toMatchObject({ status: 'FAILED', attempts: 3 });
    fail = false;
    const admin = await createAdmin(t);
    const list = await t.http().get('/admin/notifications/failed').set('Authorization', bearer(admin));
    expect(list.body).toHaveLength(1); expect(list.body[0]).toMatchObject({ entityId: 'K2', attempts: 3 });
    expect((await t.http().post('/admin/notifications/retry').set('Authorization', bearer(farmer)).send({})).status).toBe(403);
    const plain = await t.http().post('/admin/notifications/retry').set('Authorization', bearer(admin)).send({});
    expect(plain.body).toMatchObject({ retried: 0, sent: 0 }); // limitdan oshgan: force kerak
    const res = await t.http().post('/admin/notifications/retry').set('Authorization', bearer(admin)).send({ force: true });
    expect(res.status).toBe(200); expect(res.body).toMatchObject({ retried: 1, sent: 1, failed: 0 });
    expect((await t.prisma.notificationLog.findFirstOrThrow({ where: { entityId: 'K2' } })).status).toBe('SENT');
    expect(textsTo('901').map((x) => x.text)).toEqual(['bir', 'ikki']);
    expect((await t.http().post('/admin/notifications/retry').set('Authorization', bearer(admin)).send({ force: true })).body.retried).toBe(0);
    api.sendMessage = ok;
  });

  it("RESOLVED_PARTIAL: qaytarish qoldiqdan oshsa manualRefundStatus=PENDING yoziladi, admin izoh bilan COMPLETED qiladi; qoldiqdan oshmasa yozilmaydi", async () => {
    const admin = await createAdmin(t);
    const open = async () => {
      const d = await deal(); await link(d.market, `8${Math.floor(Math.random() * 1e6)}`);
      expect((await loadReq(d.farmer, d.id)).status).toBe(200);
      await t.prisma.shipment.update({ where: { bookingId: d.id }, data: { status: 'DELIVERED', deliveredAt: new Date(Date.now() - 600_000) } });
      expect((await t.http().post(`/deals/${d.id}/dispute`).set('Authorization', bearer(d.market)).field('spoilagePercent', '40').field('note', 'chirigan').attach('photos', img(), 'x.png')).status).toBe(200);
      return d;
    };
    const resolve = (id: string, body: object) => t.http().post(`/deals/${id}/dispute/resolve`).set('Authorization', bearer(admin)).send(body);
    const a = await open();
    const before = await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } });
    const rem = Number(before.remainingAmount);
    const r = await resolve(a.id, { kind: 'PARTIAL', note: 'Nobud tasdiqlandi', refundAmount: rem + 50_000 });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ manualRefundAmount: 50_000, manualRefundStatus: 'PENDING' });
    let row = await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } });
    expect(row).toMatchObject({ manualRefundStatus: 'PENDING' }); expect(Number(row.manualRefundAmount)).toBe(50_000); expect(Number(row.remainingAmount)).toBe(0);
    expect(row.manualRefundReason).toContain("qo'lda");
    const stats = await t.http().get('/admin/stats').set('Authorization', bearer(admin));
    expect(stats.body.manualRefunds).toMatchObject({ pending: 1 }); expect(Number(stats.body.manualRefunds.pendingAmount)).toBe(50_000);
    const list = await t.http().get('/deals/admin/manual-refunds').set('Authorization', bearer(admin));
    expect(list.body).toHaveLength(1); expect(list.body[0]).toMatchObject({ id: a.id, status: 'PENDING', farmer: expect.objectContaining({ name: expect.any(String) }) });
    const done = (body: object, who: any = admin) => t.http().post(`/deals/${a.id}/manual-refund/complete`).set('Authorization', bearer(who)).send(body);
    expect((await done({ note: 'x' })).status).toBe(400); // izoh majburiy
    expect((await done({ note: 'Karta 8600... ga qaytarildi' }, a.market)).status).toBe(403);
    await link(a.market, '9501');
    const ok = await done({ note: 'Operator Ali, 25.12, Uzcard 8600****1234, chek #77' });
    expect(ok.status).toBe(200); expect(ok.body).toMatchObject({ manualRefundStatus: 'COMPLETED', amount: 50_000 });
    row = await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } });
    expect(row).toMatchObject({ manualRefundStatus: 'COMPLETED', manualRefundCompletedBy: expect.any(String) }); expect(row.manualRefundCompletedAt).not.toBeNull(); expect(row.manualRefundNote).toContain('chek #77');
    expect(await t.prisma.dealHistory.count({ where: { dealId: a.id, toStatus: 'MANUAL_REFUND_COMPLETED' } })).toBe(1);
    expect((await done({ note: 'qayta yopish' })).status).toBe(409);
    expect((await t.http().get('/deals/admin/manual-refunds').set('Authorization', bearer(admin))).body).toEqual([]);
    expect((await t.http().get('/deals/admin/manual-refunds?status=COMPLETED').set('Authorization', bearer(admin))).body).toHaveLength(1);
    await notify.flush();
    expect(textsTo('9501').filter((x) => x.text.includes('qaytarildi'))).toHaveLength(1);
    // qoldiqdan oshmasa: qo'lda qaytarish yozilmaydi
    const b = await open();
    expect((await resolve(b.id, { kind: 'PARTIAL', note: 'Kichik nobud', refundAmount: 1000 })).body).toMatchObject({ manualRefundAmount: 0, manualRefundStatus: 'NONE' });
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: b.id } })).manualRefundStatus).toBe('NONE');
  });

  it("bekor qilish: bo'nak to'lanmagan -> pulsiz; to'langan -> qo'lda qaytarish PENDING; haydovchi biriktirilgach xaridor 409; chek tekshiruvda faqat admin", async () => {
    const admin = await createAdmin(t);
    // 1) bo'nak to'lanmagan: xaridor bekor qiladi
    const a = await deal({ deposit: false });
    const stock = (await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id }, select: { product: { select: { quantityKg: true } } } })).product.quantityKg;
    const c1 = await pay(a.market).send({ bookingId: a.id });
    expect(c1.status).toBeLessThan(300);
    expect(await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } })).toMatchObject({ status: 'CANCELLED', dealStage: 'CANCELLED', manualRefundStatus: 'NONE' });
    expect((await shipOf(a.id)).status).toBe('CANCELLED');
    expect((await t.prisma.payment.findUniqueOrThrow({ where: { bookingId: a.id } })).status).toBe('CANCELLED');
    expect(Number((await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id }, select: { product: { select: { quantityKg: true } } } })).product.quantityKg)).toBe(Number(stock) + 100);
    expect(await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: a.id, toStatus: 'CANCELLED' } })).toMatchObject({ actorRole: 'MARKET' });
    expect((await pay(a.market).send({ bookingId: a.id })).status).toBeLessThan(500); // takror: xavfsiz (500 emas)
    expect(await t.prisma.dealHistory.count({ where: { dealId: a.id, toStatus: 'CANCELLED' } })).toBe(1);
    // 2) bo'nak to'langan, haydovchi yo'q: xaridor bekor qiladi -> qo'lda qaytarish
    const b = await deal(); await link(b.market, '9601');
    const c2 = await pay(b.market).send({ bookingId: b.id });
    expect(c2.status).toBeLessThan(300);
    const rb = await t.prisma.booking.findUniqueOrThrow({ where: { id: b.id }, include: { dealPayments: true } });
    expect(rb).toMatchObject({ dealStage: 'CANCELLED', manualRefundStatus: 'PENDING' });
    expect(Number(rb.manualRefundAmount)).toBe(Number(rb.depositAmount));
    expect((await t.http().get('/deals/admin/manual-refunds').set('Authorization', bearer(admin))).body.map((x: any) => x.id)).toContain(b.id);
    await notify.flush();
    expect(textsTo('9601').filter((x) => x.text.includes('qo\'lda qaytariladi'))).toHaveLength(1);
    // 3) haydovchi biriktirilgan: xaridor 409, fermer/admin bekor qila oladi, yuk CANCELLED
    const c = await deal(); const drv = await registerDriver(t.http, { capacityKg: 5000 });
    expect((await driverAccept(drv, (await shipOf(c.id)).id)).status).toBeLessThan(300);
    expect((await pay(c.market).send({ bookingId: c.id })).status).toBe(409);
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: c.id } })).dealStage).toBe('DEPOSIT_PAID');
    expect((await pay(c.farmer).send({ bookingId: c.id })).status).toBeLessThan(300);
    expect((await shipOf(c.id)).status).toBe('CANCELLED');
    expect(await t.prisma.booking.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ dealStage: 'CANCELLED', manualRefundStatus: 'PENDING' });
    // 4) yo'lga chiqqan yuk: hech kim bekor qila olmaydi (nizo orqali)
    const e = await deal(); const drv2 = await registerDriver(t.http, { capacityKg: 5000 });
    await driverAccept(drv2, (await shipOf(e.id)).id);
    await t.prisma.shipment.updateMany({ where: { bookingId: e.id }, data: { status: 'IN_TRANSIT' } });
    expect((await pay(admin).send({ bookingId: e.id })).status).toBe(409);
    // 5) chek tekshiruvda: xaridor 409, admin bekor qiladi va chek rad etiladi
    const f = await deal({ deposit: false }); await receipt(f.market, f.id, 'deposit');
    expect((await pay(f.market).send({ bookingId: f.id })).status).toBe(409);
    expect((await pay(admin).send({ bookingId: f.id })).status).toBeLessThan(300);
    expect((await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: f.id } })).status).toBe('REJECTED');
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: f.id } })).dealStage).toBe('CANCELLED');
    // begona foydalanuvchi: 404
    const g = await deal({ deposit: false }); const other = await registerMarket(t.http);
    expect((await pay(other).send({ bookingId: g.id })).status).toBe(404);
  });

  it("muddati o'tgan bron: bo'nak to'lanmagan bitim sweep bilan bekor qilinadi; chek yuborilgan yoki bo'nak to'langan bitimga tegilmaydi", async () => {
    const expiry = t.app.get(DealExpiryService);
    const stale = await deal({ deposit: false }); await link(stale.farmer, '9701');
    const underReview = await deal({ deposit: false }); await receipt(underReview.market, underReview.id, 'deposit');
    const paid = await deal();
    const fresh = await deal({ deposit: false });
    const old = new Date(Date.now() - 49 * 3_600_000);
    await t.prisma.booking.updateMany({ where: { id: { in: [stale.id, underReview.id, paid.id] } }, data: { decidedAt: old } });
    expect(await expiry.sweep()).toBe(1);
    expect(await t.prisma.booking.findUniqueOrThrow({ where: { id: stale.id } })).toMatchObject({ status: 'CANCELLED', dealStage: 'CANCELLED', manualRefundStatus: 'NONE' });
    expect((await shipOf(stale.id)).status).toBe('CANCELLED');
    expect(await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: stale.id, toStatus: 'CANCELLED' } })).toMatchObject({ actorRole: 'SYSTEM' });
    for (const x of [underReview, paid, fresh]) expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: x.id } })).dealStage).not.toBe('CANCELLED');
    expect(await expiry.sweep()).toBe(0); // takroriy sweep: hech narsa o'zgarmaydi
    await notify.flush();
    expect(textsTo('9701').filter((x) => x.text.includes('bekor qilindi'))).toHaveLength(1);
  });

  it("haydovchi almashtirish: yuk qaytarilganda bosqich saqlanadi, jurnalga yoziladi, yangi haydovchi qabul qiladi; bo'nak to'lanmagan bitimda qabul 409", async () => {
    const d1 = await registerDriver(t.http, { capacityKg: 5000 }), d2 = await registerDriver(t.http, { capacityKg: 5000 });
    const unpaid = await deal({ deposit: false });
    expect((await driverAccept(d1, (await shipOf(unpaid.id)).id)).status).toBe(409);
    const a = await deal(); const sid = (await shipOf(a.id)).id;
    expect((await driverAccept(d1, sid)).status).toBeLessThan(300);
    expect((await loadReq(d1, a.id)).status).toBe(200); // eski haydovchi yuklash dalilini yubordi (LOADED)
    const rel = await t.http().post(`/shipments/${sid}/release`).set('Authorization', bearer(d1));
    expect(rel.status).toBeLessThan(300);
    expect(await shipOf(a.id)).toMatchObject({ status: 'OPEN', driverId: null });
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } })).dealStage).toBe('LOADED'); // bosqich saqlanadi
    expect(await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: a.id, actorRole: 'DRIVER', note: { contains: 'qaytardi' } } })).toMatchObject({ fromStatus: 'LOADED', toStatus: 'LOADED' });
    expect((await driverAccept(d1, sid)).status).toBeLessThan(300); // ochiq yuk yana ko'rinadi/olinadi
    await t.http().post(`/shipments/${sid}/release`).set('Authorization', bearer(d1));
    expect((await driverAccept(d2, sid)).status).toBeLessThan(300);
    expect((await shipOf(a.id)).driverId).not.toBeNull();
    const open = await t.http().get('/shipments/available').set('Authorization', bearer(d2));
    expect(open.status).toBe(200);
  });

  it("qisman yetkazish (partial-accept): bosqichli bitimda aniq 409 «Nizo ochish» ko'rsatmasi bilan (HELD izlanmaydi)", async () => {
    const a = await deal(); const drv = await registerDriver(t.http, { capacityKg: 5000 });
    const sid = (await shipOf(a.id)).id;
    await driverAccept(drv, sid);
    await t.prisma.shipment.update({ where: { id: sid }, data: { status: 'IN_TRANSIT', deliveryPin: '4321' } });
    const r = await t.http().post(`/orders/${sid}/partial-accept`).set('Authorization', bearer(a.market)).field('acceptedQuantity', '50').field('rejectionReason', 'DAMAGED_IN_TRANSIT').field('pin', '4321').attach('photos', img(), 'x.png');
    expect(r.status).toBe(409);
    expect(JSON.stringify(r.body)).toContain('Nizo ochish');
  });

  it("aylanma (GMV) bir xil asosda — faqat MAHSULOT summasi (legacy ham, bosqichli ham); yetkazish/xizmat alohida; ishonch balli faqat COMPLETED da oshadi, bo'nak alohida statistika", async () => {
    const admin = await createAdmin(t);
    const stats = async () => (await t.http().get('/admin/stats').set('Authorization', bearer(admin))).body.payments;
    expect(Number((await stats()).volume)).toBe(0);
    const a = await deal({ deposit: false }); await link(a.market, '9801');
    const pay0 = await t.prisma.payment.findUniqueOrThrow({ where: { bookingId: a.id } });
    const gross = Number(pay0.amount) + Number(pay0.deliveryFee) + Number(pay0.serviceFee) + Number(pay0.hubFee);
    const near = (x: number, y: number) => expect(Math.abs(x - y)).toBeLessThanOrEqual(0.02);
    expect(Number((await stats()).staged.total)).toBe(0); // chek yuborilmagan / tekshiruvda: aylanmaga kirmaydi
    await receipt(a.market, a.id, 'deposit');
    expect(Number((await stats()).staged.total)).toBe(0);
    await click(`dp:y:${(await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: a.id } })).id}`);
    const bk = await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } });
    const ratio = Number(bk.depositAmount) / gross;
    let st = await stats();
    near(Number(st.staged.depositAmount), Number(pay0.amount) * ratio); // faqat mahsulot ulushi (bo'nak 15% → mahsulotning 15%)
    near(Number(st.staged.deliveryTotal), Number(pay0.deliveryFee) * ratio);
    near(Number(st.staged.serviceFeeTotal), Number(pay0.serviceFee) * ratio);
    near(Number(st.staged.grossPaid), Number(bk.depositAmount));
    near(Number(st.volume), Number(st.staged.total)); expect(Number(st.legacyVolume)).toBe(0);
    near(Number(st.deliveryTotal), Number(st.staged.deliveryTotal)); near(Number(st.serviceFeeTotal), Number(st.staged.serviceFeeTotal));
    expect(Number(st.volume)).toBeLessThan(Number(bk.depositAmount)); // yetkazish/xizmat kirmagani uchun to'langan jamidan kam
    expect(st.staged.deals).toBe(1);
    const trust = async (who: any) => (await t.http().get('/trust/me').set('Authorization', bearer(who))).body;
    const badge = (tr: any) => tr.badges.find((b: any) => b.id === 'escrow_master');
    let tm = await trust(a.market);
    expect(tm.depositPaidCount).toBe(1); // bo'nak to'lagan — alohida statistika
    expect(badge(tm).current).toBe(0); // lekin to'liq ishonch balli hali oshmadi
    // fermer ham ko'radi: bron kartasi (/bookings/incoming) va ommaviy /trust/user/:id
    const inc = (await t.http().get('/bookings/incoming').set('Authorization', bearer(a.farmer))).body;
    expect(inc.find((x: any) => x.id === a.id).market.trust.depositPaidCount).toBe(1);
    const mu = await t.prisma.market.findFirstOrThrow({ where: { bookings: { some: { id: a.id } } }, select: { userId: true } });
    expect((await t.http().get(`/trust/user/${mu.userId}`).set('Authorization', bearer(a.farmer))).body.depositPaidCount).toBe(1);
    // yetkazildi -> qoldiq to'lov cheki -> tasdiqlash (COMPLETED)
    await link(a.farmer, '9802');
    expect((await loadReq(a.farmer, a.id)).status).toBe(200);
    await t.prisma.shipment.update({ where: { bookingId: a.id }, data: { status: 'DELIVERED', deliveredAt: new Date(Date.now() - 3 * 3_600_000) } });
    await t.prisma.booking.update({ where: { id: a.id }, data: { dealStage: 'FINAL_PENDING' } });
    expect((await receipt(a.market, a.id, 'final')).status).toBe(200);
    const fp = await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: a.id, paymentStage: 'FINAL' } });
    tm = await trust(a.market); expect(badge(tm).current).toBe(0); // chek yuborildi, hali yakunlanmadi
    await Promise.all([click(`dp:y:${fp.id}`), click(`dp:y:${fp.id}`)]);
    await click(`dp:y:${fp.id}`);
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: a.id } })).dealStage).toBe('COMPLETED');
    st = await stats();
    near(Number(st.staged.total), Number(pay0.amount)); // bo'nak + qoldiq mahsulot ulushi = mahsulot summasi (bir martadan)
    near(Number(st.volume), Number(pay0.amount)); near(Number(st.staged.grossPaid), gross);
    near(Number(st.staged.deliveryTotal), Number(pay0.deliveryFee)); near(Number(st.staged.serviceFeeTotal), Number(pay0.serviceFee));
    tm = await trust(a.market); const tf = await trust(a.farmer);
    expect(badge(tm).current).toBe(1); expect(tm.depositPaidCount).toBe(1);
    expect(tm.deals).toBe(1); expect(tf.deals).toBe(1);
    // bekor qilingan bitimning bo'nagi aylanma ham, trust ham emas
    const c = await deal();
    expect(Number((await stats()).staged.total)).toBeGreaterThan(Number(pay0.amount));
    expect((await pay(c.market).send({ bookingId: c.id })).status).toBeLessThan(300);
    near(Number((await stats()).staged.total), Number(pay0.amount));
    expect((await trust(c.market)).depositPaidCount).toBe(0);
    expect((await t.http().get('/reports/admin.xlsx').set('Authorization', bearer(admin))).status).toBe(200);
  });

  it("fermer FARMER_RESPONSE_TTL_HOURS ichida javob bermagan PENDING bron sweep'da bekor qilinadi: ombor qoldig'i qaytadi, DealHistory, xabar 1 marta; tasdiqlangan bron va yangi bronga tegilmaydi", async () => {
    const expiry = t.app.get(DealExpiryService);
    const farmer = await registerFarmer(t.http), market = await registerMarket(t.http);
    await link(farmer, '9901'); await link(market, '9902');
    const product = await createProduct(t.http, farmer);
    const qty = async () => Number((await t.prisma.product.findUniqueOrThrow({ where: { id: product.id } })).quantityKg);
    const start = await qty();
    const stale = await book(t.http, market, product.id, 100), fresh = await book(t.http, market, product.id, 50), approved = await book(t.http, market, product.id, 30);
    await approve(t.http, farmer, approved.body.id);
    expect(await qty()).toBe(start - 180);
    const old = new Date(Date.now() - 13 * 3_600_000);
    await t.prisma.booking.updateMany({ where: { id: { in: [stale.body.id, approved.body.id] } }, data: { createdAt: old } });
    expect(await expiry.sweepFarmerNoResponse()).toBe(1);
    expect(await t.prisma.booking.findUniqueOrThrow({ where: { id: stale.body.id } })).toMatchObject({ status: 'CANCELLED' });
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: fresh.body.id } })).status).toBe('PENDING'); // 12 soat o'tmagan
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: approved.body.id } })).status).toBe('APPROVED'); // fermer javob bergan
    expect(await qty()).toBe(start - 80); // 100 kg e'longa qaytdi
    expect(await t.prisma.dealHistory.findFirstOrThrow({ where: { dealId: stale.body.id, toStatus: 'CANCELLED' } })).toMatchObject({ changedBy: 'SYSTEM', fromStatus: 'PENDING' });
    expect(await expiry.sweepFarmerNoResponse()).toBe(0); // takroriy sweep
    await notify.flush();
    for (const chat of ['9901', '9902']) expect(textsTo(chat).filter((x) => x.text.includes('12 soat ichida javob bermagani uchun bron avtomatik bekor qilindi'))).toHaveLength(1);
    expect(await t.prisma.notificationLog.count({ where: { entityId: stale.body.id, event: 'BOOKING_EXPIRED', status: 'SENT' } })).toBe(2);
    // fermer kech tasdiqlashga urinsa: bron allaqachon bekor
    expect((await t.http().patch(`/bookings/${stale.body.id}/approve`).set('Authorization', bearer(farmer))).status).toBe(409);
  });
});
