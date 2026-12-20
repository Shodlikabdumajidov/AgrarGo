import { bootApp, createProduct, registerFarmer, resetDb, TestApp } from './helpers';

describe('Ulashish havolasi: GET /marketplace/lot/:id (e2e)', () => {
  let t: TestApp;
  beforeAll(async () => { t = await bootApp(); });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); });

  it("ochiq (tokensiz): aynan shu e'lonni ro'yxat bilan bir xil ochiq maydonlarda qaytaradi", async () => {
    const farmer = await registerFarmer(t.http);
    const a = await createProduct(t.http, farmer, { name: 'Olma' });
    await createProduct(t.http, farmer, { name: 'Olma' }); // bir xil nom: ID bilan ajraladi
    const res = await t.http().get(`/marketplace/lot/${a.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(a.id);
    expect(res.body.farmer.farmName).toBeDefined();
    expect(res.body.farmer.phone).toBeUndefined();
    expect(res.body.farmer.user).toBeUndefined();
  });

  it("noto'g'ri yoki yo'q ID — 404, sotilib bo'lgan/faol bo'lmagan e'lon ham 404", async () => {
    const farmer = await registerFarmer(t.http);
    const a = await createProduct(t.http, farmer);
    expect((await t.http().get('/marketplace/lot/xyz')).status).toBe(404);
    expect((await t.http().get('/marketplace/lot/00000000-0000-4000-8000-000000000000')).status).toBe(404);
    await t.prisma.product.update({ where: { id: a.id }, data: { status: 'ARCHIVED' as any } }).catch(async () => { await t.prisma.product.update({ where: { id: a.id }, data: { quantityKg: 0 } }); });
    expect((await t.http().get(`/marketplace/lot/${a.id}`)).status).toBe(404);
  });
});
