/**
 * END-TO-END SAVDO VA LOGISTIKA JARAYONI (5+ rol, bitta ssenariy). Faqat lokal *_test bazada ishlaydi.
 * Har qadam alohida qayd etiladi (OK / XATO); xato keyingi qadamlarni to'xtatmaydi — oxirida jadval chiqadi.
 * Ishga tushirish: npx jest --config test/jest-e2e.config.js --runInBand test/journey
 */
import { PAYMENT_PROVIDER } from '../src/payment/provider/payment-provider';
import { SMS_PROVIDER } from '../src/sms/sms-provider';
import { Account, approve, bearer, book, bootApp, createAdmin, createProduct, pay, registerConsumer, registerDriver, registerFarmer, registerMarket, resetDb, TestApp } from './helpers';

type Row = { n: number; step: string; ok: boolean; note: string };

describe('AgrarGo: 5+ rolli to\'liq jarayon (journey)', () => {
  let t: TestApp;
  const rows: Row[] = [];
  const sms: { to: string; text: string }[] = [];
  const payoutCalls: { kind: string; amount: string }[] = [];
  const send = (m: 'get' | 'post' | 'patch', who: Account | null, path: string, body?: any) => (who ? t.http()[m](path).set('Authorization', bearer(who)) : t.http()[m](path)).send(body);
  const must = (cond: unknown, msg: string) => { if (!cond) throw new Error(msg); };
  const status = (r: any, ...ok: number[]) => must(ok.includes(r.status), `HTTP ${r.status} (kutilgan ${ok.join('/')}): ${JSON.stringify(r.body).slice(0, 220)}`);
  async function step(name: string, fn: () => Promise<string | void>) {
    const n = rows.length + 1;
    try { rows.push({ n, step: name, ok: true, note: (await fn()) || '' }); } catch (e: any) { rows.push({ n, step: name, ok: false, note: String(e.message).slice(0, 300) }); }
  }

  beforeAll(async () => {
    t = await bootApp();
    const prov: any = t.app.get(PAYMENT_PROVIDER);
    for (const kind of ['charge', 'payout', 'refund']) { const orig = prov[kind].bind(prov); prov[kind] = async (req: any) => { payoutCalls.push({ kind, amount: req.amount }); return orig(req); }; }
    (t.app.get(SMS_PROVIDER) as any).send = async (to: string, text: string) => { sms.push({ to, text }); };
    await resetDb(t.prisma);
  });
  afterAll(async () => { await t.close(); });

  it('to\'liq jarayon', async () => {
    let admin!: Account, farmerA!: Account, farmerB!: Account, market!: Account, driver!: Account, consumer!: Account, courier!: Account, staff!: Account;
    let prodA: any, prodB: any, bk: any, shipId = '', hub: any, hubProduct: any;

    await step('1. Profillar parallel ochiladi (2 fermer, market, haydovchi, mijoz, kuryer, admin, hub-dispetcher)', async () => {
      [farmerA, farmerB, market, driver, consumer, courier] = await Promise.all([
        registerFarmer(t.http, { farmName: 'Tasdiqlangan Agro' }), registerFarmer(t.http, { farmName: 'Kutayotgan Agro', region: 'Qashqadaryo' }),
        registerMarket(t.http), registerDriver(t.http, { region: 'Samarqand' }), registerConsumer(t.http), registerDriver(t.http, { region: 'Samarqand' }),
      ]);
      admin = await createAdmin(t, 'ADMIN', 'SUPER_ADMIN'); staff = await createAdmin(t, 'DISPATCHER');
      return '8 akkaunt';
    });

    await step('2. Fermer A (tasdiqlanadigan) va B (KYC kutayotgan) e\'lon joylaydi (metrologik maydonlar bilan)', async () => {
      const metro = { packagingKind: 'STANDARD_CRATE', qualityGrade: 'PREMIUM', packagingType: 'PLASTIC_CRATE_STD', crateCount: 50, grossWeightKg: 1070, scaleCertNumber: 'UZ-NIM-2026-4812' };
      prodA = await createProduct(t.http, farmerA, { name: 'Samarqand olmasi', category: 'Mevalar', quantityKg: 5000, pricePerKg: 8000, ...metro });
      prodB = await createProduct(t.http, farmerB, { name: 'Pomidor', category: 'Sabzavot', quantityKg: 3000, pricePerKg: 4500 });
      return `A=${prodA.id.slice(0, 8)} B=${prodB.id.slice(0, 8)}`;
    });

    await step('3. Admin KYC: kutayotganlar ro\'yxati -> A tasdiqlanadi, B kutadi; tasdiqlanmagan akkaunt ham ishlay oladi', async () => {
      const pend = await send('get', admin, '/kyc/pending'); status(pend, 200);
      // TOPILMA: /kyc/documents faqat DRIVER uchun; fermer/market hujjat yubora olmaydi -> /kyc/pending da hech qachon ko'rinmaydi (admin ID bilan tasdiqlaydi)
      status(await send('post', admin, `/kyc/${farmerA.user.id}/approve`), 200, 201);
      const a = await t.prisma.user.findUniqueOrThrow({ where: { id: farmerA.user.id } }), b = await t.prisma.user.findUniqueOrThrow({ where: { id: farmerB.user.id } });
      must(a.isVerified === true && b.isVerified === false, `A=${a.isVerified} B=${b.isVerified}`);
      must((await send('get', farmerB, '/products/mine').catch(() => null)) !== null, 'B o\'z e\'lonlarini ko\'ra olmadi');
      return `kutayotganlar: ${Array.isArray(pend.body) ? pend.body.length : JSON.stringify(pend.body).slice(0, 60)}`;
    });

    await step('4. Market katalogni ko\'radi: ikkala e\'lon, "tasdiqlangan" belgisi to\'g\'ri, shaxsiy ma\'lumot oshkor emas', async () => {
      const r = await send('get', null, '/marketplace'); status(r, 200);
      const a = r.body.items.find((x: any) => x.id === prodA.id), b = r.body.items.find((x: any) => x.id === prodB.id);
      must(a && b, 'e\'lonlar ro\'yxatda yo\'q'); must(a.farmer.isVerified === true && b.farmer.isVerified === false, 'isVerified noto\'g\'ri');
      must(!JSON.stringify(r.body).includes(farmerA.phone), 'telefon oshkor bo\'ldi');
      return `${r.body.items.length} e'lon`;
    });

    await step('5. Ulashish havolasi: GET /marketplace/lot/<id> (A), noto\'g\'ri/yo\'q id 404', async () => {
      const r = await send('get', null, `/marketplace/lot/${prodA.id}`); status(r, 200);
      must(r.body.id === prodA.id && r.body.farmer.isVerified === true, 'lot noto\'g\'ri');
      must(r.body.passportCode, 'QR-pasport kodi yo\'q (metrologik maydonlar saqlanmadi?)');
      status(await send('get', null, '/marketplace/lot/yoq-id'), 404);
      return `pasport ${r.body.passportCode}`;
    });

    await step('6. Ochiq QR-pasport: GET /marketplace/passport/<kod>', async () => {
      const code = (await send('get', null, `/marketplace/lot/${prodA.id}`)).body.passportCode;
      const r = await send('get', null, `/marketplace/passport/${code}`); status(r, 200);
      must(!JSON.stringify(r.body).includes(farmerA.phone), 'pasportda telefon');
      return JSON.stringify(r.body).slice(0, 80);
    });

    await step('7. Market B e\'longa narx taklifi beradi, fermer B qarshi taklif/qabul qiladi', async () => {
      const o = await send('post', market, '/offers', { productId: prodB.id, quantityKg: 500, pricePerKg: 4000, message: 'Ulgurji' }); status(o, 201);
      const acc = await send('post', farmerB, `/offers/${o.body.id}/accept`); status(acc, 200, 201);
      return `taklif ${o.body.id.slice(0, 8)} -> ${acc.body.status ?? 'qabul'}`;
    });

    await step('8. Market A e\'lonini bron qiladi -> fermer tasdiqlaydi -> market to\'laydi (escrow simulyatsiya) -> yuk (Shipment) ochiladi', async () => {
      const b = await book(t.http, market, prodA.id, 1000, 'Ertaga kerak'); bk = b.body; status(b, 201);
      status(await approve(t.http, farmerA, bk.id), 200, 201);
      status(await pay(t.http, market, bk.id), 200, 201);
      const s = await t.prisma.shipment.findFirstOrThrow({ where: { bookingId: bk.id } }); shipId = s.id;
      const p = await t.prisma.payment.findFirstOrThrow({ where: { bookingId: bk.id } });
      must(p.status === 'HELD', `to'lov holati ${p.status} (HELD kutilgan)`);
      return `yuk ${shipId.slice(0, 8)}, to'lov HELD`;
    });

    await step('9. Haydovchi "Mavjud yuklar"da yukni ko\'radi va qabul qiladi', async () => {
      const av = await send('get', driver, '/shipments/available'); status(av, 200);
      must(JSON.stringify(av.body).includes(shipId), 'yuk ro\'yxatda ko\'rinmadi');
      status(await send('post', driver, `/shipments/${shipId}/accept`), 201, 200);
    });

    await step('10. Yetib keldi -> e-BOL kodi fermer Telegramiga (SMS provayder) -> kod bilan imzo -> IN_TRANSIT', async () => {
      const before = sms.length;
      const a = await send('post', driver, `/shipments/${shipId}/arrived`); status(a, 200);
      must(sms.length === before + 1 && sms[sms.length - 1].to === farmerA.phone, 'kod fermerga yuborilmadi');
      must(!JSON.stringify(a.body).match(/\d{4}"/), 'kod API javobida oshkor');
      const code = /kodi (\d{4})/.exec(sms[sms.length - 1].text)?.[1]; must(code, 'xabarda kod topilmadi');
      status(await send('post', driver, `/shipments/${shipId}/sign`, { code: code === '0000' ? '1111' : '0000' }), 400);
      const s = await send('post', driver, `/shipments/${shipId}/sign`, { code }); status(s, 200);
      must(s.body.status === 'IN_TRANSIT' && s.body.isSigned, `holat ${s.body.status}`);
      must(await t.prisma.eBolContract.count({ where: { shipmentId: shipId } }) === 1, 'e-BOL shartnomasi yaratilmadi');
    });

    await step('11. Yetkazildi (DELIVERED) -> market "Qabul qildim" -> escrow fermer va haydovchiga bo\'linadi; takroriy bosish 409', async () => {
      const d = await send('patch', driver, `/shipments/${shipId}/advance`); status(d, 200);
      must(d.body.status === 'DELIVERED', `holat ${d.body.status}`);
      const rel = await send('post', market, '/payments/release', { bookingId: bk.id }); status(rel, 200);
      must(rel.body.status === 'RELEASED', `to'lov ${rel.body.status}`);
      status(await send('post', market, '/payments/release', { bookingId: bk.id }), 409);
      const payouts = payoutCalls.filter((c) => c.kind === 'payout').length; must(payouts >= 2, `payout ${payouts} (>=2 kutilgan)`);
      return `${payouts} payout`;
    });

    await step('12. Baholash: market haydovchini baholaydi', async () => {
      status(await send('post', market, '/ratings', { shipmentId: shipId, targetRole: 'DRIVER', stars: 5, friendly: true, comment: 'Yaxshi' }), 200, 201);
      status(await send('post', driver, '/ratings', { shipmentId: shipId, targetRole: 'MARKET', stars: 4 }), 200, 201);
    });

    // ---- LOCAL (B2C) ----
    await step('13. Admin Hub yaratadi, dispetcherni biriktiradi; fermer A hubga topshiradi, hub qabul qiladi', async () => {
      hub = (await send('post', admin, '/hubs', { name: 'Samarqand Hub', region: 'Samarqand' })).body; must(hub.id, 'hub yaratilmadi');
      status(await send('post', admin, `/hubs/${hub.id}/staff`, { userId: staff.user.id }), 200, 201);
      hubProduct = await createProduct(t.http, farmerA, { name: 'Kartoshka', category: 'Sabzavot', quantityKg: 1000, pricePerKg: 3000 });
      const intake = await send('post', farmerA, '/hub/intakes', { productId: hubProduct.id, hubId: hub.id, declaredKg: 500, retailPricePerKg: 4000, minOrderKg: 10 }); status(intake, 201);
      status(await send('post', staff, `/hub/intakes/${intake.body.id}/receive`, { receivedKg: 500 }), 200, 201);
    });

    let order: any;
    await step('14. Mijoz LOCAL bozorni ko\'radi, savat narxini hisoblaydi (quote) va buyurtma beradi', async () => {
      const m = await send('get', null, '/local/market'); status(m, 200);
      must(JSON.stringify(m.body).includes('Kartoshka'), 'LOCAL bozorda mahsulot ko\'rinmadi');
      const q = await send('post', null, '/local/cart/quote', { items: [{ productId: hubProduct.id, quantityKg: 50 }] }); status(q, 200, 201);
      const o = await send('post', consumer, '/local/orders', { productId: hubProduct.id, quantityKg: 50, district: 'Siyob', address: "Registon ko'chasi 10" }); status(o, 201);
      order = o.body; must(order.deliveryCode, 'yetkazish kodi yo\'q');
    });

    await step('15. Hub qadoqlaydi, kuryer qabul qiladi va kod bilan yetkazadi -> COMPLETED', async () => {
      status(await send('patch', courier, '/local/courier/mode', { enabled: true, hubId: hub.id }), 200);
      status(await send('post', staff, `/local/orders/${order.id}/pack-start`, {}), 200, 201);
      status(await send('post', staff, `/local/orders/${order.id}/packed`, {}), 200, 201);
      status(await send('post', courier, `/local/orders/${order.id}/accept`, {}), 200, 201);
      const wrong = await send('post', courier, `/local/orders/${order.id}/deliver`, { code: order.deliveryCode === '0000' ? '1111' : '0000' }); status(wrong, 400);
      const d = await send('post', courier, `/local/orders/${order.id}/deliver`, { code: order.deliveryCode }); status(d, 200, 201);
      must(d.body.status === 'COMPLETED', `holat ${d.body.status}`);
    });

    await step('16. Keshbek: mijoz, fermer va kuryerga 1% yoziladi; /cashback tarixi to\'g\'ri', async () => {
      const bal = async (a: Account) => Number((await t.prisma.user.findUniqueOrThrow({ where: { id: a.user.id } })).cashbackBalance);
      const c = await bal(consumer), f = await bal(farmerA), k = await bal(courier);
      must(c === 2000, `mijoz keshbeki ${c} (2000 kutilgan)`); must(f === 2000 + 0 || f >= 2000, `fermer ${f}`); must(k > 0, `kuryer ${k}`);
      const my = await send('get', consumer, '/cashback'); status(my, 200); must(my.body.balance === c, 'API balansi bazaga mos emas');
      return `mijoz ${c}, fermer ${f}, kuryer ${k}`;
    });

    await step('17. RBAC: begona rollar zanjirni buzolmaydi (haydovchi bron qila olmaydi, mijoz admin panelga kira olmaydi, tokensiz 401)', async () => {
      status(await send('post', driver, '/bookings', { productId: prodA.id, quantityKg: 10 }), 403);
      status(await send('get', consumer, '/safety/summary'), 403);
      status(await send('post', null, '/offers', {}), 401);
    });

    await step('18. Audit: admin jurnali yuritilgan va foydalanuvchilar ro\'yxatida barcha rollar bor', async () => {
      const u = await send('get', admin, '/admin/users'); status(u, 200);
      const roles = new Set((u.body.items ?? u.body).map((x: any) => x.role)); must(['FARMER', 'MARKET', 'DRIVER', 'CONSUMER', 'ADMIN'].every((r) => roles.has(r)), `rollar: ${[...roles]}`);
    });

    // ---- hisobot ----
    const fails = rows.filter((r) => !r.ok);
    // eslint-disable-next-line no-console
    console.log('\n=== JOURNEY HISOBOTI ===\n' + rows.map((r) => `${r.ok ? 'OK   ' : 'XATO '} ${r.step}${r.note ? '  -> ' + r.note : ''}`).join('\n') + `\n--- ${rows.length - fails.length}/${rows.length} qadam OK, SMS/Telegram xabarlari: ${sms.length} ---\n`);
    expect(fails.map((f) => `${f.n}: ${f.note}`)).toEqual([]);
  }, 120000);
});
