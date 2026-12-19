import { existsSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import { PartialService } from '../src/shipment/partial/partial.service';
import { UPLOADS_DIR } from '../src/profile/profile.service';
import { NotificationService } from '../src/telegram/notification.service';
import { TELEGRAM_API, TelegramKeyboard } from '../src/telegram/telegram-api';
import { TelegramBotService } from '../src/telegram/telegram-bot.service';
import { Account, approve, bearer, book, bootApp, createAdmin, createProduct, pay, registerDriver, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

const FAKE_TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
type Msg = { chatId: string; text: string; keyboard?: TelegramKeyboard };
const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);

describe('Qisman qabul va foto-dalil: Partial Escrow (e2e)', () => {
  let t: TestApp; let notify: NotificationService; let bot: TelegramBotService; let partial: PartialService; let sent: Msg[];

  beforeAll(async () => {
    t = await bootApp({ TELEGRAM_BOT_TOKEN: FAKE_TOKEN, TELEGRAM_BOT_USERNAME: 'AgrarGoBot', TELEGRAM_POLLING: 'false', TELEGRAM_WEB_URL: 'https://agrargo.example', PIN_ENFORCE: 'true' });
    await t.app.listen(0);
    const api: any = t.app.get(TELEGRAM_API);
    api.sendMessage = async (chatId: string, text: string, keyboard?: TelegramKeyboard) => { sent.push({ chatId, text: text.replace(/[\u00a0\u202f]/g, ' '), keyboard }); };
    api.answerCallbackQuery = async () => undefined; api.clearKeyboard = async () => undefined;
    notify = t.app.get(NotificationService); bot = t.app.get(TelegramBotService); partial = t.app.get(PartialService);
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); sent = []; });

  const H = (who: Account) => ({ Authorization: bearer(who) });
  const link = (a: Account, chat: number) => t.prisma.user.update({ where: { id: a.user.id }, data: { telegramChatId: String(chat), telegramLinkedAt: new Date() } });
  const to = (chat: number) => sent.filter((m) => m.chatId === String(chat));

  /** Fermer + market + haydovchi; yuk YO'LDA (PIN-kodlar bilan), escrow HELD. qty kg, narx so'm/kg */
  async function world(qty = 5000, price = 3000) {
    const farmer = await registerFarmer(t.http), market = await registerMarket(t.http), driver = await registerDriver(t.http, { capacityKg: 30000 });
    const product = await createProduct(t.http, farmer, { quantityKg: qty * 2, pricePerKg: price });
    const b = (await book(t.http, market, product.id, qty)).body;
    await approve(t.http, farmer, b.id); expect((await pay(t.http, market, b.id)).status).toBe(200);
    const id = (await t.http().get('/shipments/available').set(H(driver))).body[0].id as string;
    expect((await t.http().post(`/shipments/${id}/accept`).set(H(driver))).status).toBe(201);
    const pickup = (await t.http().get('/shipments/mine').set(H(driver))).body.find((s: any) => s.id === id).pin.pickup;
    expect((await t.http().post(`/shipments/${id}/confirm-pickup`).set(H(farmer)).send({ pin: pickup })).status).toBe(200);
    const pin = (await t.http().get('/shipments/mine').set(H(market))).body.find((s: any) => s.id === id).pin.delivery as string;
    const payment = await t.prisma.payment.findFirstOrThrow({ where: { bookingId: b.id } });
    return { farmer, market, driver, id, bookingId: b.id as string, pin, payment, qty };
  }
  type W = Awaited<ReturnType<typeof world>>;

  const accept = (w: W, who: Account, f: { acceptedQuantity?: string; rejectionReason?: string; pin?: string; comment?: string; photos?: Buffer[]; id?: string } = {}) => {
    let r = t.http().post(`/orders/${f.id ?? w.id}/partial-accept`).set(H(who));
    r = r.field('acceptedQuantity', f.acceptedQuantity ?? String(w.qty - 400)).field('rejectionReason', f.rejectionReason ?? 'DAMAGED_IN_TRANSIT').field('pin', f.pin ?? w.pin);
    if (f.comment) r = r.field('comment', f.comment);
    (f.photos ?? [PNG]).forEach((p, i) => { r = r.attach('photos', p, `ev${i}.png`); });
    return r;
  };
  const shipment = (id: string) => t.prisma.shipment.findUniqueOrThrow({ where: { id } });
  const paymentOf = (w: W) => t.prisma.payment.findFirstOrThrow({ where: { bookingId: w.bookingId } });
  const reconcile = async () => { const admin = await createAdmin(t); return (await t.http().get('/finance/reconcile').set(H(admin))).body; };

  // ---------- Validatsiya va xavfsizlik ----------
  describe('POST /orders/:id/partial-accept: validatsiya va ruxsatlar', () => {
    it("rejectedQuantity > 0 bo'lsa foto-dalilsiz so'rov 400 qaytaradi; PIN urinishi sarflanmaydi", async () => {
      const w = await world();
      const r = await t.http().post(`/orders/${w.id}/partial-accept`).set(H(w.market)).field('acceptedQuantity', '4600').field('rejectionReason', 'SHORTAGE').field('pin', w.pin);
      expect(r.status).toBe(400); expect(JSON.stringify(r.body)).toMatch(/Foto-dalil majburiy/);
      expect((await shipment(w.id)).disputeStatus).toBe('NONE'); expect((await shipment(w.id)).deliveryPinAttempts).toBe(0);
      expect((await paymentOf(w)).status).toBe('HELD');
    });
    it("rasm emas fayl, 5 tadan ko'p rasm, noto'g'ri miqdor va sabab 400", async () => {
      const w = await world();
      expect((await accept(w, w.market, { photos: [Buffer.from('bu rasm emas, matn')] })).status).toBe(400);
      expect((await accept(w, w.market, { photos: Array(6).fill(PNG) })).status).toBe(400);
      expect((await accept(w, w.market, { acceptedQuantity: String(w.qty) })).status).toBe(400); // brak yo'q
      expect((await accept(w, w.market, { acceptedQuantity: String(w.qty + 1) })).status).toBe(400);
      expect((await accept(w, w.market, { acceptedQuantity: '-5' })).status).toBe(400);
      expect((await accept(w, w.market, { acceptedQuantity: '10.555' })).status).toBe(400);
      expect((await accept(w, w.market, { rejectionReason: 'BOSHQA' })).status).toBe(400);
      expect((await accept(w, w.market, { pin: '12' })).status).toBe(400);
      expect((await shipment(w.id)).disputeStatus).toBe('NONE');
    });
    it("noto'g'ri PIN rad etiladi va sanaladi; 5 urinishdan keyin bloklanadi (to'g'ri PIN ham o'tmaydi)", async () => {
      const w = await world(); const bad = w.pin === '0000' ? '1111' : '0000';
      for (let i = 0; i < 5; i++) expect((await accept(w, w.market, { pin: bad })).status).toBe(400);
      expect((await shipment(w.id)).deliveryPinAttempts).toBe(5);
      const r = await accept(w, w.market); expect(r.status).toBe(409); expect((await shipment(w.id)).disputeStatus).toBe('NONE');
    });
    it("begona market, fermer, haydovchi va tokensiz foydalanuvchi birovning buyurtmasini qisman qabul qila olmaydi (404/403/401)", async () => {
      const w = await world(); const stranger = await registerMarket(t.http);
      expect((await accept(w, stranger)).status).toBe(404);
      expect((await accept(w, w.farmer)).status).toBe(403); expect((await accept(w, w.driver)).status).toBe(403);
      expect((await t.http().post(`/orders/${w.id}/partial-accept`).field('acceptedQuantity', '1').field('rejectionReason', 'SHORTAGE').field('pin', w.pin)).status).toBe(401);
      expect((await t.http().get(`/orders/${w.id}/partial`).set(H(stranger))).status).toBe(404);
      expect((await t.http().get(`/orders/${w.id}/partial-preview?acceptedQuantity=10&rejectionReason=SHORTAGE`).set(H(stranger))).status).toBe(404);
      expect((await shipment(w.id)).disputeStatus).toBe('NONE'); expect((await paymentOf(w)).status).toBe('HELD');
    });
    it("faqat yo'ldagi yuk uchun: yuklanayotgan (LOADING) yukda 409", async () => {
      const farmer = await registerFarmer(t.http), market = await registerMarket(t.http), driver = await registerDriver(t.http);
      const product = await createProduct(t.http, farmer, { quantityKg: 10000 });
      const b = (await book(t.http, market, product.id, 1000)).body; await approve(t.http, farmer, b.id); await pay(t.http, market, b.id);
      const id = (await t.http().get('/shipments/available').set(H(driver))).body[0].id; await t.http().post(`/shipments/${id}/accept`).set(H(driver));
      const pin = (await t.http().get('/shipments/mine').set(H(market))).body.find((s: any) => s.id === id).pin.delivery;
      const r = await accept({ id, qty: 1000, pin } as any, market); expect(r.status).toBe(409);
    });
    it("takroriy so'rov 409; yuk ham bron identifikatori bilan topiladi", async () => {
      const w = await world();
      const ok = await accept(w, w.market, { id: w.bookingId }); expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({ shipmentId: w.id, disputeStatus: 'PARTIAL_PROPOSED', viewer: 'MARKET' });
      expect((await accept(w, w.market)).status).toBe(409);
    });
  });

  // ---------- Asosiy oqim ----------
  describe("qisman qabul → fermer tasdiqlaydi → escrow taqsimlanadi", () => {
    it("pul tasdiqlanmaguncha escrow'da; foto-dalil saqlanadi; haydovchi topshira olmaydi; fermer/haydovchi ko'rinishi", async () => {
      const w = await world();
      const prev = await t.http().get(`/orders/${w.id}/partial-preview?acceptedQuantity=${w.qty - 400}&rejectionReason=LOW_QUALITY`).set(H(w.market));
      expect(prev.status).toBe(200);
      const r = await accept(w, w.market, { rejectionReason: 'LOW_QUALITY', comment: 'Pomidorlarning bir qismi ezilgan', photos: [PNG, PNG] });
      expect(r.status).toBe(200);
      const s = await shipment(w.id);
      expect(s).toMatchObject({ disputeStatus: 'PARTIAL_PROPOSED', status: 'IN_TRANSIT', rejectionReason: 'LOW_QUALITY', rejectionComment: 'Pomidorlarning bir qismi ezilgan' });
      expect(Number(s.acceptedQuantity)).toBe(w.qty - 400); expect(Number(s.rejectedQuantity)).toBe(400);
      expect(s.evidencePhotos).toHaveLength(2); for (const u of s.evidencePhotos) { expect(u).toMatch(/^\/uploads\/evidence\/[0-9a-f]{24}\.png$/); expect(existsSync(join(UPLOADS_DIR, u.replace('/uploads/', '')))).toBe(true); }
      expect(Math.abs(s.partialDeadlineAt!.getTime() - s.partialProposedAt!.getTime() - 24 * 3_600_000)).toBeLessThan(2000);
      expect((await paymentOf(w)).status).toBe('HELD'); // pul hali harakatlanmagan
      expect(prev.body.fermerPayout).toBe(r.body.fermerPayout); expect(prev.body.buyerRefund).toBe(r.body.buyerRefund);
      // haydovchi topshira olmaydi
      const d = await t.http().post(`/shipments/${w.id}/deliver`).set(H(w.driver)).send({ pin: w.pin }); expect(d.status).toBe(409); expect(JSON.stringify(d.body)).toMatch(/qisman qabul/);
      expect((await t.http().patch(`/shipments/${w.id}/advance`).set(H(w.driver))).status).toBe(409);
      // ko'rinishlar
      const fv = (await t.http().get(`/orders/${w.id}/partial`).set(H(w.farmer))).body;
      expect(fv).toMatchObject({ disputeStatus: 'PARTIAL_PROPOSED', viewer: 'FARMER', rejectionReason: 'LOW_QUALITY' }); expect(fv.evidencePhotos).toHaveLength(2); expect(fv.terms.totalProductAmount).toBe(w.payment.amount.toString());
      const dv = (await t.http().get(`/orders/${w.id}/partial`).set(H(w.driver))).body;
      expect(dv.terms).toBeUndefined(); expect(dv.fermerPayout).toBeUndefined(); expect(dv.buyerRefund).toBeUndefined(); expect(dv.driverPayout).toBe(w.payment.deliveryFee.toString());
      const list = (await t.http().get('/shipments/mine').set(H(w.farmer))).body.find((x: any) => x.id === w.id); expect(list.partial).toMatchObject({ status: 'PARTIAL_PROPOSED', reason: 'LOW_QUALITY' });
    });

    it("fermer roziligi: escrow zahoti taqsimlanadi — fermerPayout + buyerRefund === totalProductAmount (1 so'm ham farq yo'q), haydovchiga yo'l haqi 100%", async () => {
      const w = await world(5000, 3333); // 16 665 000 so'm
      await accept(w, w.market, { rejectionReason: 'SHORTAGE', acceptedQuantity: '4600' });
      const amount = w.payment.amount, fee = w.payment.deliveryFee;
      const c = await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.farmer)); expect(c.status).toBe(200);
      const exp = amount.mul(4600).div(5000).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const s = await shipment(w.id), p = await paymentOf(w);
      expect(s).toMatchObject({ status: 'PARTIALLY_COMPLETED', disputeStatus: 'RESOLVED', partialResolvedBy: 'FARMER' }); expect(s.deliveredAt).not.toBeNull();
      expect(s.fermerPayout!.eq(exp)).toBe(true); expect(s.buyerRefund!.eq(amount.sub(exp))).toBe(true);
      expect(s.fermerPayout!.add(s.buyerRefund!).eq(amount)).toBe(true);
      expect(s.driverPayout!.eq(fee)).toBe(true); expect(s.driverHoldAmount).toBeNull(); expect(s.driverHoldStatus).toBeNull();
      expect(p.status).toBe('RELEASED'); expect(p.amount.eq(exp)).toBe(true); expect(p.refundedAmount.eq(amount.sub(exp))).toBe(true); expect(p.deliveryFee.eq(fee)).toBe(true);
      const adj = await t.prisma.paymentAdjustment.findMany({ where: { paymentId: p.id } }); expect(adj).toHaveLength(1);
      expect(adj[0]).toMatchObject({ kind: 'PARTIAL', actor: 'FARMER' }); expect(adj[0].refundAmount.eq(amount.sub(exp))).toBe(true);
      expect((await reconcile()).issues).toEqual([]); // moliyaviy tekshiruv (reconcile) mos
      expect((await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.farmer))).status).toBe(409); // ikkinchi marta yechilmaydi
      expect((await t.http().post(`/shipments/${w.id}/deliver`).set(H(w.driver)).send({ pin: w.pin })).status).toBe(409);
    });

    it("DAMAGED_IN_TRANSIT: yo'l haqining 15% ushlanmasi muzlatiladi; moderator haydovchiga yoki xaridorga hal qiladi", async () => {
      for (const fault of [false, true]) {
        await resetDb(t.prisma);
        const w = await world(4000, 2500);
        await accept(w, w.market, { rejectionReason: 'DAMAGED_IN_TRANSIT', acceptedQuantity: '3500' });
        await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.farmer));
        const fee = w.payment.deliveryFee, hold = fee.mul('0.15').toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
        let s = await shipment(w.id);
        expect(s.driverHoldAmount!.eq(hold)).toBe(true); expect(s.driverHoldStatus).toBe('HELD'); expect(s.driverPayout!.eq(fee.sub(hold))).toBe(true);
        const admin = await createAdmin(t);
        const q = (await t.http().get('/admin/disputes').set(H(admin))).body; expect(q).toHaveLength(1); expect(q[0]).toMatchObject({ shipmentId: w.id, needs: 'HOLD' });
        expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({})).status).toBe(400);
        const r = await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ driverFault: fault, note: 'Moderator ko\'rib chiqdi' }); expect(r.status).toBe(200);
        s = await shipment(w.id); const p = await paymentOf(w);
        if (fault) { expect(s.driverHoldStatus).toBe('REFUNDED'); expect(s.driverPayout!.eq(fee.sub(hold))).toBe(true); expect(p.refundedAmount.eq(w.payment.amount.sub(s.fermerPayout!).add(hold))).toBe(true); }
        else { expect(s.driverHoldStatus).toBe('RELEASED'); expect(s.driverPayout!.eq(fee)).toBe(true); expect(p.deliveryFee.eq(fee)).toBe(true); }
        expect((await reconcile()).issues).toEqual([]);
        expect((await t.http().get('/admin/disputes').set(H(admin))).body).toEqual([]);
        expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ driverFault: false })).status).toBe(409);
      }
    });
  });

  // ---------- E'tiroz va arbitraj ----------
  describe("e'tiroz (DISPUTED) va moderator arbitraji", () => {
    it("fermer e'tiroz bildirsa bitim DISPUTED: escrow saqlanadi, moderator foizni tasdiqlaydi va pul aniq taqsimlanadi", async () => {
      const w = await world(5000, 3000); await accept(w, w.market, { rejectionReason: 'LOW_QUALITY', acceptedQuantity: '4000' });
      const d = await t.http().post(`/orders/${w.id}/partial-dispute`).set(H(w.farmer)).send({ note: "Rasmlar yuk bizniki emasdek" }); expect(d.status).toBe(200);
      expect(d.body.disputeStatus).toBe('DISPUTED'); expect((await paymentOf(w)).status).toBe('HELD');
      expect((await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.farmer))).status).toBe(409);
      expect((await t.http().post(`/orders/${w.id}/partial-dispute`).set(H(w.farmer)).send({})).status).toBe(409);
      const admin = await createAdmin(t), dispatcher = await createAdmin(t, 'DISPATCHER');
      const q = (await t.http().get('/admin/disputes').set(H(dispatcher))).body; expect(q).toHaveLength(1); expect(q[0]).toMatchObject({ needs: 'RESOLVE', disputeNote: "Rasmlar yuk bizniki emasdek" }); expect(q[0].evidencePhotos).toHaveLength(1);
      // ruxsatlar
      for (const who of [w.farmer, w.market, w.driver]) expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(who)).send({ farmerPercent: 50 })).status).toBe(403);
      expect((await t.http().get('/admin/disputes').set(H(w.market))).status).toBe(403); expect((await t.http().get('/admin/disputes')).status).toBe(401);
      expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({})).status).toBe(400);
      expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ farmerPercent: 101 })).status).toBe(400);
      expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ farmerPercent: 33.3 })).status).toBe(400);
      const r = await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ farmerPercent: 70 }); expect(r.status).toBe(200);
      const amount = w.payment.amount, s = await shipment(w.id), p = await paymentOf(w);
      expect(s.fermerPayout!.eq(amount.mul(70).div(100))).toBe(true); expect(s.fermerPayout!.add(s.buyerRefund!).eq(amount)).toBe(true);
      expect(s).toMatchObject({ status: 'PARTIALLY_COMPLETED', disputeStatus: 'RESOLVED', partialResolvedBy: 'ADMIN', adminFarmerPercent: 70 });
      expect(p.status).toBe('RELEASED'); expect(p.amount.eq(s.fermerPayout!)).toBe(true); expect(p.refundedAmount.eq(s.buyerRefund!)).toBe(true);
      expect((await reconcile()).issues).toEqual([]);
      expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ farmerPercent: 10 })).status).toBe(409); // ikki marta emas
    });

    it("DAMAGED_IN_TRANSIT + nizo: moderator qarori ushlanmani ham hal qiladi (driverFault=true — xaridorga)", async () => {
      const w = await world(2000, 4000); await accept(w, w.market, { rejectionReason: 'DAMAGED_IN_TRANSIT', acceptedQuantity: '1000' });
      await t.http().post(`/orders/${w.id}/partial-dispute`).set(H(w.farmer)).send({});
      const admin = await createAdmin(t); const r = await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ farmerPercent: 40, driverFault: true });
      expect(r.status).toBe(200); const s = await shipment(w.id), fee = w.payment.deliveryFee, hold = fee.mul('0.15').toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      expect(s.driverHoldStatus).toBe('REFUNDED'); expect(s.driverPayout!.eq(fee.sub(hold))).toBe(true); expect((await reconcile()).issues).toEqual([]);
    });

    it("fermer 24 soat ichida javob bermasa avtomatik DISPUTED (sweep) va moderator navbatiga tushadi", async () => {
      const w = await world(); await accept(w, w.market);
      expect(await partial.sweepExpired()).toEqual([]); // muddat hali o'tmagan
      await t.prisma.shipment.update({ where: { id: w.id }, data: { partialDeadlineAt: new Date(Date.now() - 1000) } });
      expect(await partial.sweepExpired()).toEqual([w.id]); await notify.flush();
      expect((await shipment(w.id))).toMatchObject({ disputeStatus: 'DISPUTED', partialDisputeNote: 'Fermer 24 soat ichida javob bermadi' });
      expect((await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.farmer))).status).toBe(409);
      expect((await partial.sweepExpired())).toEqual([]);
      expect((await paymentOf(w)).status).toBe('HELD');
    });

    it("begona fermer tasdiqlay/e'tiroz bildira olmaydi (404), market esa 403", async () => {
      const w = await world(); await accept(w, w.market); const other = await registerFarmer(t.http);
      expect((await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(other))).status).toBe(404);
      expect((await t.http().post(`/orders/${w.id}/partial-dispute`).set(H(other)).send({})).status).toBe(404);
      expect((await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.market))).status).toBe(403);
      expect((await shipment(w.id)).disputeStatus).toBe('PARTIAL_PROPOSED');
    });
  });

  // ---------- Telegram bildirishnomalari ----------
  describe('Telegram: har bosqichda barcha ishtirokchilarga chek-xabarnoma', () => {
    it("taklif: fermerga tugmalar (Roziman / E'tiroz) + foto-dalil xabari, xaridor va haydovchiga ma'lumot; tasdiqda hammaga chek", async () => {
      const w = await world(5000, 3000); await link(w.farmer, 9001); await link(w.market, 9002); await link(w.driver, 9003);
      await accept(w, w.market, { rejectionReason: 'DAMAGED_IN_TRANSIT', acceptedQuantity: '4600', photos: [PNG, PNG, PNG] }); await notify.flush();
      const f = to(9001); expect(f).toHaveLength(2);
      expect(f[0].text).toContain('Xaridor yukni qisman qabul qildi'); expect(f[0].text).toContain('4 600'); expect(f[0].text).toContain("yo'lda ezilgan/buzilgan");
      expect(f[0].keyboard!.flat().map((b) => b.callback).filter(Boolean)).toEqual([`pa:y:${w.id}`, `pa:n:${w.id}`]);
      expect(f[1].text).toContain('Foto-dalil yuklandi'); expect(f[1].text).toContain('3 ta rasm');
      expect(to(9002)[0].text).toContain("so'rovingiz yuborildi"); expect(to(9003)[0].text).toContain('qisman qabul qilmoqda');
      expect(to(9003)[0].text).not.toMatch(/Fermerga:/); // haydovchi mahsulot summalarini ko'rmaydi
      sent = [];
      await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.farmer)); await notify.flush();
      for (const chat of [9001, 9002, 9003]) { const m = to(chat).find((x) => x.text.includes('escrow taqsimlandi'))!; expect(m).toBeDefined(); expect(m.text).toContain('Chek'); }
      expect(to(9002).find((x) => x.text.includes('escrow taqsimlandi'))!.text).toContain('Xaridorga qaytadi');
      expect(to(9003).find((x) => x.text.includes('escrow taqsimlandi'))!.text).toContain('ushlanma');
    });

    it("xabarlar har bir foydalanuvchining tilida: market — ruscha, fermer — inglizcha", async () => {
      const w = await world(); await link(w.farmer, 9011); await link(w.market, 9012);
      await t.http().patch('/profile/language').set(H(w.market)).send({ lang: 'ru' }); await t.http().patch('/profile/language').set(H(w.farmer)).send({ lang: 'en' });
      expect((await t.http().patch('/profile/language').set(H(w.market)).send({ lang: 'de' })).status).toBe(400);
      await accept(w, w.market, { rejectionReason: 'SHORTAGE' }); await notify.flush();
      expect(to(9012)[0].text).toContain('Ваш запрос на частичную приёмку'); expect(to(9012)[0].text).toContain('недовес');
      expect(to(9011)[0].text).toContain('The buyer accepted the load partially'); expect(to(9011)[0].text).toContain('short weight'); expect(to(9011)[0].keyboard!.flat()[0].text).toContain('Agree');
    });

    it("e'tiroz: moderatorga xabar; bot orqali fermer «Roziman» tugmasi bilan tasdiqlaydi", async () => {
      const w = await world(); await link(w.farmer, 9021); await link(w.market, 9022); const staff = await createAdmin(t, 'DISPATCHER'); await link(staff, 9023);
      await accept(w, w.market); await notify.flush(); sent = [];
      await t.http().post(`/orders/${w.id}/partial-dispute`).set(H(w.farmer)).send({}); await notify.flush();
      expect(to(9021)[0].text).toContain("E'tiroz moderatorga yuborildi"); expect(to(9022)[0].text).toContain('nizoli'); expect(to(9023)[0].text).toContain('Moderator navbatida');
      // yangi bitim: bot callback orqali tasdiqlash
      await resetDb(t.prisma); sent = [];
      const w2 = await world(); await link(w2.farmer, 9031); await accept(w2, w2.market); await notify.flush();
      await bot.handleUpdate({ update_id: 1, callback_query: { id: 'cb1', data: `pa:y:${w2.id}`, message: { message_id: 5, chat: { id: 9031, type: 'private' } } } }); await notify.flush();
      expect((await shipment(w2.id)).status).toBe('PARTIALLY_COMPLETED'); expect((await paymentOf(w2)).status).toBe('RELEASED');
      expect(to(9031).some((m) => m.text.includes('Tasdiqlandi'))).toBe(true);
      // begona (ulanmagan) fermer callback bilan bitimga tegolmaydi
      await resetDb(t.prisma); const w3 = await world(); await accept(w3, w3.market); const other = await registerFarmer(t.http); await link(other, 9041);
      await bot.handleUpdate({ update_id: 2, callback_query: { id: 'cb2', data: `pa:y:${w3.id}`, message: { message_id: 6, chat: { id: 9041, type: 'private' } } } });
      expect((await shipment(w3.id)).disputeStatus).toBe('PARTIAL_PROPOSED');
    });

    it("moderator qarori va ushlanma hal bo'lganda ham xabar ketadi", async () => {
      const w = await world(); await link(w.farmer, 9051); await link(w.market, 9052); await link(w.driver, 9053);
      await accept(w, w.market, { rejectionReason: 'DAMAGED_IN_TRANSIT' }); await t.http().post(`/orders/${w.id}/partial-dispute`).set(H(w.farmer)).send({}); await notify.flush(); sent = [];
      const admin = await createAdmin(t); await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(admin)).send({ farmerPercent: 60, driverFault: false }); await notify.flush();
      for (const chat of [9051, 9052, 9053]) expect(to(chat).some((m) => m.text.includes('Moderator qarori') && m.text.includes('60%'))).toBe(true);
    });
  });
});
