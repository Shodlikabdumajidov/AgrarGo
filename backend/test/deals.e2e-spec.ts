import { randomBytes } from 'crypto';
import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { TelegramBotService } from '../src/telegram/telegram-bot.service';
import { approve, book, bearer, bootApp, createAdmin, createProduct, nextPhone, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

const FAKE_TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const ADMIN_CHAT = '-1001234567890';
const PNG_HEAD = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const img = () => Buffer.concat([PNG_HEAD, randomBytes(24)]); // har safar boshqa chek (xesh farq qiladi)

describe('Bitim: bosqichli to\'lov, chek xeshi, partiyalar, nizo qoidalari, SMS limiti (e2e)', () => {
  let t: TestApp;
  let photos: { caption: string; kb: any }[];
  let bot: TelegramBotService;

  beforeAll(async () => {
    t = await bootApp({
      TELEGRAM_BOT_TOKEN: FAKE_TOKEN, PAYMENT_MODE: 'manual', PAYMENT_CARD_NUMBER: '8600123412341234', PAYMENT_CARD_HOLDER: 'AGRARGO LLC',
      ADMIN_PAYMENTS_CHAT_ID: ADMIN_CHAT, ADMIN_PAYMENTS_USER_IDS: '777',
    });
    const api: any = t.app.get(TELEGRAM_API);
    api.sendMessage = async () => undefined;
    api.sendPhoto = async (_c: string, _f: unknown, caption: string, kb: any) => { photos.push({ caption, kb }); return 4242; };
    api.editCaption = async () => undefined;
    api.answerCallbackQuery = async () => undefined;
    bot = t.app.get(TelegramBotService);
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); photos = []; });

  const click = (data: string) => bot.handleCallback({ id: 'cb', data, from: { id: 777 }, message: { message_id: 4242, chat: { id: Number(ADMIN_CHAT), type: 'supergroup' } } } as any);

  async function setup(extra: Record<string, unknown> = {}) {
    const farmer = await registerFarmer(t.http);
    const market = await registerMarket(t.http);
    const product = await createProduct(t.http, farmer, extra);
    const bk = await book(t.http, market, product.id, 100);
    await approve(t.http, farmer, bk.body.id);
    return { farmer, market, product, bookingId: bk.body.id as string };
  }
  const receipt = (market: any, id: string, stage: 'deposit' | 'final', buf: Buffer = img()) =>
    t.http().post(`/deals/${id}/payments/${stage}/receipt`).set('Authorization', bearer(market)).attach('receipt', buf, { filename: 'c.png', contentType: 'image/png' });
  const markDelivered = (bookingId: string, hoursAgo: number) =>
    t.prisma.shipment.update({ where: { bookingId }, data: { status: 'DELIVERED', deliveredAt: new Date(Date.now() - hoursAgo * 3_600_000) } });

  // ---- 1) receiptHash dublikati ----
  it('bir xil chek rasmi ikkinchi marta yuborilsa 409 «Bu chek avval yuborilgan» (escrow va bosqichli to\'lov)', async () => {
    const a = await setup();
    const same = img();
    const ok = await t.http().post(`/payments/manual/${a.bookingId}/proof`).set('Authorization', bearer(a.market)).attach('receipt', same, { filename: 'c.png', contentType: 'image/png' });
    expect(ok.status).toBe(200);
    const stored = await t.prisma.payment.findFirstOrThrow({ where: { bookingId: a.bookingId } });
    expect(stored.receiptHash).toMatch(/^[0-9a-f]{64}$/);
    const b = await setup();
    const dup = await t.http().post(`/payments/manual/${b.bookingId}/proof`).set('Authorization', bearer(b.market)).attach('receipt', same, { filename: 'c.png', contentType: 'image/png' });
    expect(dup.status).toBe(409);
    expect(dup.body.message).toBe('Bu chek avval yuborilgan');
    // bosqichli to'lovda ham o'sha chek ishlamaydi
    expect((await t.http().post(`/deals/${b.bookingId}/staged`).set('Authorization', bearer(b.market)).send({ depositPercent: 15 })).status).toBe(200);
    const dup2 = await receipt(b.market, b.bookingId, 'deposit', same);
    expect(dup2.status).toBe(409);
    expect(dup2.body.message).toBe('Bu chek avval yuborilgan');
    expect(await t.prisma.dealPayment.count()).toBe(0);
  });

  // ---- bosqichli to'lov to'liq oqim ----
  it("bo'nak -> tasdiq -> yuklash dalili -> qabul -> qoldiq -> yakun; har o'tish DealHistory'da, holat faqat tasdiqdan keyin", async () => {
    const { farmer, market, bookingId } = await setup();
    const st = await t.http().post(`/deals/${bookingId}/staged`).set('Authorization', bearer(market)).send({ depositPercent: 25 });
    expect(st.status).toBe(400); // 10-20% oralig'i
    const ok = await t.http().post(`/deals/${bookingId}/staged`).set('Authorization', bearer(market)).send({ depositPercent: 15 });
    expect(ok.status).toBe(200);
    expect(ok.body.dealStage).toBe('DEPOSIT_PENDING');
    expect(Number(ok.body.depositAmount) + Number(ok.body.remainingAmount)).toBeGreaterThan(0);

    // bo'nak tasdiqlanmaguncha yuklab bo'lmaydi
    const loadReq = () => t.http().post(`/deals/${bookingId}/loading`).set('Authorization', bearer(farmer))
      .field('weightKg', '100').attach('overview', img(), 'a.png').attach('closeup', img(), 'b.png').attach('scale', img(), 'c.png');
    expect((await loadReq()).status).toBe(409);

    const r = await receipt(market, bookingId, 'deposit');
    expect(r.status).toBe(200);
    expect(photos[0].kb[0].map((b: any) => b.callback)).toEqual([expect.stringMatching(/^dp:y:/), expect.stringMatching(/^dp:n:/)]);
    const dp = await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: bookingId } });
    expect(dp).toMatchObject({ status: 'PENDING', paymentStage: 'DEPOSIT', receiptImage: `tg:${ADMIN_CHAT}:4242` });
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).dealStage).toBe('DEPOSIT_PENDING'); // tasdiqdan oldin o'zgarmaydi
    await click(`dp:y:${dp.id}`);
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).dealStage).toBe('DEPOSIT_PAID');
    expect((await t.prisma.dealPayment.findUniqueOrThrow({ where: { id: dp.id } })).verifiedBy).toBe('TG:777');

    // 3 ta rasm majburiy
    const two = await t.http().post(`/deals/${bookingId}/loading`).set('Authorization', bearer(farmer)).field('weightKg', '100').attach('overview', img(), 'a.png').attach('closeup', img(), 'b.png');
    expect(two.status).toBe(400);
    const loaded = await loadReq();
    expect(loaded.status).toBe(200);
    expect(loaded.body.dealStage).toBe('LOADED');
    expect(loaded.body.loadingPhotos).toHaveLength(3);

    await markDelivered(bookingId, 0.1);
    const acc = await t.http().post(`/deals/${bookingId}/accept`).set('Authorization', bearer(market));
    expect(acc.status).toBe(200);
    expect(acc.body.dealStage).toBe('FINAL_PENDING');

    expect((await receipt(market, bookingId, 'final')).status).toBe(200);
    const fin = await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: bookingId, paymentStage: 'FINAL' } });
    await click(`dp:y:${fin.id}`);
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: bookingId } })).dealStage).toBe('COMPLETED');
    const hist = await t.prisma.dealHistory.findMany({ where: { dealId: bookingId }, orderBy: { createdAt: 'asc' } });
    expect(hist.filter((h) => h.fromStatus && h.fromStatus !== h.toStatus).map((h) => `${h.fromStatus}>${h.toStatus}`))
      .toEqual(['DEPOSIT_PENDING>DEPOSIT_PAID', 'DEPOSIT_PAID>LOADED', 'LOADED>DELIVERED', 'DELIVERED>FINAL_PENDING', 'FINAL_PENDING>COMPLETED']);
  });

  // ---- 2) partiyaga qo'shilish ----
  it("fermer partiyaga qo'shilsa collectedTons oshadi; maqsaddan oshmaydi; to'lganda FULL", async () => {
    const b = await t.prisma.shipmentBatch.create({ data: { route: 'Samarqand → Toshkent', productCategory: 'Pomidor', collectionDate: new Date(Date.now() + 3 * 86_400_000), targetTons: 10 } });
    const list = await t.http().get('/public/batches');
    expect(list.status).toBe(200);
    expect(list.body[0]).toMatchObject({ id: b.id, collectedTons: 0, targetTons: 10, status: 'OPEN' });
    const f1 = await registerFarmer(t.http), f2 = await registerFarmer(t.http), m = await registerMarket(t.http);
    expect((await t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(m)).send({ tons: 1 })).status).toBe(403); // faqat fermer
    const j1 = await t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(f1)).send({ tons: 3 });
    expect(j1.status).toBe(200);
    expect(j1.body.collectedTons).toBe(3);
    const j2 = await t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(f2)).send({ tons: 2.5 });
    expect(j2.body.collectedTons).toBe(5.5);
    expect(j2.body.farmers).toBe(2);
    expect((await t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(f1)).send({ tons: 8 })).status).toBe(409); // +5 > 4.5 t joy
    const full = await t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(f1)).send({ tons: 7.5 });
    expect(full.body).toMatchObject({ collectedTons: 10, status: 'FULL', remainingTons: 0 });
    expect((await t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(f2)).send({ tons: 3 })).status).toBe(409);
    expect(Number((await t.prisma.shipmentBatch.findUniqueOrThrow({ where: { id: b.id } })).collectedTons)).toBe(10);
  });

  it("ikki fermer BIR VAQTDA qo'shilganda targetTons dan oshib ketmaydi", async () => {
    const b = await t.prisma.shipmentBatch.create({ data: { route: 'Samarqand → Toshkent', productCategory: 'Pomidor', collectionDate: new Date(Date.now() + 86_400_000), targetTons: 10 } });
    const fs = await Promise.all([registerFarmer(t.http), registerFarmer(t.http), registerFarmer(t.http), registerFarmer(t.http)]);
    const rs = await Promise.all(fs.map((f) => t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(f)).send({ tons: 4 })));
    const ok = rs.filter((r) => r.status === 200).length;
    expect(ok).toBe(2); // 4+4=8 sig'adi, uchinchisi 12>10 sig'maydi
    expect(rs.filter((r) => r.status === 409)).toHaveLength(2);
    const row = await t.prisma.shipmentBatch.findUniqueOrThrow({ where: { id: b.id } });
    expect(Number(row.collectedTons)).toBe(8);
    expect(Number(row.collectedTons)).toBeLessThanOrEqual(Number(row.targetTons));
    const sum = await t.prisma.batchParticipation.aggregate({ where: { batchId: b.id }, _sum: { tons: true } });
    expect(Number(sum._sum.tons)).toBe(8);
  });

  it("bitta fermer bir partiyaga 2 marta qo'shilsa collectedTons ikki barobar oshmaydi (hajm almashtiriladi)", async () => {
    const b = await t.prisma.shipmentBatch.create({ data: { route: 'Samarqand → Toshkent', productCategory: 'Kartoshka', collectionDate: new Date(Date.now() + 86_400_000), targetTons: 20 } });
    const f = await registerFarmer(t.http);
    const join = (tons: number) => t.http().post(`/batches/${b.id}/join`).set('Authorization', bearer(f)).send({ tons });
    expect((await join(5)).body.collectedTons).toBe(5);
    expect((await join(5)).body.collectedTons).toBe(5); // takror — oshmaydi
    expect((await join(8)).body.collectedTons).toBe(8); // yangilash — farq bo'yicha
    expect((await join(2)).body.collectedTons).toBe(2); // kamaytirish ham mumkin
    // parallel takror ham bitta yozuv
    await Promise.all([join(6), join(6), join(6)]);
    expect(await t.prisma.batchParticipation.count({ where: { batchId: b.id } })).toBe(1);
    expect(Number((await t.prisma.shipmentBatch.findUniqueOrThrow({ where: { id: b.id } })).collectedTons)).toBe(6);
  });

  // ---- 3) disputeDeadline ----
  it("e'tiroz muddati (yetkazilgach +2 soat) o'tgach nizo ochish 409; muddat ichida nobud ruxsatdan oshsagina ochiladi", async () => {
    // pomidor: ruxsat etilgan nobud 12%
    const late = await setup({ name: 'Pomidor', category: 'Sabzavot' });
    expect(Number((await t.prisma.booking.findUniqueOrThrow({ where: { id: late.bookingId } })).allowedSpoilagePercent)).toBe(12);
    await markDelivered(late.bookingId, 3); // 3 soat oldin yetkazilgan: oyna yopiq
    const dispute = (m: any, id: string, pct: number) => t.http().post(`/deals/${id}/dispute`).set('Authorization', bearer(m)).field('spoilagePercent', String(pct)).attach('photos', img(), 'p.png');
    const closed = await dispute(late.market, late.bookingId, 40);
    expect(closed.status).toBe(409);
    expect(closed.body.message).toContain('muddati');
    expect((await t.prisma.booking.findUniqueOrThrow({ where: { id: late.bookingId } })).disputeStatus).toBe('NONE');

    const ok = await setup({ name: 'Pomidor', category: 'Sabzavot' });
    await markDelivered(ok.bookingId, 0.5);
    const within = await dispute(ok.market, ok.bookingId, 10); // 10% <= 12%
    expect(within.status).toBe(409);
    expect(within.body.message).toContain('12');
    const open = await dispute(ok.market, ok.bookingId, 20);
    expect(open.status).toBe(200);
    expect(open.body.disputeStatus).toBe('OPEN');
    expect(open.body.deliveryPhotos).toHaveLength(1);

    // qabul tasdiqlangach oyna yopiladi
    const acc = await setup({ name: 'Kartoshka', category: 'Sabzavot' });
    expect(Number((await t.prisma.booking.findUniqueOrThrow({ where: { id: acc.bookingId } })).allowedSpoilagePercent)).toBe(3);
    await markDelivered(acc.bookingId, 0.5);
    expect((await t.http().post(`/deals/${acc.bookingId}/accept`).set('Authorization', bearer(acc.market))).status).toBe(200);
    expect((await dispute(acc.market, acc.bookingId, 50)).status).toBe(409);
  });

  // ---- 4) SMS limitlari ----
  it("SMS: kodlar orasida kutish va sutkasiga 3 tadan ortiq kod yuborilmaydi", async () => {
    const phone = nextPhone();
    const t2 = await bootApp({ OTP_DAILY_LIMIT: '3', OTP_RESEND_COOLDOWN_SECONDS: '60' });
    try {
      const s = () => t2.http().post('/auth/send-otp').send({ phone, purpose: 'REGISTER' });
      expect((await s()).status).toBe(200);
      expect((await s()).status).toBe(429); // 60 soniya kutish
    } finally { await t2.close(); }
    const t3 = await bootApp({ OTP_DAILY_LIMIT: '3', OTP_RESEND_COOLDOWN_SECONDS: '5' });
    try {
      const p = nextPhone();
      const s = () => t3.http().post('/auth/send-otp').send({ phone: p, purpose: 'REGISTER' });
      for (let i = 0; i < 3; i++) {
        if (i) await new Promise((r) => setTimeout(r, 5200));
        expect((await s()).status).toBe(200);
      }
      await new Promise((r) => setTimeout(r, 5200));
      const fourth = await s();
      expect(fourth.status).toBe(429);
      expect(fourth.body.message).toContain('limiti');
      expect(await t3.prisma.otpSend.count({ where: { phone: p } })).toBe(3);
    } finally { await t3.close(); }
  }, 60_000);

  // ---- 3 tur narx, QR faqat standart yashik uchun ----
  it("QR-pasport faqat standart yashikda; qadoq bo'yicha alohida narx bronda qotiriladi; taklif soni fermerga ko'rinadi", async () => {
    const farmer = await registerFarmer(t.http);
    const market = await registerMarket(t.http);
    const bag: any = await createProduct(t.http, farmer, { packagingKind: 'BAG', priceBagPerKg: 4000, priceStdCratePerKg: undefined });
    expect(bag.passportCode).toBeNull();
    const std: any = await createProduct(t.http, farmer, { packagingKind: 'STANDARD_CRATE', priceBagPerKg: 4000, priceStdCratePerKg: 4400 });
    expect(std.passportCode).toMatch(/^AGR-/);
    const bk = await t.http().post('/bookings').set('Authorization', bearer(market)).send({ productId: std.id, quantityKg: 50, packagingKind: 'STANDARD_CRATE' });
    expect(bk.status).toBe(201);
    expect(Number(bk.body.pricePerKg)).toBe(4400);
    await t.http().post('/offers').set('Authorization', bearer(market)).send({ productId: bag.id, quantityKg: 100, pricePerKg: 3800 });
    await t.http().post('/offers').set('Authorization', bearer(market)).send({ productId: bag.id, quantityKg: 100, pricePerKg: 3900 }).catch(() => undefined);
    const mine = await t.http().get('/products').set('Authorization', bearer(farmer));
    const row = mine.body.find((x: any) => x.id === bag.id);
    expect(row.offerCount).toBeGreaterThanOrEqual(1);
    expect(Number(row.topOfferPricePerKg)).toBeGreaterThanOrEqual(3800);
  });

  // ---- KYC: warn / strict ----
  it("KYC_ENFORCE_MODE=warn to'lovni bloklamaydi (kycWarning), strict bloklaydi", async () => {
    const boot = (mode: string) => bootApp({ KYC_ENFORCE_MODE: mode, TELEGRAM_BOT_TOKEN: FAKE_TOKEN, PAYMENT_MODE: 'manual', ADMIN_PAYMENTS_CHAT_ID: ADMIN_CHAT, PAYMENT_CARD_NUMBER: '8600123412341234', PAYMENT_CARD_HOLDER: 'AGRARGO LLC' });
    const run = async (mode: string) => {
      const t2 = await boot(mode);
      try {
        const f = await registerFarmer(t2.http); // ro'yxatdan o'tish KYC'siz
        const m = await registerMarket(t2.http);
        const p = await createProduct(t2.http, f);
        const bk = await book(t2.http, m, p.id, 10);
        const ap = await t2.http().patch(`/bookings/${bk.body.id}/approve`).set('Authorization', bearer(f));
        const st = ap.status < 300 ? await t2.http().post(`/deals/${bk.body.id}/staged`).set('Authorization', bearer(m)).send({ depositPercent: 15 }) : null;
        return { ap, st };
      } finally { await t2.close(); }
    };
    const strict = await run('strict');
    expect(strict.ap.status).toBe(403);
    expect(strict.ap.body.message).toContain('KYC');
    const warn = await run('warn');
    expect(warn.ap.status).toBeLessThan(300);
    expect(warn.st!.status).toBe(200);
    expect(warn.st!.body.kycWarning).toBe(true);
    // strict: hujjat yuborilgach (PENDING) o'tadi
    const t3 = await boot('strict');
    try {
      const f = await registerFarmer(t3.http);
      await t3.prisma.user.updateMany({ where: { phone: f.phone }, data: { kycStatus: 'PENDING' } });
      const m = await registerMarket(t3.http); const p = await createProduct(t3.http, f); const bk = await book(t3.http, m, p.id, 10);
      expect((await t3.http().patch(`/bookings/${bk.body.id}/approve`).set('Authorization', bearer(f))).status).toBeLessThan(300);
    } finally { await t3.close(); }
  });

  // ---- operator e'loni ----
  it("operator fermer nomidan e'lon yaratganda createdByType=OPERATOR, statistika yangilanadi", async () => {
    const admin = await createAdmin(t);
    const farmer = await registerFarmer(t.http);
    await createProduct(t.http, farmer); // fermer o'zi
    const found = await t.http().get('/admin/operator-products/farmers').query({ q: farmer.phone.slice(-7) }).set('Authorization', bearer(admin));
    expect(found.status).toBe(200);
    expect(found.body[0].phone).toBe(farmer.phone);
    expect((await t.http().post('/admin/operator-products').set('Authorization', bearer(farmer)).send({})).status).toBe(403);
    const prod = { name: 'Olma', category: 'Meva', quantityKg: 300, pricePerKg: 6000, packagingKind: 'STANDARD_CRATE', priceStdCratePerKg: 6400 };
    const res = await t.http().post('/admin/operator-products').set('Authorization', bearer(admin)).send({ farmerPhone: farmer.phone, product: prod });
    expect(res.status).toBe(201);
    const row = await t.prisma.product.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(row.createdByType).toBe('OPERATOR');
    expect(row.createdByUserId).toBeTruthy();
    expect(row.passportCode).toMatch(/^AGR-/); // standart yashik -> QR-pasport
    expect(row.farmerId).toBeTruthy();
    const stats = await t.http().get('/admin/stats').set('Authorization', bearer(admin));
    expect(stats.body.listings).toMatchObject({ total: 2, byOperator: 1, byFarmer: 1, operatorPercent: 50 });
    expect((await t.http().post('/admin/operator-products').set('Authorization', bearer(admin)).send({ farmerPhone: '+998901112233', product: prod })).status).toBe(404);
  });

  // ---- chek nusxasi o'z saqlovimizda ----
  it("chek yuklanganda receiptImageUrl saqlovga yoziladi (escrow va bo'nak), dublikat 409", async () => {
    const admin = await createAdmin(t);
    const a = await setup();
    const same = img();
    const ok = await t.http().post(`/payments/manual/${a.bookingId}/proof`).set('Authorization', bearer(a.market)).attach('receipt', same, { filename: 'c.png', contentType: 'image/png' });
    expect(ok.status).toBe(200);
    const pay = await t.prisma.payment.findFirstOrThrow({ where: { bookingId: a.bookingId } });
    expect(pay.receiptImageUrl).toMatch(/^local:\/\/receipts\//);
    const back = await t.http().get(`/deals/payments/${pay.id}/receipt?kind=escrow`).set('Authorization', bearer(admin)).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(back.status).toBe(200);
    expect(Buffer.compare(back.body as Buffer, same)).toBe(0); // saqlangan nusxa aynan yuborilgan rasm
    const dup = await t.http().post(`/payments/manual/${a.bookingId}/proof`).set('Authorization', bearer(a.market)).attach('receipt', same, { filename: 'c.png', contentType: 'image/png' });
    expect(dup.status).toBe(409);
    // bosqichli bo'nak
    const b = await setup();
    await t.http().post(`/deals/${b.bookingId}/staged`).set('Authorization', bearer(b.market)).send({ depositPercent: 20 });
    expect((await receipt(b.market, b.bookingId, 'deposit')).status).toBe(200);
    const dp = await t.prisma.dealPayment.findFirstOrThrow({ where: { dealId: b.bookingId } });
    expect(dp.receiptImageUrl).toMatch(/^local:\/\/receipts\/deal-/);
    expect(dp.receiptImage).toMatch(/^tg:/); // Telegram havolasi ham saqlanadi
    expect((await t.http().get(`/deals/payments/${dp.id}/receipt`).set('Authorization', bearer(b.market))).status).toBe(403); // faqat admin
  });

  // ---- sukut bo'yicha bosqichli to'lov ----
  it("STAGED_PAYMENT_DEFAULT=true: yangi bitim bo'nak bosqichida boshlanadi, eski escrow yo'li yopiq", async () => {
    const t2 = await bootApp({ STAGED_PAYMENT_DEFAULT: 'true', DEFAULT_DEPOSIT_PERCENT: '15', PAYMENT_MODE: 'manual', TELEGRAM_BOT_TOKEN: FAKE_TOKEN, ADMIN_PAYMENTS_CHAT_ID: ADMIN_CHAT, PAYMENT_CARD_NUMBER: '8600123412341234', PAYMENT_CARD_HOLDER: 'AGRARGO LLC' });
    try {
      const f = await registerFarmer(t2.http); const m = await registerMarket(t2.http); const p = await createProduct(t2.http, f);
      const bk = await book(t2.http, m, p.id, 100);
      await approve(t2.http, f, bk.body.id);
      const d = await t2.prisma.booking.findUniqueOrThrow({ where: { id: bk.body.id } });
      expect(d).toMatchObject({ stagedPayment: true, depositPercent: 15, dealStage: 'DEPOSIT_PENDING' });
      expect(Number(d.depositAmount) + Number(d.remainingAmount)).toBeGreaterThan(0);
      const list = await t2.http().get('/bookings/mine').set('Authorization', bearer(m));
      expect(list.body.find((x: any) => x.id === bk.body.id).deal).toMatchObject({ stagedPayment: true, dealStage: 'DEPOSIT_PENDING' });
      expect((await t2.http().post(`/payments/manual/${bk.body.id}/proof`).set('Authorization', bearer(m)).attach('receipt', img(), { filename: 'c.png', contentType: 'image/png' })).status).toBe(409);
      expect(await t2.prisma.dealHistory.count({ where: { dealId: bk.body.id } })).toBe(1);
    } finally { await t2.close(); }
  });
});
