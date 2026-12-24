"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportsService = void 0;
exports.monthRange = monthRange;
const staged_totals_1 = require("../deal/staged-totals");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const subscription_logic_1 = require("../subscription/subscription.logic");
const xlsx_1 = require("./xlsx");
const PAY_UZ = { PENDING: 'Kutilmoqda', HELD: "Escrow'da", RELEASED: "Fermerga o'tkazilgan", REFUNDED: 'Qaytarilgan', CANCELLED: 'Bekor qilingan' };
const BOOK_UZ = { PENDING: 'Kutilmoqda', APPROVED: 'Tasdiqlangan', REJECTED: 'Rad etilgan', CANCELLED: 'Bekor qilingan' };
const WH_UZ = { PENDING: 'Kutilmoqda', PICKING: "Yig'ilmoqda", PICKED: 'Yig\'ildi', DISPATCHED: "Yo'lda", DELIVERED: 'Yetkazilgan', CANCELLED: 'Bekor qilingan' };
const ROLE_UZ = { FARMER: 'Fermer', DRIVER: 'Haydovchi', MARKET: 'Market', ADMIN: 'Admin', DISPATCHER: 'Dispetcher' };
const SUB_UZ = { TRIAL: 'Sinov', ACTIVE: 'Faol', EXPIRED: 'Tugagan', EXEMPT: 'Ozod' };
const n = (v) => Number(v ?? 0);
function monthRange(month) {
    if (!month || month === 'all')
        return { label: 'Barcha vaqt' };
    const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
    if (!m)
        throw new common_1.BadRequestException("month YYYY-MM ko'rinishida (yoki 'all') bo'lishi kerak");
    const y = Number(m[1]), mo = Number(m[2]);
    return { gte: new Date(Date.UTC(y, mo - 1, 1)), lt: new Date(Date.UTC(y, mo, 1)), label: month };
}
function dayRange(from, to) {
    const parse = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || isNaN(Date.parse(s)))
        throw new common_1.BadRequestException("Sana YYYY-MM-DD ko'rinishida bo'lishi kerak"); return new Date(s + 'T00:00:00Z'); };
    const gte = from ? parse(from) : undefined;
    const lt = to ? new Date(parse(to).getTime() + 86_400_000) : undefined;
    if (gte && lt && gte >= lt)
        throw new common_1.BadRequestException("'from' sanasi 'to' dan oldin bo'lishi kerak");
    return { gte, lt, label: `${from ?? '...'} — ${to ?? '...'}` };
}
let ReportsService = class ReportsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async market(user, month) {
        if (!user.market)
            throw new common_1.ForbiddenException('Market profili topilmadi');
        const mid = user.market.id;
        const r = monthRange(month);
        const createdAt = r.gte || r.lt ? { gte: r.gte, lt: r.lt } : undefined;
        const [bookings, payments, orders] = await Promise.all([
            this.prisma.booking.findMany({ where: { marketId: mid, createdAt }, orderBy: { createdAt: 'desc' }, take: xlsx_1.MAX_ROWS, include: { product: { select: { name: true, farmer: { select: { farmName: true } } } } } }),
            this.prisma.payment.findMany({
                where: { createdAt, OR: [{ booking: { marketId: mid } }, { warehouseOrder: { marketId: mid } }] }, orderBy: { createdAt: 'desc' }, take: xlsx_1.MAX_ROWS,
                include: {
                    booking: { select: { quantityKg: true, pricePerKg: true, product: { select: { name: true, farmer: { select: { farmName: true } } } } } },
                    warehouseOrder: { select: { quantityKg: true, pricePerKg: true, item: { select: { name: true, farmer: { select: { farmName: true } } } } } },
                },
            }),
            this.prisma.warehouseOrder.findMany({ where: { marketId: mid, createdAt }, orderBy: { createdAt: 'desc' }, take: xlsx_1.MAX_ROWS, include: { item: { select: { name: true, farmer: { select: { farmName: true } } } } } }),
        ]);
        const stg = await (0, staged_totals_1.stagedTurnover)(this.prisma, { marketId: mid, from: createdAt?.gte, to: createdAt?.lt, toExclusive: true });
        const sum = (st) => payments.filter((p) => st.includes(p.status)).reduce((a, p) => a + n(p.amount), 0);
        const fee = (k, st) => payments.filter((p) => st.includes(p.status)).reduce((a, p) => a + n(p[k]), 0);
        const wb = (0, xlsx_1.newWorkbook)();
        (0, xlsx_1.summarySheet)(wb, `Market hisoboti: ${user.market.companyName}`, [
            ['Davr', r.label],
            ['Bronlar soni', bookings.length],
            ['Tasdiqlangan bronlar', bookings.filter((b) => b.status === 'APPROVED').length],
            ["Jami xarid summasi (bekor qilinmagan to'lovlar), so'm", sum([client_1.PaymentStatus.PENDING, client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED])],
            ["To'langan (Escrow + o'tkazilgan), so'm", sum([client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED])],
            ["Bosqichli bitimlar: tasdiqlangan bo'nak (mahsulot ulushi), so'm", n(stg.deposit)],
            ["Bosqichli bitimlar: tasdiqlangan qoldiq to'lov (mahsulot ulushi), so'm", n(stg.final)],
            ["Bosqichli bitimlar: yetkazish haqi (to'langan ulush), so'm", n(stg.deliveryTotal)],
            ["Bosqichli bitimlar: xizmat haqi (to'langan ulush), so'm", n(stg.serviceFeeTotal)],
            ["Escrow'dagi mablag' (faqat eski oqim), so'm", sum([client_1.PaymentStatus.HELD])],
            ["Fermerga o'tkazilgan (faqat eski oqim), so'm", sum([client_1.PaymentStatus.RELEASED])],
            ["Qaytarilgan, so'm", sum([client_1.PaymentStatus.REFUNDED])],
            ["Kutilayotgan to'lovlar, so'm", sum([client_1.PaymentStatus.PENDING])],
            ["Yetkazib berish haqi (haydovchilarga), so'm", fee('deliveryFee', [client_1.PaymentStatus.PENDING, client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED])],
            ["Xizmat haqi (platforma), so'm", fee('serviceFee', [client_1.PaymentStatus.PENDING, client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED])],
            ["Jami to'lanadigan (mahsulot + yetkazish + xizmat), so'm", sum([client_1.PaymentStatus.PENDING, client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED]) + fee('deliveryFee', [client_1.PaymentStatus.PENDING, client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED]) + fee('serviceFee', [client_1.PaymentStatus.PENDING, client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED])],
            ['Ombor buyurtmalari soni', orders.length],
            ["Ombor buyurtmalari summasi (bekor qilinmagan), so'm", orders.filter((o) => o.status !== 'CANCELLED').reduce((a, o) => a + n(o.totalPrice), 0)],
        ]);
        (0, xlsx_1.addSheet)(wb, 'Bronlar', [
            { header: 'Sana', key: 'd', fmt: 'date', width: 18 }, { header: 'Mahsulot', key: 'p', width: 22 }, { header: 'Fermer', key: 'f', width: 24 },
            { header: 'Miqdor (kg)', key: 'q', fmt: 'kg' }, { header: "Narx (so'm/kg)", key: 'pr', fmt: 'money' }, { header: "Summa (so'm)", key: 's', fmt: 'money' }, { header: 'Holati', key: 'st', width: 16 },
        ], bookings.map((b) => ({ d: b.createdAt, p: b.product.name, f: b.product.farmer.farmName, q: n(b.quantityKg), pr: n(b.pricePerKg), s: n(b.quantityKg) * n(b.pricePerKg), st: BOOK_UZ[b.status] ?? b.status })));
        (0, xlsx_1.addSheet)(wb, "To'lovlar", [
            { header: 'Sana', key: 'd', fmt: 'date', width: 18 }, { header: 'Manba', key: 'src', width: 14 }, { header: 'Mahsulot', key: 'p', width: 22 }, { header: 'Fermer', key: 'f', width: 24 },
            { header: 'Miqdor (kg)', key: 'q', fmt: 'kg' }, { header: "Narx (so'm/kg)", key: 'pr', fmt: 'money' }, { header: "Mahsulot — fermerga (so'm)", key: 's', fmt: 'money' }, { header: "Yetkazib berish — haydovchiga (so'm)", key: 'dl', fmt: 'money' }, { header: "Xizmat haqi — platforma (so'm)", key: 'sv', fmt: 'money' }, { header: "Jami to'lov (so'm)", key: 'tt', fmt: 'money' }, { header: "Omborxona haqi (so'm)", key: 'fee', fmt: 'money' },
            { header: 'Holati', key: 'st', width: 22 }, { header: "Escrow'ga o'tgan", key: 'h', fmt: 'date' }, { header: "Fermerga o'tkazilgan", key: 'rl', fmt: 'date' },
        ], payments.map((p) => {
            const src = p.booking ?? p.warehouseOrder;
            const prod = p.booking?.product ?? p.warehouseOrder?.item;
            return { d: p.createdAt, src: p.booking ? 'Bron' : 'Ombor', p: prod?.name, f: prod?.farmer.farmName, q: n(src?.quantityKg), pr: n(src?.pricePerKg), s: n(p.amount), dl: n(p.deliveryFee), sv: n(p.serviceFee), tt: n(p.amount) + n(p.deliveryFee) + n(p.serviceFee), fee: n(p.feeAmount), st: PAY_UZ[p.status] ?? p.status, h: p.heldAt, rl: p.releasedAt };
        }));
        (0, xlsx_1.addSheet)(wb, 'Ombor buyurtmalari', [
            { header: 'Sana', key: 'd', fmt: 'date', width: 18 }, { header: 'Mahsulot', key: 'p', width: 22 }, { header: 'Fermer', key: 'f', width: 24 },
            { header: 'Miqdor (kg)', key: 'q', fmt: 'kg' }, { header: "Narx (so'm/kg)", key: 'pr', fmt: 'money' }, { header: "Jami (so'm)", key: 't', fmt: 'money' }, { header: 'Holati', key: 'st', width: 16 }, { header: 'Yetkazilgan', key: 'dl', fmt: 'date' },
        ], orders.map((o) => ({ d: o.createdAt, p: o.item.name, f: o.item.farmer.farmName, q: n(o.quantityKg), pr: n(o.pricePerKg), t: n(o.totalPrice), st: WH_UZ[o.status] ?? o.status, dl: o.deliveredAt })));
        return (0, xlsx_1.toBuffer)(wb);
    }
    async admin(from, to) {
        const r = dayRange(from, to);
        const createdAt = r.gte || r.lt ? { gte: r.gte, lt: r.lt } : undefined;
        const [payments, users, subs] = await Promise.all([
            this.prisma.payment.findMany({
                where: { createdAt }, orderBy: { createdAt: 'desc' }, take: xlsx_1.MAX_ROWS,
                include: {
                    events: { orderBy: { createdAt: 'asc' } },
                    booking: { select: { quantityKg: true, market: { select: { companyName: true } }, product: { select: { name: true, farmer: { select: { farmName: true } } } } } },
                    warehouseOrder: { select: { quantityKg: true, market: { select: { companyName: true } }, item: { select: { name: true, farmer: { select: { farmName: true } } } } } },
                },
            }),
            this.prisma.user.findMany({ where: { createdAt }, orderBy: { createdAt: 'desc' }, take: xlsx_1.MAX_ROWS, include: { farmer: { select: { region: true, farmName: true } }, market: { select: { region: true, companyName: true } }, driver: { select: { region: true, plateNumber: true } } } }),
            this.prisma.subscriptionPayment.findMany({ where: { createdAt }, orderBy: { createdAt: 'desc' }, take: xlsx_1.MAX_ROWS, include: { user: { select: { fullName: true, phone: true } } } }),
        ]);
        const stgAll = await (0, staged_totals_1.stagedTurnover)(this.prisma, { from: createdAt?.gte, to: createdAt?.lt, toExclusive: true });
        const total = (st) => payments.filter((p) => st.includes(p.status)).reduce((a, p) => a + n(p.amount), 0);
        const wb = (0, xlsx_1.newWorkbook)();
        (0, xlsx_1.summarySheet)(wb, 'AgrarGo: administrator hisoboti', [
            ['Davr', r.label],
            ['Tranzaksiyalar soni', payments.length],
            ["Escrow'dagi mablag' (faqat eski oqim), so'm", total([client_1.PaymentStatus.HELD])],
            ["Fermerga o'tkazilgan (faqat eski oqim), so'm", total([client_1.PaymentStatus.RELEASED])],
            ["Bosqichli bitimlar: tasdiqlangan bo'nak (mahsulot ulushi), so'm", n(stgAll.deposit)],
            ["Bosqichli bitimlar: tasdiqlangan qoldiq to'lov (mahsulot ulushi), so'm", n(stgAll.final)],
            ["Bosqichli bitimlar: aylanma — faqat mahsulot summasi (legacy escrow'dan alohida), so'm", n(stgAll.total)],
            ["Bosqichli bitimlar: yetkazish haqi (deliveryTotal), so'm", n(stgAll.deliveryTotal)],
            ["Bosqichli bitimlar: xizmat haqi (serviceFeeTotal), so'm", n(stgAll.serviceFeeTotal)],
            ["Qaytarilgan, so'm", total([client_1.PaymentStatus.REFUNDED])],
            ["Haydovchilarga yetkazib berish haqi (qaytarilmagan), so'm", payments.filter((p) => p.status !== client_1.PaymentStatus.REFUNDED && p.status !== client_1.PaymentStatus.CANCELLED).reduce((a, p) => a + n(p.deliveryFee), 0)],
            ["Platforma xizmat haqi (qaytarilmagan), so'm", payments.filter((p) => p.status !== client_1.PaymentStatus.REFUNDED && p.status !== client_1.PaymentStatus.CANCELLED).reduce((a, p) => a + n(p.serviceFee), 0)],
            ['Foydalanuvchilar soni', users.length],
            ['Obuna to\'lovlari soni', subs.length],
            ["Obuna to'lovlari summasi, so'm", subs.reduce((a, s) => a + n(s.amount), 0)],
        ]);
        (0, xlsx_1.addSheet)(wb, 'Tranzaksiyalar', [
            { header: 'Sana', key: 'd', fmt: 'date', width: 18 }, { header: 'ID', key: 'id', width: 14 }, { header: 'Manba', key: 'src', width: 10 }, { header: 'Market', key: 'm', width: 24 }, { header: 'Fermer', key: 'f', width: 24 },
            { header: 'Mahsulot', key: 'p', width: 20 }, { header: 'Miqdor (kg)', key: 'q', fmt: 'kg' }, { header: "Mahsulot — fermerga (so'm)", key: 's', fmt: 'money' }, { header: "Yetkazib berish — haydovchiga (so'm)", key: 'dl', fmt: 'money' }, { header: "Xizmat haqi — platforma (so'm)", key: 'sv', fmt: 'money' }, { header: "Jami (so'm)", key: 'tt', fmt: 'money' }, { header: "Omborxona haqi (so'm)", key: 'fee', fmt: 'money' },
            { header: 'Holati', key: 'st', width: 20 }, { header: 'Provayder', key: 'pv', width: 12 }, { header: "Escrow'ga o'tgan", key: 'h', fmt: 'date' }, { header: "Fermerga o'tkazilgan", key: 'rl', fmt: 'date' }, { header: 'Qaytarilgan', key: 'rf', fmt: 'date' },
        ], payments.map((p) => {
            const src = p.booking ?? p.warehouseOrder;
            const prod = p.booking?.product ?? p.warehouseOrder?.item;
            return { d: p.createdAt, id: p.id.slice(0, 8).toUpperCase(), src: p.booking ? 'Bron' : 'Ombor', m: src?.market.companyName, f: prod?.farmer.farmName, p: prod?.name, q: n(src?.quantityKg), s: n(p.amount), dl: n(p.deliveryFee), sv: n(p.serviceFee), tt: n(p.amount) + n(p.deliveryFee) + n(p.serviceFee), fee: n(p.feeAmount), st: PAY_UZ[p.status] ?? p.status, pv: p.provider, h: p.heldAt, rl: p.releasedAt, rf: p.refundedAt };
        }));
        (0, xlsx_1.addSheet)(wb, 'Tranzaksiya tarixi', [
            { header: 'To\'lov ID', key: 'id', width: 14 }, { header: 'Sana', key: 'd', fmt: 'date', width: 18 }, { header: 'Holat', key: 'st', width: 20 }, { header: 'Kim', key: 'a', width: 12 }, { header: 'Izoh', key: 'n', width: 40 },
        ], payments.flatMap((p) => p.events.map((e) => ({ id: p.id.slice(0, 8).toUpperCase(), d: e.createdAt, st: PAY_UZ[e.status] ?? e.status, a: e.actor, n: e.note }))));
        (0, xlsx_1.addSheet)(wb, 'Foydalanuvchilar', [
            { header: "Ro'yxatdan o'tgan", key: 'd', fmt: 'date', width: 18 }, { header: 'Ism', key: 'name', width: 24 }, { header: 'Telefon', key: 'ph', width: 16 }, { header: 'Rol', key: 'role', width: 12 },
            { header: 'Tashkilot', key: 'org', width: 24 }, { header: 'Hudud', key: 'reg', width: 18 }, { header: 'Faol', key: 'act', width: 8 },
            { header: 'Obuna holati', key: 'sub', width: 14 }, { header: 'Sinov tugashi', key: 'te', fmt: 'date' }, { header: 'Obuna tugashi', key: 'se', fmt: 'date' },
        ], users.map((u) => ({
            d: u.createdAt, name: u.fullName, ph: u.phone, role: ROLE_UZ[u.role] ?? u.role, org: u.farmer?.farmName ?? u.market?.companyName ?? u.driver?.plateNumber ?? '',
            reg: u.farmer?.region ?? u.market?.region ?? u.driver?.region ?? '', act: u.isActive ? 'Ha' : "Yo'q", sub: SUB_UZ[(0, subscription_logic_1.computeSubscription)(u).state], te: u.trialEndsAt, se: u.subscriptionEndsAt,
        })));
        (0, xlsx_1.addSheet)(wb, "Obuna to'lovlari", [
            { header: 'Sana', key: 'd', fmt: 'date', width: 18 }, { header: 'Foydalanuvchi', key: 'u', width: 24 }, { header: 'Telefon', key: 'ph', width: 16 }, { header: 'Rol', key: 'role', width: 12 },
            { header: 'Oylar', key: 'mo', fmt: 'int', width: 8 }, { header: "Summa (so'm)", key: 's', fmt: 'money' }, { header: 'Davr boshi', key: 'ps', fmt: 'date' }, { header: 'Davr oxiri', key: 'pe', fmt: 'date' }, { header: 'Provayder', key: 'pv', width: 12 },
        ], subs.map((s) => ({ d: s.createdAt, u: s.user.fullName, ph: s.user.phone, role: ROLE_UZ[s.role] ?? s.role, mo: s.months, s: n(s.amount), ps: s.periodStart, pe: s.periodEnd, pv: s.provider })));
        return (0, xlsx_1.toBuffer)(wb);
    }
};
exports.ReportsService = ReportsService;
exports.ReportsService = ReportsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ReportsService);
//# sourceMappingURL=reports.service.js.map