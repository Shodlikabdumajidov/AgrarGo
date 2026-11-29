import { Prisma } from '@prisma/client';
import { SMS_PROVIDER } from '../src/sms/sms-provider';
import { Account, approve, bearer, book, bootApp, createAdmin, createProduct, nextPhone, pay, registerDriver, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);
const half = (v: Prisma.Decimal) => v.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP);

describe('Hududiy Agent: Proxy-Listing va Split Payment (e2e)', () => {
  let t: TestApp; let sms: { to: string; text: string }[];

  beforeAll(async () => {
    t = await bootApp({ PIN_ENFORCE: 'true' });
    await t.app.listen(0);
    (t.app.get(SMS_PROVIDER) as any).send = async (to: string, text: string) => { sms.push({ to, text }); };
  });
  afterAll(async () => { await t.close(); });
  beforeEach(async () => { await resetDb(t.prisma); sms = []; });

  const H = (who: Account) => ({ Authorization: bearer(who) });
  const settle = () => new Promise((r) => setTimeout(r, 400)); // SMS tranzaksiyadan keyin fonda yuboriladi

  async function verifiedAgent(rate = 0.02) {
    const agent = await registerFarmer(t.http);
    expect((await t.http().post('/agent/apply').set(H(agent)).send({ region: 'Samarqand, Urgut tumani', experience: '5 yil dehqonchilik kooperativida' })).status).toBe(201);
    const admin = await createAdmin(t, 'ADMIN', 'SAFETY_ADMIN');
    const v = await t.http().post(`/admin/agents/${agent.user.id}/verify`).set(H(admin)).send({ commissionRate: rate });
    expect(v.status).toBe(200);
    return { agent, admin };
  }
  const addFarmer = async (agent: Account, extra: Record<string, unknown> = {}) => {
    const r = await t.http().post('/agent/farmers').set(H(agent)).send({ fullName: 'Karim Otaxonov', phone: nextPhone(), village: 'Qo\'shchinor', payoutCardOrPhone: '8600123412341234', ...extra });
    expect(r.status).toBe(201); return r.body as { id: string; phone: string };
  };

  /** Agent e'loni -> bron -> to'lov -> haydovchi -> yo'lda; delivery PIN market qo'lida */
  async function agentWorld(qty = 5000, price = 3000, rate = 0.02) {
    const { agent, admin } = await verifiedAgent(rate);
    const mf = await addFarmer(agent);
    const market = await registerMarket(t.http), driver = await registerDriver(t.http, { capacityKg: 30000 });
    const product = await createProduct(t.http, agent, { name: 'Gilos', quantityKg: qty * 2, pricePerKg: price, managedFarmerId: mf.id });
    const b = (await book(t.http, market, product.id, qty)).body;
    await approve(t.http, agent, b.id); expect((await pay(t.http, market, b.id)).status).toBe(200);
    const id = (await t.http().get('/shipments/available').set(H(driver))).body.find((s: any) => s.bookingId === b.id).id as string;
    expect((await t.http().post(`/shipments/${id}/accept`).set(H(driver))).status).toBe(201);
    const pickup = (await t.http().get('/shipments/mine').set(H(driver))).body.find((s: any) => s.id === id).pin.pickup;
    expect((await t.http().post(`/shipments/${id}/confirm-pickup`).set(H(agent)).send({ pin: pickup })).status).toBe(200);
    const pin = (await t.http().get('/shipments/mine').set(H(market))).body.find((s: any) => s.id === id).pin.delivery as string;
    const payment = await t.prisma.payment.findFirstOrThrow({ where: { bookingId: b.id } });
    return { agent, admin, mf, market, driver, product, id, bookingId: b.id as string, pin, payment, qty, rate };
  }
  type W = Awaited<ReturnType<typeof agentWorld>>;
  const paymentOf = (w: W) => t.prisma.payment.findFirstOrThrow({ where: { bookingId: w.bookingId } });
  const reconcile = async () => (await t.http().get('/finance/reconcile').set(H(await createAdmin(t)))).body;

  // ---------- Ariza va tasdiqlash ----------
  describe('POST /agent/apply va admin tasdiqlashi', () => {
    it("faqat fermer ariza beradi (market 403), ma'lumotsiz ariza 400, takroriy 409", async () => {
      const market = await registerMarket(t.http); const farmer = await registerFarmer(t.http);
      expect((await t.http().post('/agent/apply').set(H(market)).send({ region: 'Urgut', experience: 'bor' })).status).toBe(403);
      expect((await t.http().post('/agent/apply')).status).toBe(401);
      expect((await t.http().post('/agent/apply').set(H(farmer)).send({ region: 'Urgut tumani' })).status).toBe(400);
      expect((await t.http().post('/agent/apply').set(H(farmer)).send({ region: 'Urgut tumani', documentInfo: 'AA1234567' })).status).toBe(201);
      expect((await t.http().post('/agent/apply').set(H(farmer)).send({ region: 'Urgut tumani', documentInfo: 'AA1234567' })).status).toBe(409);
      const me = await t.http().get('/agent/me').set(H(farmer));
      expect(me.body).toMatchObject({ isVerifiedAgent: false, commissionRate: null, application: { status: 'PENDING', region: 'Urgut tumani' } });
    });
    it("tasdiqlanmagan foydalanuvchi dehqonlar ro'yxati va dashboardga kira olmaydi (403)", async () => {
      const farmer = await registerFarmer(t.http);
      for (const r of [t.http().get('/agent/farmers'), t.http().get('/agent/dashboard'), t.http().post('/agent/farmers').send({ fullName: 'Aliyev Vali', phone: nextPhone(), village: 'Yangi', payoutCardOrPhone: '8600123412341234' })]) expect((await r.set(H(farmer))).status).toBe(403);
    });
    it("faqat admin tasdiqlaydi; komissiya 0.5%–5% oralig'ida; ariza APPROVED bo'ladi", async () => {
      const farmer = await registerFarmer(t.http); const other = await registerFarmer(t.http);
      await t.http().post('/agent/apply').set(H(farmer)).send({ region: 'Urgut tumani', experience: 'tajriba' });
      expect((await t.http().post(`/admin/agents/${farmer.user.id}/verify`).set(H(other)).send({ commissionRate: 0.02 })).status).toBe(403); // oddiy foydalanuvchi o'zini tasdiqlay olmaydi
      expect((await t.http().post(`/admin/agents/${farmer.user.id}/verify`).set(H(farmer)).send({ commissionRate: 0.02 })).status).toBe(403);
      const finance = await createAdmin(t, 'ADMIN', 'FINANCE_ADMIN');
      expect((await t.http().post(`/admin/agents/${farmer.user.id}/verify`).set(H(finance)).send({ commissionRate: 0.02 })).status).toBe(403);
      const admin = await createAdmin(t, 'ADMIN', 'SAFETY_ADMIN');
      for (const bad of [0.06, 0.0049, 0, -1, 1]) expect((await t.http().post(`/admin/agents/${farmer.user.id}/verify`).set(H(admin)).send({ commissionRate: bad })).status).toBe(400);
      expect((await t.http().post(`/admin/agents/${other.user.id}/verify`).set(H(admin)).send({ commissionRate: 0.02 })).status).toBe(409); // arizasiz
      const q = await t.http().get('/admin/agents/applications?status=PENDING').set(H(admin));
      expect(q.body).toHaveLength(1); expect(q.body[0]).toMatchObject({ userId: farmer.user.id, status: 'PENDING', region: 'Urgut tumani', user: { isVerifiedAgent: false } });
      const ok = await t.http().post(`/admin/agents/${farmer.user.id}/verify`).set(H(admin)).send({ commissionRate: 0.035 });
      expect(ok.status).toBe(200); expect(ok.body).toMatchObject({ isVerifiedAgent: true, commissionRate: '0.035', region: 'Urgut tumani', application: { status: 'APPROVED' } });
      const u = await t.prisma.user.findUniqueOrThrow({ where: { id: farmer.user.id } }); expect(u.isVerifiedAgent).toBe(true); expect(u.agentVerifiedAt).not.toBeNull();
      expect((await t.http().get('/admin/agents/applications?status=PENDING').set(H(admin))).body).toHaveLength(0);
    });
    it("admin komissiyani o'zgartiradi (0.5–5%), arizani rad etadi, agentlikni bekor qiladi", async () => {
      const { agent, admin } = await verifiedAgent(0.02);
      expect((await t.http().patch(`/admin/agents/${agent.user.id}/commission`).set(H(admin)).send({ commissionRate: 0.051 })).status).toBe(400);
      const r = await t.http().patch(`/admin/agents/${agent.user.id}/commission`).set(H(admin)).send({ commissionRate: 0.005 });
      expect(r.status).toBe(200); expect(r.body.commissionRate).toBe('0.005');
      const rej = await registerFarmer(t.http);
      await t.http().post('/agent/apply').set(H(rej)).send({ region: 'Bulung\'ur', experience: 'yangi' });
      const x = await t.http().post(`/admin/agents/${rej.user.id}/reject`).set(H(admin)).send({ reason: "Hujjatlar to'liq emas" });
      expect(x.status).toBe(200); expect(x.body.application).toMatchObject({ status: 'REJECTED', rejectReason: "Hujjatlar to'liq emas" });
      expect((await t.http().post('/agent/apply').set(H(rej)).send({ region: 'Bulung\'ur', experience: 'qayta' })).status).toBe(201); // rad etilgach qayta ariza mumkin
      expect((await t.http().post(`/admin/agents/${agent.user.id}/revoke`).set(H(admin))).status).toBe(200);
      expect((await t.http().get('/agent/farmers').set(H(agent))).status).toBe(403);
    });
  });

  // ---------- Dehqonlar ----------
  describe('GET/POST /agent/farmers', () => {
    it("agent o'z dehqonlarini qo'shadi va ko'radi; begona agent ularni ko'ra olmaydi (404)", async () => {
      const a1 = (await verifiedAgent()).agent, a2 = (await verifiedAgent()).agent;
      const f = await addFarmer(a1);
      expect((await t.http().post('/agent/farmers').set(H(a1)).send({ fullName: 'Boshqa Dehqon', phone: f.phone, village: 'Xo', payoutCardOrPhone: '8600123412341234' })).status).toBe(409); // bir xil telefon
      expect((await t.http().post('/agent/farmers').set(H(a1)).send({ fullName: 'Xato', phone: '12345', village: 'Xo', payoutCardOrPhone: '8600123412341234' })).status).toBe(400);
      expect((await t.http().get('/agent/farmers').set(H(a1))).body.map((x: any) => x.id)).toEqual([f.id]);
      expect((await t.http().get('/agent/farmers').set(H(a2))).body).toEqual([]);
      expect((await t.http().get(`/agent/farmers/${f.id}`).set(H(a1))).status).toBe(200);
      expect((await t.http().get(`/agent/farmers/${f.id}`).set(H(a2))).status).toBe(404);
      expect((await t.http().get(`/agent/farmers/${'00000000-0000-4000-8000-000000000000'}`).set(H(a1))).status).toBe(404);
    });
  });

  // ---------- E'lon joylash ----------
  describe("POST /products: managedFarmerId", () => {
    it("tasdiqlanmagan foydalanuvchi managedFarmerId bilan e'lon bera olmaydi (403) va e'lon yaratilmaydi", async () => {
      const { agent } = await verifiedAgent(); const mf = await addFarmer(agent); const plain = await registerFarmer(t.http);
      const r = await t.http().post('/products').set(H(plain)).send({ name: 'Olma', category: 'Meva', quantityKg: 100, pricePerKg: 5000, managedFarmerId: mf.id });
      expect(r.status).toBe(403); expect(await t.prisma.product.count()).toBe(0);
      const pending = await registerFarmer(t.http); await t.http().post('/agent/apply').set(H(pending)).send({ region: 'Urgut', experience: 'x' });
      expect((await t.http().post('/products').set(H(pending)).send({ name: 'Olma', category: 'Meva', quantityKg: 100, pricePerKg: 5000, managedFarmerId: mf.id })).status).toBe(403);
    });
    it("agent boshqa agentning dehqonidan foydalana olmaydi (404) va mavjud bo'lmagan ID ham 404", async () => {
      const a1 = (await verifiedAgent()).agent, a2 = (await verifiedAgent()).agent; const f1 = await addFarmer(a1);
      expect((await t.http().post('/products').set(H(a2)).send({ name: 'Olma', category: 'Meva', quantityKg: 100, pricePerKg: 5000, managedFarmerId: f1.id })).status).toBe(404);
      expect((await t.http().post('/products').set(H(a2)).send({ name: 'Olma', category: 'Meva', quantityKg: 100, pricePerKg: 5000, managedFarmerId: '00000000-0000-4000-8000-000000000000' })).status).toBe(404);
      expect((await t.http().post('/products').set(H(a2)).send({ name: 'Olma', category: 'Meva', quantityKg: 100, pricePerKg: 5000, managedFarmerId: 'notuuid' })).status).toBe(400);
      expect(await t.prisma.product.count()).toBe(0);
    });
    it("agent e'loni dehqon va komissiya ulushi bilan yoziladi; bozorda ishonch nishoni ma'lumoti bor, telefon/rekvizit oshkor bo'lmaydi; oddiy e'lon o'zgarmaydi", async () => {
      const { agent } = await verifiedAgent(0.03); const mf = await addFarmer(agent, { fullName: 'Ravshan Qodirov', village: 'Tolli' });
      const p = await createProduct(t.http, agent, { name: 'Shaftoli', managedFarmerId: mf.id });
      const row = await t.prisma.product.findUniqueOrThrow({ where: { id: p.id } });
      expect(row).toMatchObject({ createdByAgentId: agent.user.id, managedFarmerId: mf.id }); expect(row.agentCommissionRate?.toString()).toBe('0.03');
      const plain = await registerFarmer(t.http); const q = await createProduct(t.http, plain, { name: 'Anor' });
      const qr = await t.prisma.product.findUniqueOrThrow({ where: { id: q.id } }); expect(qr.createdByAgentId).toBeNull(); expect(qr.managedFarmerId).toBeNull(); expect(qr.agentCommissionRate).toBeNull();
      const list = await t.http().get('/marketplace?limit=50');
      expect(list.status).toBe(200);
      const items = list.body.items as any[];
      expect(items.find((i) => i.name === 'Shaftoli').agent).toEqual({ fullName: agent.user.fullName, managedFarmer: { fullName: 'Ravshan Qodirov', village: 'Tolli' } });
      expect(items.find((i) => i.name === 'Anor').agent).toBeNull();
      expect(JSON.stringify(list.body)).not.toMatch(/8600123412341234|payoutCardOrPhone|createdByAgentId/);
      expect(JSON.stringify(list.body)).not.toContain(mf.phone);
    });
    it("e'lonni tahrirlashda managedFarmerId o'zgartirib bo'lmaydi", async () => {
      const { agent } = await verifiedAgent(); const f1 = await addFarmer(agent); const f2 = await addFarmer(agent);
      const p = await createProduct(t.http, agent, { managedFarmerId: f1.id });
      await t.http().put(`/products/${p.id}`).set(H(agent)).send({ managedFarmerId: f2.id, pricePerKg: 5000 });
      expect((await t.prisma.product.findUniqueOrThrow({ where: { id: p.id } })).managedFarmerId).toBe(f1.id);
    });
  });

  // ---------- Split Payment ----------
  describe("Uch tomonlama Split Payment", () => {
    it("100% Escrow: agentPayout + farmerNetPayout === fermer ulushi; agent balansi, dehqonga SMS; reconcile mos", async () => {
      const w = await agentWorld(5000, 3000, 0.02); // 15 000 000
      const r = await t.http().post(`/shipments/${w.id}/deliver`).set(H(w.driver)).send({ pin: w.pin });
      expect(r.status).toBe(200); await settle();
      const pay = await paymentOf(w);
      expect(pay.status).toBe('RELEASED');
      const gross = w.payment.amount; const agentPay = half(gross.mul('0.02'));
      expect(pay.agentCommissionAmount.toString()).toBe(agentPay.toString()); expect(pay.agentCommissionAmount.toString()).toBe('300000');
      expect(pay.agentFarmerNet!.toString()).toBe(gross.sub(agentPay).toString());
      expect(pay.agentCommissionAmount.add(pay.agentFarmerNet!).eq(gross)).toBe(true);
      expect(pay).toMatchObject({ agentId: w.agent.user.id, managedFarmerId: w.mf.id });
      expect((await t.prisma.user.findUniqueOrThrow({ where: { id: w.agent.user.id } })).agentBalance.toString()).toBe('300000');
      const e = await t.prisma.agentEarning.findMany(); expect(e).toHaveLength(1); expect(e[0]).toMatchObject({ partial: false, productName: 'Gilos' }); expect(e[0].smsSentAt).not.toBeNull();
      expect(sms).toHaveLength(1);
      expect(sms[0].to).toBe(w.mf.phone);
      expect(sms[0].text).toBe(`AgrarGo: Sizning Gilos hosilingiz 14 700 000 so'mga sotildi. Agent ${w.agent.user.fullName} orqali to'lov rasmiylashtirildi.`);
      expect((await reconcile()).issues).toEqual([]);
      const d = await t.http().get('/agent/dashboard').set(H(w.agent));
      expect(d.body).toMatchObject({ farmers: 1, activeListings: 1, completedDeals: 1, totalCommission: '300000', balance: '300000', totalFarmerNet: '14700000' });
      const hist = await t.http().get(`/agent/farmers/${w.mf.id}`).set(H(w.agent));
      expect(hist.body.history).toHaveLength(1); expect(hist.body.history[0]).toMatchObject({ commission: '300000', farmerNet: '14700000', smsSent: true });
      expect((await t.http().get('/agent/farmers').set(H(w.agent))).body[0]).toMatchObject({ deals: 1, commissionTotal: '300000', farmerNetTotal: '14700000' });
    });
    it("oddiy fermer e'loni: komissiya 0, agent yozuvi va SMS yo'q (mavjud algoritm o'zgarmaydi)", async () => {
      const farmer = await registerFarmer(t.http), market = await registerMarket(t.http), driver = await registerDriver(t.http, { capacityKg: 30000 });
      const product = await createProduct(t.http, farmer, { quantityKg: 4000, pricePerKg: 3000 });
      const b = (await book(t.http, market, product.id, 1000)).body; await approve(t.http, farmer, b.id); await pay(t.http, market, b.id);
      const id = (await t.http().get('/shipments/available').set(H(driver))).body[0].id; await t.http().post(`/shipments/${id}/accept`).set(H(driver));
      const pk = (await t.http().get('/shipments/mine').set(H(driver))).body.find((s: any) => s.id === id).pin.pickup; await t.http().post(`/shipments/${id}/confirm-pickup`).set(H(farmer)).send({ pin: pk });
      const pin = (await t.http().get('/shipments/mine').set(H(market))).body.find((s: any) => s.id === id).pin.delivery;
      expect((await t.http().post(`/shipments/${id}/deliver`).set(H(driver)).send({ pin })).status).toBe(200); await settle();
      const row = await t.prisma.payment.findFirstOrThrow({ where: { bookingId: b.id } });
      expect(row.status).toBe('RELEASED'); expect(row.agentCommissionAmount.toString()).toBe('0'); expect(row.agentId).toBeNull(); expect(row.agentFarmerNet).toBeNull();
      expect(await t.prisma.agentEarning.count()).toBe(0); expect(sms).toHaveLength(0);
      expect((await reconcile()).issues).toEqual([]);
    });
    it("komissiya ulushi e'lon joylangan paytda qayd etiladi: keyin admin o'zgartirsa ham shu bitim eski ulush bilan hisoblanadi", async () => {
      const w = await agentWorld(1000, 4333, 0.04);
      await t.http().patch(`/admin/agents/${w.agent.user.id}/commission`).set(H(w.admin)).send({ commissionRate: 0.005 });
      expect((await t.http().post(`/shipments/${w.id}/deliver`).set(H(w.driver)).send({ pin: w.pin })).status).toBe(200); await settle();
      const pay = await paymentOf(w); expect(pay.agentCommissionAmount.toString()).toBe(half(w.payment.amount.mul('0.04')).toString());
      expect((await t.prisma.agentEarning.findFirstOrThrow()).rate.toString()).toBe('0.04');
    });
    it("tiyinli summada ham yig'indi aniq: har xil narx/miqdor/ulush bilan 8 ta bitim", async () => {
      for (const [qty, price, rate] of [[137, 2777, 0.005], [999, 1234.56, 0.0125], [2500, 3999.99, 0.05], [321, 47.5, 0.02], [1000, 1, 0.0333], [77, 12345.67, 0.0275], [5000, 3000.5, 0.015], [1234, 999.99, 0.0499]] as const) {
        await resetDb(t.prisma); sms = [];
        const w = await agentWorld(qty, price, rate);
        expect((await t.http().post(`/shipments/${w.id}/deliver`).set(H(w.driver)).send({ pin: w.pin })).status).toBe(200);
        const p = await paymentOf(w);
        expect(p.agentCommissionAmount.add(p.agentFarmerNet!).eq(w.payment.amount)).toBe(true);
        expect(p.agentCommissionAmount.toString()).toBe(half(w.payment.amount.mul(D(rate))).toString());
        expect((await reconcile()).issues).toEqual([]);
      }
    }, 60000);
    it("Partial Escrow: komissiya fermerning QABUL QILINGAN ulushidan; xaridorga qaytarish o'zgarmaydi; SMS 'qisman qabul'", async () => {
      const w = await agentWorld(5000, 3000, 0.02);
      const acc = await t.http().post(`/orders/${w.id}/partial-accept`).set(H(w.market)).field('acceptedQuantity', '4000').field('rejectionReason', 'LOW_QUALITY').field('pin', w.pin).attach('photos', PNG, 'a.png');
      expect(acc.status).toBe(200); await settle();
      expect(sms.map((m) => m.text).join('\n')).toMatch(/qisman qabul qildi va foto-dalil yubordi/); // dehqonga: xaridor qisman qabul qildi
      expect(sms[0].to).toBe(w.mf.phone); sms = [];
      // agent (shipment egasi) foto-dalilni ko'radi va tasdiqlaydi
      expect((await t.http().get(`/orders/${w.id}/partial`).set(H(w.agent))).body.evidencePhotos).toHaveLength(1);
      expect((await t.http().post(`/orders/${w.id}/partial-confirm`).set(H(w.agent))).status).toBe(200); await settle();
      const pay = await paymentOf(w); const gross = w.payment.amount.mul(4000).div(5000); // 12 000 000
      expect(pay.status).toBe('RELEASED'); expect(pay.amount.eq(gross)).toBe(true);
      expect(pay.refundedAmount.eq(w.payment.amount.sub(gross))).toBe(true);
      expect(pay.agentCommissionAmount.toString()).toBe('240000'); expect(pay.agentFarmerNet!.toString()).toBe('11760000');
      expect(pay.agentCommissionAmount.add(pay.agentFarmerNet!).add(pay.refundedAmount).eq(w.payment.amount)).toBe(true);
      expect((await t.prisma.user.findUniqueOrThrow({ where: { id: w.agent.user.id } })).agentBalance.toString()).toBe('240000');
      expect(sms).toHaveLength(1); expect(sms[0].text).toBe(`AgrarGo: Sizning Gilos hosilingiz 11 760 000 so'mga sotildi (qisman qabul). Agent ${w.agent.user.fullName} orqali to'lov rasmiylashtirildi.`);
      expect((await t.prisma.agentEarning.findFirstOrThrow()).partial).toBe(true);
      expect((await reconcile()).issues).toEqual([]);
    });
    it("Partial Escrow nizosi: moderator foizi bo'yicha fermer ulushidan agent komissiyasi ajratiladi", async () => {
      const w = await agentWorld(2000, 4000, 0.025);
      expect((await t.http().post(`/orders/${w.id}/partial-accept`).set(H(w.market)).field('acceptedQuantity', '1500').field('rejectionReason', 'SHORTAGE').field('pin', w.pin).attach('photos', PNG, 'a.png')).status).toBe(200);
      expect((await t.http().post(`/orders/${w.id}/partial-dispute`).set(H(w.agent)).send({ note: 'Vazn to\'g\'ri edi' })).status).toBe(200);
      const adm = await createAdmin(t);
      expect((await t.http().post(`/admin/disputes/${w.id}/resolve`).set(H(adm)).send({ farmerPercent: 90 })).status).toBe(200); await settle();
      const pay = await paymentOf(w); const gross = half(w.payment.amount.mul(90).div(100)).toString();
      expect(pay.amount.toString()).toBe(gross);
      expect(pay.agentCommissionAmount.toString()).toBe(half(D(gross).mul('0.025')).toString());
      expect(pay.agentCommissionAmount.add(pay.agentFarmerNet!).eq(pay.amount)).toBe(true);
      expect(sms.some((m) => m.to === w.mf.phone && /so'mga sotildi \(qisman qabul\)/.test(m.text))).toBe(true);
      expect((await reconcile()).issues).toEqual([]);
    });
    it("SMS 3 tilda: dehqon tili ru/en bo'lsa shu tilda yuboriladi", async () => {
      for (const [language, re] of [['ru', /Ваш урожай «Gilos» продан на 14 700 000 сум/], ['en', /Your Gilos harvest was sold for 14 700 000 UZS/]] as const) {
        await resetDb(t.prisma); sms = [];
        const { agent } = await verifiedAgent(); const mf = await addFarmer(agent, { language });
        const market = await registerMarket(t.http), driver = await registerDriver(t.http, { capacityKg: 30000 });
        const product = await createProduct(t.http, agent, { name: 'Gilos', quantityKg: 10000, pricePerKg: 3000, managedFarmerId: mf.id });
        const b = (await book(t.http, market, product.id, 5000)).body; await approve(t.http, agent, b.id); await pay(t.http, market, b.id);
        const id = (await t.http().get('/shipments/available').set(H(driver))).body[0].id; await t.http().post(`/shipments/${id}/accept`).set(H(driver));
        const pk = (await t.http().get('/shipments/mine').set(H(driver))).body.find((s: any) => s.id === id).pin.pickup; await t.http().post(`/shipments/${id}/confirm-pickup`).set(H(agent)).send({ pin: pk });
        const pin = (await t.http().get('/shipments/mine').set(H(market))).body.find((s: any) => s.id === id).pin.delivery;
        await t.http().post(`/shipments/${id}/deliver`).set(H(driver)).send({ pin }); await settle();
        expect(sms[0].text).toMatch(re);
      }
    });
  });
});
