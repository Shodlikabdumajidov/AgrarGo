import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { bearer, bootApp, createProduct, registerFarmer, registerMarket, resetDb, TestApp, PASSWORD } from './helpers';

describe('Qulaylik funksiyalari: SMS bilan kirish, telefon orqali e\'lon, yashik/qop (e2e)', () => {
  let t: TestApp; let sent: { chat: string; text: string }[];
  beforeAll(async () => {
    t = await bootApp({ TELEGRAM_BOT_TOKEN: '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12', ADMIN_REQUESTS_CHAT_ID: '-1009990001' });
    (t.app.get(TELEGRAM_API) as any).sendMessage = async (chat: string, text: string) => { sent.push({ chat, text }); };
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); sent = []; });

  describe('parolsiz (SMS kod) kirish', () => {
    const send = (phone: string) => t.http().post('/auth/otp/login/send').send({ phone });
    const login = (phone: string, code: string) => t.http().post('/auth/otp/login').send({ phone, code });

    it('to\'g\'ri kod bilan JWT beradi va kod bir martalik', async () => {
      const f = await registerFarmer(t.http);
      const s = await send(f.phone);
      expect(s.status).toBe(200);
      const code = s.body.devCode as string;
      expect(code).toMatch(/^\d{4,8}$/);
      const r = await login(f.phone, code);
      expect(r.status).toBe(200);
      expect(r.body.accessToken).toBeTruthy();
      expect(r.body.user.id).toBe(f.user.id);
      expect((await t.http().get('/auth/me').set('Authorization', bearer(r.body.accessToken))).status).toBe(200);
      expect((await login(f.phone, code)).status).toBe(400); // qayta ishlatib bo'lmaydi
    });

    it("noto'g'ri kod, mavjud bo'lmagan raqam va urinishlar chegarasi: bir xil 400", async () => {
      const f = await registerFarmer(t.http);
      const { devCode } = (await send(f.phone)).body;
      const wrong = devCode === '000000' ? '111111' : '000000';
      expect((await login(f.phone, wrong)).status).toBe(400);
      expect((await login('+998901112233', '123456')).status).toBe(400);
      expect((await send('+998901112233')).status).toBe(200); // raqam mavjudligi oshkor bo'lmaydi
      for (let i = 0; i < 6; i++) await login(f.phone, wrong);
      expect((await login(f.phone, devCode)).status).toBe(400); // urinishlar tugagach to'g'ri kod ham o'tmaydi
    });

    it('bloklangan akkaunt kira olmaydi; parol bilan kirish o\'zgarmagan', async () => {
      const m = await registerMarket(t.http);
      const { devCode } = (await send(m.phone)).body;
      await t.prisma.user.update({ where: { id: m.user.id }, data: { bannedAt: new Date() } });
      expect((await login(m.phone, devCode)).status).toBe(401);
      await t.prisma.user.update({ where: { id: m.user.id }, data: { bannedAt: null } });
      expect((await t.http().post('/auth/login').send({ phone: m.phone, password: PASSWORD })).status).toBe(200);
    });
  });

  describe("telefon orqali e'lon so'rovi", () => {
    it("Telegram admin guruhiga ketadi; xato telefon 400; tuzoq jim", async () => {
      const ok = await t.http().post('/public/call-requests').send({ phone: '+998901234567', text: 'Olma, 2 tonna, Samarqand <b>', source: 'site' });
      expect(ok.status).toBe(200);
      expect(ok.body.message).toContain("So'rovingiz qabul qilindi");
      expect(sent).toHaveLength(1);
      expect(sent[0].chat).toBe('-1009990001');
      expect(sent[0].text).toContain('+998901234567');
      expect(sent[0].text).toContain('Olma, 2 tonna, Samarqand &lt;b&gt;'); // HTML qochirilgan
      expect((await t.http().post('/public/call-requests').send({ phone: '123', text: 'Olma 1 t' })).status).toBe(400);
      expect((await t.http().post('/public/call-requests').send({ phone: '+998901234568', text: '' })).status).toBe(400);
      const bot = await t.http().post('/public/call-requests').send({ phone: '+998901234569', text: 'spam spam', website: 'http://x' });
      expect(bot.status).toBe(200);
      expect(sent).toHaveLength(1); // tuzoqqa tushgan so'rov adminga yuborilmaydi
    });
  });

  describe('yashik / qop birligi', () => {
    it("kg hisobi o'zgarmaydi; birlik ma'lumoti saqlanadi va ochiq ro'yxatda qaytadi; mos kelmasa 400", async () => {
      const farmer = await registerFarmer(t.http);
      const body = { name: 'Olma', category: 'Meva', quantityKg: 1600, pricePerKg: 3000, saleUnit: 'YASHIK', unitWeightKg: 20, unitPrice: 60000 };
      const res = await t.http().post('/products').set('Authorization', bearer(farmer)).send(body);
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ saleUnit: 'YASHIK' });
      const pub = await t.http().get('/marketplace');
      const row = (pub.body.items ?? pub.body).find((p: any) => p.id === res.body.id);
      expect(row).toMatchObject({ saleUnit: 'YASHIK', pricePerKg: '3000' });
      expect(Number(row.unitPrice)).toBe(60000);
      const bad = await t.http().post('/products').set('Authorization', bearer(farmer)).send({ ...body, unitPrice: 90000 });
      expect(bad.status).toBe(400);
      const noWeight = await t.http().post('/products').set('Authorization', bearer(farmer)).send({ name: 'Olma', category: 'Meva', quantityKg: 100, pricePerKg: 3000, saleUnit: 'QOP' });
      expect(noWeight.status).toBe(400);
      // oddiy (kg) e'lon va rasmsiz e'lon avvalgidek
      const plain = await createProduct(t.http, farmer, {});
      expect(plain.id).toBeTruthy();
      expect(res.body.photos).toEqual([]);
    });
    it("tahrirlashda kg ga qaytarilsa yoki narx/miqdor o'zgarsa eski birlik ma'lumoti tozalanadi", async () => {
      const farmer = await registerFarmer(t.http);
      const body = { name: 'Olma', category: 'Meva', quantityKg: 1600, pricePerKg: 3000, saleUnit: 'YASHIK', unitWeightKg: 20, unitPrice: 60000 };
      const p = (await t.http().post('/products').set('Authorization', bearer(farmer)).send(body)).body;
      // birlik bilan yangilash: saqlanadi
      const ok = await t.http().put(`/products/${p.id}`).set('Authorization', bearer(farmer)).send({ ...body, quantityKg: 800 });
      expect(ok.status).toBe(200);
      expect(ok.body.saleUnit).toBe('YASHIK');
      // kg rejimida (saleUnit yo'q) yangilash: birlik tozalanadi
      const kg = await t.http().put(`/products/${p.id}`).set('Authorization', bearer(farmer)).send({ name: 'Olma', category: 'Meva', quantityKg: 500, pricePerKg: 3100 });
      expect(kg.status).toBe(200);
      expect(kg.body).toMatchObject({ saleUnit: null, unitWeightKg: null, unitPrice: null });
    });
  });
});
