import { PASSWORD, TestApp, bootApp, nextPhone, resetDb } from './helpers';

describe("Ommaviy offerta aksepti va versiya nazorati (e2e)", () => {
  let t: TestApp;
  beforeAll(async () => { t = await bootApp({ OFFER_ENFORCE: 'true' }); });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); });

  const farmer = (extra: Record<string, unknown> = {}) => t.http().post('/auth/farmer/register').send({
    phone: nextPhone(), password: PASSWORD, fullName: 'Ali Valiyev', farmName: 'Ali Agro', region: 'Samarqand', district: 'Urgut', ...extra,
  });
  const post = (token: string) => t.http().post('/products').set('Authorization', `Bearer ${token}`).send({ name: 'Pomidor', category: 'Sabzavot', quantityKg: 500, pricePerKg: 4500 });

  it("aksept belgilanmasa ro'yxatdan o'tish rad etiladi; belgilansa versiya, vaqt va IP qayd etiladi", async () => {
    expect((await farmer()).status).toBe(400);
    expect((await farmer({ acceptOffer: false })).status).toBe(400);
    const res = await farmer({ acceptOffer: true });
    expect(res.status).toBe(201);
    expect(res.body.user.offerRequired).toBe(false);
    const u = await t.prisma.user.findUniqueOrThrow({ where: { id: res.body.user.id }, include: { offerAcceptances: true } });
    expect(u).toMatchObject({ offerAccepted: true, offerVersion: 'v1.0-2026' });
    expect(u.offerAcceptedAt).toBeInstanceOf(Date);
    expect(u.offerAcceptedIp).toBeTruthy();
    expect(u.offerAcceptances).toHaveLength(1);
    expect(u.offerAcceptances[0]).toMatchObject({ version: 'v1.0-2026', context: 'REGISTER' });
    expect((await post(res.body.accessToken)).status).toBe(201); // aksept qilingan: e'lon joylash mumkin
  });

  it("yangi versiya chiqqanda (eski aksept) e'lon 403 OFFER_REQUIRED; eski versiya 409; joriy versiya qabul qilingach ruxsat", async () => {
    const reg = await farmer({ acceptOffer: true });
    const token = reg.body.accessToken as string;
    await t.prisma.user.update({ where: { id: reg.body.user.id }, data: { offerVersion: 'v0.9-old' } });
    const login = await t.http().post('/auth/login').send({ phone: reg.body.user.phone, password: PASSWORD });
    expect(login.body.user.offerRequired).toBe(true);
    const blocked = await post(token);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('OFFER_REQUIRED');
    expect((await t.http().get('/offer/current')).body.version).toBe('v1.0-2026');
    const auth = (r: any) => r.set('Authorization', `Bearer ${token}`);
    expect((await auth(t.http().post('/offer/accept')).send({ version: 'v0.9-old', accept: true })).status).toBe(409);
    expect((await auth(t.http().post('/offer/accept')).send({ version: 'v1.0-2026', accept: false })).status).toBe(400);
    expect((await auth(t.http().post('/offer/accept')).send({ version: 'v1.0-2026', accept: true, context: 'RE_ACCEPT' })).status).toBe(200);
    expect((await auth(t.http().get('/offer/status'))).body).toMatchObject({ required: false, acceptedVersion: 'v1.0-2026' });
    expect((await post(token)).status).toBe(201);
    expect(await t.prisma.offerAcceptance.count({ where: { userId: reg.body.user.id } })).toBe(2);
  });
  it("POST /bookings: offerta qabul qilinmagan (eski versiya) market buyurtma bera olmaydi (403 OFFER_REQUIRED); qabul qilingach guard o'tkazadi", async () => {
    const reg = await t.http().post('/auth/market/register').send({
      phone: nextPhone(), password: PASSWORD, fullName: 'Sardor Menejer', companyName: 'Korzinka Market', region: 'Toshkent shahri', district: 'Chilonzor', address: 'Bunyodkor 12', acceptOffer: true,
    });
    expect(reg.status).toBe(201);
    const token = reg.body.accessToken as string;
    const book = () => t.http().post('/bookings').set('Authorization', `Bearer ${token}`).send({});
    await t.prisma.user.update({ where: { id: reg.body.user.id }, data: { offerVersion: 'v0.9-old' } });
    const blocked = await book();
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('OFFER_REQUIRED');
    expect((await t.http().post('/offer/accept').set('Authorization', `Bearer ${token}`).send({ version: 'v1.0-2026', accept: true, context: 'ACTION' })).status).toBe(200);
    const after = await book();
    expect(after.status).not.toBe(403); // guard o'tdi (bo'sh tana DTO validatsiyasidan o'tmaydi: 400)
  });
});
