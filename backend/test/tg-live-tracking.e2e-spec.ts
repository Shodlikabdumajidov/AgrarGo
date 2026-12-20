import { TrackingHub } from '../src/shipment/tracking/tracking.hub';
import { TrackingService } from '../src/shipment/tracking/tracking.service';
import { TrackingEvent } from '../src/shipment/tracking/tracking.types';
import { NotificationService } from '../src/telegram/notification.service';
import { TELEGRAM_API, TelegramKeyboard, TelegramReplyKeyboard } from '../src/telegram/telegram-api';
import { TelegramBotService } from '../src/telegram/telegram-bot.service';
import { signInitData } from '../src/telegram/webapp-auth';
import { Account, approve, bearer, book, bootApp, createProduct, pay, registerDriver, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

const TOKEN = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
type Msg = { chatId: string; text: string; keyboard?: TelegramKeyboard; reply?: TelegramReplyKeyboard };
const nowSec = () => Math.floor(Date.now() / 1000);

describe('Telegram bot: Live Location kuzatuv, SIGNAL_LOST, Mini App avtorizatsiyasi (e2e)', () => {
  let t: TestApp; let bot: TelegramBotService; let tracking: TrackingService; let hub: TrackingHub; let notify: NotificationService; let base: string;
  let sent: Msg[];

  beforeAll(async () => {
    t = await bootApp({ TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_BOT_USERNAME: 'AgrarGoBot', TELEGRAM_WEB_URL: 'https://agrargo.example', TELEGRAM_POLLING: 'false' });
    await t.app.listen(0);
    base = (await t.app.getUrl()).replace('[::1]', '127.0.0.1');
    const api: any = t.app.get(TELEGRAM_API);
    api.sendMessage = async (chatId: string, text: string, keyboard?: TelegramKeyboard, reply?: TelegramReplyKeyboard) => { sent.push({ chatId, text, keyboard, reply }); };
    api.answerCallbackQuery = async () => undefined; api.clearKeyboard = async () => undefined;
    bot = t.app.get(TelegramBotService); tracking = t.app.get(TrackingService); hub = t.app.get(TrackingHub); notify = t.app.get(NotificationService);
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); sent = []; });

  const link = (a: Account, chat: number) => t.prisma.user.update({ where: { id: a.user.id }, data: { telegramChatId: String(chat), telegramLinkedAt: new Date() } });
  const to = (chat: number) => sent.filter((s) => s.chatId === String(chat));
  const flush = async () => { await notify.flush(); };
  let uid = 0;
  const upd = (u: Record<string, unknown>) => bot.handleUpdate({ update_id: ++uid, ...u } as any);
  const loc = (chat: number, o: Record<string, unknown> = {}, edit = false, extra: Record<string, unknown> = {}) =>
    upd({ [edit ? 'edited_message' : 'message']: { chat: { id: chat, type: 'private' }, from: { id: chat }, date: nowSec(), ...(edit && { edit_date: nowSec() }), location: { latitude: 39.9, longitude: 67.1, ...o }, ...extra } });

  /** Fermer + market + haydovchi; yuk yo'lda (IN_TRANSIT) */
  async function world() {
    const farmer = await registerFarmer(t.http), market = await registerMarket(t.http), driver = await registerDriver(t.http);
    const product = await createProduct(t.http, farmer, { quantityKg: 10000 });
    const b = (await book(t.http, market, product.id, 500)).body;
    await approve(t.http, farmer, b.id); await pay(t.http, market, b.id);
    const id = (await t.http().get('/shipments/available').set('Authorization', bearer(driver))).body[0].id as string;
    await t.http().post(`/shipments/${id}/accept`).set('Authorization', bearer(driver));
    const adv = () => t.http().patch(`/shipments/${id}/advance`).set('Authorization', bearer(driver));
    return { farmer, market, driver, id, adv };
  }
  const goTransit = async () => { const w = await world(); await w.adv(); return w; };
  const snap = (who: Account, id: string) => t.http().get(`/tracking/${id}`).set('Authorization', bearer(who));

  // ---------- Mini App avtorizatsiyasi ----------
  describe('POST /telegram/webapp/auth (initData HMAC-SHA256)', () => {
    const init = (id: number, over: Record<string, string> = {}, token = TOKEN) => signInitData({ auth_date: String(nowSec()), query_id: 'Q1', user: JSON.stringify({ id, first_name: 'Ali', language_code: 'uz' }), ...over }, token);
    const auth = (initData: string) => t.http().post('/telegram/webapp/auth').send({ initData });

    it("ulangan akkaunt: parolsiz JWT beriladi va u haqiqiy token (rol, profil bilan)", async () => {
      const farmer = await registerFarmer(t.http); await link(farmer, 910001);
      const r = await auth(init(910001));
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ linked: true, user: { id: farmer.user.id, role: 'FARMER' } });
      expect((await t.http().get('/tracking/active').set('Authorization', `Bearer ${r.body.accessToken}`)).status).toBe(200);
    });
    it("imzo to'g'ri, lekin akkaunt ulanmagan: linked=false (token berilmaydi)", async () => {
      const r = await auth(init(910002));
      expect(r.status).toBe(200); expect(r.body).toEqual({ linked: false, telegramUser: { id: 910002, firstName: 'Ali', languageCode: 'uz' }, botUsername: 'AgrarGoBot' });
      expect(r.body.accessToken).toBeUndefined();
    });
    it("begona so'rovlar bloklanadi: noto'g'ri imzo, boshqa bot tokeni, o'zgartirilgan user, eskirgan, hash yo'q, bo'sh", async () => {
      const farmer = await registerFarmer(t.http); await link(farmer, 910003);
      const good = init(910003);
      expect((await auth(init(910003, {}, '999:BOSHQA_TOKEN_BOSHQA_TOKEN_BOSHQA_12'))).status).toBe(401);
      const forged = new URLSearchParams(good); forged.set('user', JSON.stringify({ id: 910003, first_name: 'Ali', is_admin: true }));
      expect((await auth(forged.toString())).status).toBe(401);
      expect((await auth(init(910003, { auth_date: String(nowSec() - 3 * 86400) }))).status).toBe(401);
      const noHash = new URLSearchParams(good); noHash.delete('hash');
      expect((await auth(noHash.toString())).status).toBe(401);
      expect((await t.http().post('/telegram/webapp/auth').send({})).status).toBe(400);
      expect((await t.http().post('/telegram/webapp/auth').send({ initData: 'x' })).status).toBe(400);
      expect((await auth('hash=abc&user=%7B%7D&auth_date=1')).status).toBe(401);
      expect((await auth(good)).status).toBe(200); // asl nusxa ishlaydi
    });
    it("bloklangan (isActive=false) akkaunt uchun token berilmaydi", async () => {
      const farmer = await registerFarmer(t.http); await link(farmer, 910004);
      await t.prisma.user.update({ where: { id: farmer.user.id }, data: { isActive: false } });
      const r = await auth(init(910004)); expect(r.body.linked).toBe(false); expect(r.body.accessToken).toBeUndefined();
    });
  });

  // ---------- Bot: /start, kontakt orqali ulash ----------
  describe('bot: /start va telefon raqam orqali ulash', () => {
    it("ulanmagan /start: «Telefon raqamni ulashish» (request_contact) tugmasi chiqadi", async () => {
      await upd({ message: { text: '/start', chat: { id: 601, type: 'private' }, from: { id: 601 } } });
      const m = to(601)[0];
      // /start (ulanmagan): xush kelibsiz xabari + Inline menyu (Kod olish / Raqamni ulash tugmasi `lk:c`), pastki klaviatura olib tashlanadi
      expect(m.reply).toBe('remove');
      expect(m.text).toContain('AgrarGo botiga xush kelibsiz');
      expect(JSON.stringify(m.keyboard)).toContain('lk:c');
    });
    it("o'z kontakti: akkaunt ulanadi, pastki klaviatura olib tashlanadi va «AgrarGo Ilovasini Ochish» (web_app) tugmasi yuboriladi", async () => {
      const driver = await registerDriver(t.http);
      const digits = driver.phone.replace('+', '');
      await upd({ message: { chat: { id: 602, type: 'private' }, from: { id: 602 }, contact: { phone_number: digits, user_id: 602, first_name: 'Haydovchi' } } });
      expect((await t.prisma.user.findUniqueOrThrow({ where: { id: driver.user.id } })).telegramChatId).toBe('602');
      const ms = to(602);
      expect(ms[0].text).toContain('Ulandi'); expect(ms[0].reply).toBe('remove');
      expect(ms[1].keyboard).toEqual([[{ text: '🌾 AgrarGo Ilovasini Ochish', webApp: 'https://agrargo.example/tg-app' }]]);
      sent = []; await upd({ message: { text: '/start', chat: { id: 602, type: 'private' }, from: { id: 602 } } });
      expect(to(602)[0].text).toContain('Xush kelibsiz'); expect(to(602)[0].keyboard?.[0][0].webApp).toBe('https://agrargo.example/tg-app');
    });
    it("boshqa odamning kontakti, noma'lum raqam va band chat rad etiladi", async () => {
      const a = await registerFarmer(t.http), b = await registerMarket(t.http);
      await upd({ message: { chat: { id: 603, type: 'private' }, from: { id: 603 }, contact: { phone_number: a.phone.replace('+', ''), user_id: 999 } } });
      expect(to(603)[0].text).toContain("o'zingizning raqamingizni"); expect((await t.prisma.user.findUniqueOrThrow({ where: { id: a.user.id } })).telegramChatId).toBeNull();
      await upd({ message: { chat: { id: 603, type: 'private' }, from: { id: 603 }, contact: { phone_number: '998900000001', user_id: 603 } } });
      expect(to(603)[1].text).toContain('topilmadi');
      await link(a, 604);
      await upd({ message: { chat: { id: 604, type: 'private' }, from: { id: 604 }, contact: { phone_number: b.phone.replace('+', ''), user_id: 604 } } });
      expect(to(604)[0].text).toContain('boshqa AgrarGo akkauntiga ulangan'); expect((await t.prisma.user.findUniqueOrThrow({ where: { id: b.user.id } })).telegramChatId).toBeNull();
    });
  });

  // ---------- Yo'lga chiqish yo'riqnomasi ----------
  it("haydovchi yo'lga chiqqanda bot unga Live Location yo'riqnomasi va «📍 Jonli joylashuvni ulashish» tugmasini yuboradi", async () => {
    const w = await world(); await link(w.driver, 701); await link(w.market, 702);
    await w.adv(); await flush();
    const g = to(701).find((m) => m.text.includes('Jonli joylashuvni ulashing'))!;
    expect(g).toBeDefined();
    expect(g.text).toContain('Share My Live Location'); expect(g.text).toContain('8 soat'); expect(g.text).toContain('15 daqiqa');
    expect(g.reply).toEqual([[{ text: '📍 Jonli joylashuvni ulashish (Live Location)', requestLocation: true }]]);
    expect(to(702).some((m) => m.text.includes("Yuk yo'lga chiqdi"))).toBe(true); // market oddiy xabar oladi (yo'riqnoma yo'q)
    expect(to(702).some((m) => m.text.includes('Jonli joylashuvni ulashing'))).toBe(false);
  });

  // ---------- Live location qabul qilish ----------
  describe('message.location va edited_message.location', () => {
    it("dastlabki + jonli yangilanishlar LocationLog va ShipmentTracking'ga yoziladi; tezlik nuqtalardan hisoblanadi; heading/live_period saqlanadi", async () => {
      const w = await goTransit(); await link(w.driver, 801); sent = [];
      await loc(801, { latitude: 39.9, longitude: 67.1, live_period: 28800, heading: 45, horizontal_accuracy: 12.5 }, false, { date: nowSec() - 60 });
      expect(to(801)[0].text).toContain('Jonli joylashuv ulandi');
      let row = await t.prisma.shipmentTracking.findUniqueOrThrow({ where: { shipmentId: w.id } });
      expect(row).toMatchObject({ lat: 39.9, lng: 67.1, heading: 45, livePeriod: 28800, accuracyM: 12.5, source: 'telegram', status: 'LIVE' });
      expect(await t.prisma.locationLog.count({ where: { shipmentId: w.id } })).toBe(1);
      // 1 km shimolga, 60 soniyadan keyin (jonli yangilanish) ≈ 60 km/soat
      await loc(801, { latitude: 39.9 + 1 / 111.195, longitude: 67.1, heading: 50 }, true);
      row = await t.prisma.shipmentTracking.findUniqueOrThrow({ where: { shipmentId: w.id } });
      expect(row.lat).toBeCloseTo(39.9 + 1 / 111.195, 5); expect(row.heading).toBe(50);
      expect(row.speedKmh).toBeGreaterThan(50); expect(row.speedKmh).toBeLessThan(70);
      expect(await t.prisma.locationLog.count({ where: { shipmentId: w.id } })).toBe(2);
      expect(to(801)).toHaveLength(1); // jonli yangilanishlarga javob yozilmaydi (spam yo'q)
      const sh = await t.prisma.shipment.findUniqueOrThrow({ where: { id: w.id } });
      expect(sh.lastLat).toBeCloseTo(39.9 + 1 / 111.195, 5); expect(sh.lastLocationSource).toBe('GPS');
    });

    it("snapshot: qolgan km, ETA, tezlik va holat; faqat shu yuk ishtirokchilari ko'radi", async () => {
      const w = await goTransit(); await link(w.driver, 802);
      await loc(802, { latitude: 39.9, longitude: 67.1, heading: 90 });
      const stranger = await registerMarket(t.http);
      for (const who of [w.market, w.farmer, w.driver]) {
        const r = await snap(who, w.id); expect(r.status).toBe(200);
        expect(r.body.live).toMatchObject({ status: 'LIVE', signalLost: false, message: null, heading: 90, source: 'telegram' });
        expect(r.body.live.metrics.remainingKm).toBeGreaterThan(0); expect(r.body.live.metrics.etaMinutes).toBeGreaterThan(0); expect(typeof r.body.live.metrics.etaAt).toBe('string');
        expect(r.body.location).toMatchObject({ lat: 39.9, lng: 67.1 });
        expect(r.body.route.originPoint).toBeTruthy(); expect(r.body.route.destinationPoint).toBeTruthy();
        expect(r.body.tracking).toBe(true); expect(r.body.trail.length).toBeGreaterThan(0);
      }
      expect((await snap(stranger, w.id)).status).toBe(404); // begona market: mavjudligi ham bildirilmaydi
      expect((await t.http().get(`/tracking/${w.id}`)).status).toBe(401);
      const act = (await t.http().get('/tracking/active').set('Authorization', bearer(w.market))).body;
      expect(act).toHaveLength(1); expect(act[0]).toMatchObject({ id: w.id, status: 'IN_TRANSIT', live: { status: 'LIVE' } });
      expect(act[0].deliveryPin).toMatch(/^\d{4}$/); // market o'z qabul PIN-kodini ko'radi
      const dAct = (await t.http().get('/tracking/active').set('Authorization', bearer(w.driver))).body;
      expect(dAct[0].deliveryPin).toBeUndefined(); // haydovchiga qabul PIN-kodi ko'rsatilmaydi
      expect((await t.http().get('/tracking/active').set('Authorization', bearer(stranger))).body).toEqual([]);
    });

    it("ruxsat: faqat ulangan HAYDOVCHI; yo'lda yuk yo'q bo'lsa saqlanmaydi; ulanmagan chat va fermer e'tiborga olinmaydi", async () => {
      const w = await world(); // hali LOADING
      await link(w.driver, 803); await link(w.farmer, 804);
      await loc(803); expect(to(803)[0].text).toContain("yo'ldagi (YO'LDA) yukingiz yo'q");
      expect(await t.prisma.locationLog.count()).toBe(0); expect(await t.prisma.shipmentTracking.count()).toBe(0);
      await loc(803, {}, true); expect(to(803)).toHaveLength(1); // jonli yangilanishga jim
      await loc(804); expect(to(804)[0].text).toContain('faqat ulangan haydovchi'); // fermer
      await loc(805); expect(to(805)[0].text).toContain('faqat ulangan haydovchi'); // ulanmagan
      await loc(805, {}, true); expect(to(805)).toHaveLength(1);
      await upd({ message: { chat: { id: 803, type: 'group' }, location: { latitude: 1, longitude: 1 } } }); // guruh chati
      expect(await t.prisma.locationLog.count()).toBe(0);
    });

    it("noto'g'ri nuqtalar rad etiladi: GPS sakrashi (>200 km/soat) va eskirgan vaqt", async () => {
      const w = await goTransit(); await link(w.driver, 806);
      await loc(806, { latitude: 39.9, longitude: 67.1 });
      sent = [];
      await loc(806, { latitude: 41.3, longitude: 69.2 }, false, { date: nowSec() }); // ~270 km bir zumda
      expect(to(806)[0].text).toContain('qabul qilinmadi');
      expect(await t.prisma.locationLog.count({ where: { shipmentId: w.id } })).toBe(1);
      await loc(806, { latitude: 39.9001, longitude: 67.1 }, true, { edit_date: nowSec() - 3600 }); // 1 soat oldingi
      expect(await t.prisma.locationLog.count({ where: { shipmentId: w.id } })).toBe(1);
    });

    it("haydovchining barcha yo'ldagi yuklari uchun bitta nuqta yoziladi", async () => {
      const w = await goTransit();
      const product2 = await createProduct(t.http, w.farmer, { quantityKg: 10000, name: 'Sabzi' });
      const b2 = (await book(t.http, w.market, product2.id, 400)).body; await approve(t.http, w.farmer, b2.id); await pay(t.http, w.market, b2.id);
      const id2 = (await t.http().get('/shipments/available').set('Authorization', bearer(w.driver))).body[0].id as string;
      const drv = await t.prisma.driver.findFirstOrThrow({ where: { userId: w.driver.user.id } });
      await t.prisma.shipment.update({ where: { id: id2 }, data: { driverId: drv.id, status: 'IN_TRANSIT', assignedAt: new Date() } }); // ikkinchi yuk ham yo'lda
      await link(w.driver, 807); await loc(807);
      expect(await t.prisma.shipmentTracking.count()).toBe(2);
      expect((await t.prisma.shipmentTracking.findMany()).map((r) => r.shipmentId).sort()).toEqual([w.id, id2].sort());
    });
  });

  // ---------- Real vaqt (SSE) ----------
  it("SSE: /tracking/:id/stream — Telegram'dan kelgan koordinata darhol frontend'ga uzatiladi; begona foydalanuvchiga yopiq", async () => {
    const w = await goTransit(); await link(w.driver, 901);
    const stranger = await registerFarmer(t.http);
    const c0 = new AbortController();
    expect((await fetch(`${base}/tracking/${w.id}/stream`, { headers: { authorization: bearer(w.market) }, signal: c0.signal })).status).toBe(200);
    c0.abort();
    expect((await fetch(`${base}/tracking/${w.id}/stream`, { headers: { authorization: bearer(stranger) } })).status).toBe(404);
    expect((await fetch(`${base}/tracking/${w.id}/stream`)).status).toBe(401);

    const ctl = new AbortController();
    const res = await fetch(`${base}/tracking/${w.id}/stream`, { headers: { authorization: bearer(w.market), accept: 'text/event-stream' }, signal: ctl.signal });
    expect(res.headers.get('content-type')).toContain('text/event-stream');
    const reader = res.body!.getReader(); const dec = new TextDecoder(); let buf = '';
    const waitFor = async (re: RegExp, ms = 5000) => {
      const end = Date.now() + ms;
      while (!re.test(buf)) {
        if (Date.now() > end) throw new Error('SSE vaqt tugadi. Buffer: ' + buf);
        const r = await Promise.race([reader.read(), new Promise<any>((ok) => setTimeout(() => ok(null), 300))]);
        if (r && r.value) buf += dec.decode(r.value);
      }
    };
    await waitFor(/event: ping/);
    await loc(901, { latitude: 39.95, longitude: 67.2, heading: 120 });
    await waitFor(/event: location[\s\S]*"lat":39\.95/);
    const ev: TrackingEvent = JSON.parse(/event: location\r?\ndata: (.*?)\r?\n/.exec(buf)?.[1] ?? /data: (\{[^\n]*"lat":39\.95[^\n]*\})/.exec(buf)![1]);
    expect(ev).toMatchObject({ type: 'location', shipmentId: w.id, status: 'LIVE', lat: 39.95, lng: 67.2, heading: 120, source: 'telegram' });
    expect(ev.remainingKm).toBeGreaterThan(0); expect(ev.etaMinutes).toBeGreaterThan(0);
    ctl.abort();
    await new Promise((r) => setTimeout(r, 100));
    expect(hub.listeners(w.id)).toBe(0); // ulanish yopilgach obuna bekor qilinadi
  });

  it("ilova GPS (POST /shipments/:id/location) ham ShipmentTracking'ni yangilaydi va real vaqtda tarqatadi", async () => {
    const w = await goTransit(); const got: TrackingEvent[] = []; const off = hub.subscribe(w.id, (e) => got.push(e));
    const r = await t.http().post(`/shipments/${w.id}/location`).set('Authorization', bearer(w.driver)).send({ lat: 39.8, lng: 67.0, speedKmh: 55 });
    expect(r.status).toBe(200); off();
    expect(got).toHaveLength(1); expect(got[0]).toMatchObject({ type: 'location', status: 'LIVE', lat: 39.8, speedKmh: 55, source: 'app' });
    expect(await t.prisma.shipmentTracking.findUniqueOrThrow({ where: { shipmentId: w.id } })).toMatchObject({ source: 'app', speedKmh: 55, status: 'LIVE' });
  });

  // ---------- SIGNAL_LOST ----------
  describe('SIGNAL_LOST (15 daqiqa)', () => {
    const age = (id: string, minutes: number) => t.prisma.shipmentTracking.update({ where: { shipmentId: id }, data: { updatedAt: new Date(Date.now() - minutes * 60_000) } });

    it("14 daqiqa — hali LIVE; 16 daqiqa — SIGNAL_LOST: oxirgi nuqta saqlanadi, hodisa va Telegram xabari ketadi; yangi nuqta kelsa LIVE ga qaytadi", async () => {
      const w = await goTransit(); await link(w.driver, 1001); await link(w.market, 1002); await link(w.farmer, 1003);
      await loc(1001, { latitude: 39.9, longitude: 67.1 }, false, { date: nowSec() - 120 });
      const events: TrackingEvent[] = []; const off = hub.subscribe(w.id, (e) => events.push(e));
      await age(w.id, 14);
      expect((await tracking.sweep()).lost).toEqual([]);
      expect((await snap(w.market, w.id)).body.live.signalLost).toBe(false);
      await age(w.id, 16); sent = [];
      const r = await tracking.sweep(); expect(r.lost).toEqual([w.id]); await flush();
      expect((await t.prisma.shipmentTracking.findUniqueOrThrow({ where: { shipmentId: w.id } }))).toMatchObject({ status: 'SIGNAL_LOST', lat: 39.9, lng: 67.1 });
      expect(events[events.length - 1]).toMatchObject({ type: 'status', status: 'SIGNAL_LOST', message: "Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi", lat: 39.9, lng: 67.1 });
      for (const chat of [1002, 1003]) expect(to(chat).some((m) => m.text.includes('Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi'))).toBe(true);
      expect(to(1001).some((m) => m.text.includes('qayta ulashing'))).toBe(true);
      const s = (await snap(w.market, w.id)).body;
      expect(s.live).toMatchObject({ status: 'SIGNAL_LOST', signalLost: true, message: "Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi" }); expect(s.location).toMatchObject({ lat: 39.9, lng: 67.1 });
      expect((await tracking.sweep()).lost).toEqual([]); // takroran xabar yuborilmaydi
      sent = []; await loc(1001, { latitude: 39.9005, longitude: 67.1 }, true); // yangi nuqta: edit_date hozir
      expect(events[events.length - 1]).toMatchObject({ type: 'location', status: 'LIVE' });
      expect((await snap(w.market, w.id)).body.live).toMatchObject({ status: 'LIVE', signalLost: false });
      off();
    });

    it("sweeper ulgurmasa ham snapshot eskirgan nuqtani SIGNAL_LOST deb ko'rsatadi", async () => {
      const w = await goTransit(); await link(w.driver, 1004); await loc(1004);
      await age(w.id, 20);
      expect((await snap(w.farmer, w.id)).body.live).toMatchObject({ status: 'SIGNAL_LOST', signalLost: true });
    });

    it("yuk yetkazilgach (yo'lda emas) kuzatuv ENDED bo'ladi va SIGNAL_LOST xabari yuborilmaydi", async () => {
      const w = await goTransit(); await link(w.driver, 1005); await link(w.market, 1006); await loc(1005);
      await age(w.id, 30);
      expect((await t.http().patch(`/shipments/${w.id}/advance`).set('Authorization', bearer(w.driver))).status).toBe(200); // DELIVERED
      sent = [];
      const r = await tracking.sweep(); await flush();
      expect(r).toEqual({ lost: [], ended: [w.id] });
      expect((await t.prisma.shipmentTracking.findUniqueOrThrow({ where: { shipmentId: w.id } })).status).toBe('ENDED');
      expect(to(1006).some((m) => m.text.includes('Aloqa vaqtincha uzildi'))).toBe(false);
    });
  });
});
