import { NotificationService } from '../src/telegram/notification.service';
import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { bearer, bootApp, createProduct, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

describe("E'lon ko'rishlari va joylash tasdiqi (e2e)", () => {
  let t: TestApp; let sent: { chat: string; text: string }[];
  beforeAll(async () => {
    t = await bootApp({ TELEGRAM_BOT_TOKEN: '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12' });
    (t.app.get(TELEGRAM_API) as any).sendMessage = async (chat: string, text: string) => { sent.push({ chat, text }); };
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); sent = []; });

  const view = (id: string, who?: any, ip = '10.0.0.1') => {
    const r = t.http().post(`/marketplace/lot/${id}/view`).set('X-Forwarded-For', ip).set('User-Agent', 'jest');
    return who ? r.set('Authorization', bearer(who)).send() : r.send();
  };
  const count = async (id: string) => (await t.prisma.product.findUniqueOrThrow({ where: { id } })).viewsCount;

  it("bir mehmon/foydalanuvchi 24 soatda 1 marta; boshqa kishi alohida; egasi sanalmaydi", async () => {
    const farmer = await registerFarmer(t.http);
    const market = await registerMarket(t.http);
    const p = await createProduct(t.http, farmer, {});
    expect(await count(p.id)).toBe(0);

    const a = await view(p.id);
    expect(a.status).toBe(200); expect(a.body).toEqual({ counted: true, viewsCount: 1 });
    expect((await view(p.id)).body.counted).toBe(false); // bir xil mehmon qayta ochdi
    expect(await count(p.id)).toBe(1);

    const m1 = await view(p.id, market); expect(m1.body.counted).toBe(true);
    expect((await view(p.id, market)).body.counted).toBe(false);
    expect(await count(p.id)).toBe(2);

    const own = await view(p.id, farmer); // egasi
    expect(own.body.counted).toBe(false);
    expect(await count(p.id)).toBe(2);

    // 24 soatdan keyin yana sanaladi
    await t.prisma.productView.updateMany({ where: { productId: p.id }, data: { lastViewedAt: new Date(Date.now() - 25 * 3600 * 1000) } });
    expect((await view(p.id, market)).body.counted).toBe(true);
    expect(await count(p.id)).toBe(3);
  });

  it("parallel so'rovlarda ham bitta ko'ruvchi 1 marta sanaladi; ochiq ro'yxat va fermer ro'yxatida viewsCount bor", async () => {
    const farmer = await registerFarmer(t.http);
    const p = await createProduct(t.http, farmer, {});
    await Promise.all([view(p.id), view(p.id), view(p.id), view(p.id)]);
    expect(await count(p.id)).toBe(1);
    const lot = await t.http().get(`/marketplace/lot/${p.id}`);
    expect(lot.body.viewsCount).toBe(1);
    const mine = await t.http().get('/products').set('Authorization', bearer(farmer));
    expect(mine.body.find((x: any) => x.id === p.id).viewsCount).toBe(1);
    expect((await t.http().post('/marketplace/lot/nonexistent-id-1/view').send()).status).toBe(404);
  });

  it("e'lon joylanganda Telegramga ulangan fermerga tasdiq xabari ketadi", async () => {
    const farmer = await registerFarmer(t.http);
    await t.prisma.user.update({ where: { id: farmer.user.id }, data: { telegramChatId: '777', telegramLinkedAt: new Date() } });
    await createProduct(t.http, farmer, {});
    await t.app.get(NotificationService).flush();
    const m = sent.find((x) => x.chat === '777');
    expect(m?.text).toMatch(/E'loningiz joylandi/);
    expect(m?.text).toMatch(/ko'rganlar yoki bog'lanmoqchi/);
  });
});
