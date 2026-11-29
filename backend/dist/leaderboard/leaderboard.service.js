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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaderboardService = exports.nextRollover = exports.monthKey = exports.REWARD_PROVIDER = exports.TOP_N = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const subscription_logic_1 = require("../subscription/subscription.logic");
const notification_service_1 = require("../telegram/notification.service");
const geo_1 = require("../trust/geo");
const logger = new common_1.Logger('Leaderboard');
const TZ_OFFSET_MS = 5 * 3600_000;
exports.TOP_N = 3;
exports.REWARD_PROVIDER = 'leaderboard-reward';
const monthKey = (d) => new Date(d.getTime() + TZ_OFFSET_MS).toISOString().slice(0, 7);
exports.monthKey = monthKey;
const nextRollover = (d) => {
    const t = new Date(d.getTime() + TZ_OFFSET_MS);
    return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1) - TZ_OFFSET_MS);
};
exports.nextRollover = nextRollover;
const round = (n, p = 3) => Math.round(n * 10 ** p) / 10 ** p;
let LeaderboardService = class LeaderboardService {
    constructor(prisma, notify, env) {
        this.prisma = prisma;
        this.notify = notify;
        this.env = env;
        this.timer = null;
        this.activeKey = null;
    }
    async onModuleInit() {
        if (this.env.NODE_ENV === 'test')
            return;
        await this.ensureCurrentPeriod().catch((e) => logger.error(`Davrni tekshirib bo'lmadi: ${e.message}`));
        this.schedule();
    }
    onModuleDestroy() { if (this.timer)
        clearTimeout(this.timer); }
    schedule() {
        const wait = Math.min((0, exports.nextRollover)(new Date()).getTime() - Date.now() + 1000, 2 ** 31 - 1);
        this.timer = setTimeout(async () => {
            await this.ensureCurrentPeriod().catch((e) => logger.error(`Oy yakuni bajarilmadi: ${e.message}`));
            this.schedule();
        }, wait);
        this.timer.unref?.();
    }
    async ensureCurrentPeriod(now = new Date()) {
        const key = (0, exports.monthKey)(now);
        if (this.activeKey === key)
            return { closed: null };
        const state = await this.prisma.leaderboardState.upsert({ where: { id: 1 }, create: { id: 1, activeMonth: key }, update: {} });
        if (state.activeMonth === key) {
            this.activeKey = key;
            return { closed: null };
        }
        let winners = [];
        const closed = await this.prisma.$transaction(async (tx) => {
            const claim = await tx.leaderboardState.updateMany({ where: { id: 1, activeMonth: state.activeMonth }, data: { activeMonth: key } });
            if (claim.count === 0)
                return null;
            winners = await this.closeMonth(tx, state.activeMonth, now);
            return state.activeMonth;
        });
        this.activeKey = key;
        for (const w of winners)
            this.notify.leaderboardWinner(w.userId, w.category, w.rank, closed, w.proUntil);
        return { closed };
    }
    async closeMonth(tx, month, now) {
        const out = [];
        const tops = await Promise.all([this.topRows(tx, 'DRIVER'), this.topRows(tx, 'FARMER'), this.topRows(tx, 'MARKET')]);
        const cats = ['DRIVER', 'FARMER', 'MARKET'];
        for (let c = 0; c < cats.length; c++) {
            for (let i = 0; i < tops[c].length; i++) {
                const r = tops[c][i];
                const proUntil = await this.grantPro(tx, r.userId, now);
                await tx.leaderboardWinner.create({ data: { month, category: cats[c], rank: i + 1, userId: r.userId, name: r.org ?? r.name, value: r.value, orders: r.orders, proUntil } });
                out.push({ userId: r.userId, category: cats[c], rank: i + 1, proUntil });
            }
        }
        await tx.driver.updateMany({ where: { monthlyKm: { not: 0 } }, data: { monthlyKm: 0 } });
        await tx.farmer.updateMany({ where: { monthlySotuvTons: { not: 0 } }, data: { monthlySotuvTons: 0 } });
        await tx.market.updateMany({ where: { OR: [{ monthlyXaridTons: { not: 0 } }, { monthlyOrders: { not: 0 } }] }, data: { monthlyXaridTons: 0, monthlyOrders: 0 } });
        return out;
    }
    async grantPro(tx, userId, now) {
        const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { role: true, trialEndsAt: true, subscriptionEndsAt: true } });
        const info = (0, subscription_logic_1.computeSubscription)(u, now);
        const start = info.accessEndsAt && info.accessEndsAt > now ? info.accessEndsAt : now;
        const end = (0, subscription_logic_1.addDays)(start, subscription_logic_1.PERIOD_DAYS);
        await tx.user.update({ where: { id: userId }, data: { subscriptionEndsAt: end, proUntil: end } });
        await tx.subscriptionPayment.create({ data: { userId, role: u.role, months: 1, amount: 0, provider: exports.REWARD_PROVIDER, providerRef: `lb-${userId}-${now.getTime()}`, periodStart: start, periodEnd: end } });
        return end;
    }
    async recordDelivery(shipmentId) {
        await this.ensureCurrentPeriod();
        return this.prisma.$transaction(async (tx) => {
            const claimed = await tx.shipment.updateMany({ where: { id: shipmentId, status: 'DELIVERED', statsCounted: false }, data: { statsCounted: true } });
            if (claimed.count === 0)
                return null;
            const s = await tx.shipment.findUniqueOrThrow({
                where: { id: shipmentId },
                select: {
                    weightKg: true, driverId: true, farmerId: true, marketId: true, originRegion: true, destRegion: true,
                    booking: { select: { payment: { select: { distanceKm: true } } } }, warehouseOrder: { select: { payment: { select: { distanceKm: true } } } },
                },
            });
            const stored = s.booking?.payment?.distanceKm ?? s.warehouseOrder?.payment?.distanceKm ?? 0;
            const km = stored > 0 ? stored : (0, geo_1.routeKm)(s.originRegion, s.destRegion);
            const tons = round(Number(s.weightKg) / 1000);
            let driverMonthlyKm = 0;
            if (s.driverId)
                driverMonthlyKm = (await tx.driver.update({ where: { id: s.driverId }, data: { monthlyKm: { increment: km } }, select: { monthlyKm: true } })).monthlyKm;
            await tx.farmer.update({ where: { id: s.farmerId }, data: { monthlySotuvTons: { increment: tons } } });
            await tx.market.update({ where: { id: s.marketId }, data: { monthlyXaridTons: { increment: tons }, monthlyOrders: { increment: 1 } } });
            return { km, tons, driverMonthlyKm };
        });
    }
    async topRows(db, category, take = exports.TOP_N) {
        const active = { user: { isActive: true } };
        if (category === 'DRIVER') {
            const rows = await db.driver.findMany({ where: { monthlyKm: { gt: 0 }, ...active }, orderBy: [{ monthlyKm: 'desc' }, { createdAt: 'asc' }], take, include: { user: { select: { id: true, fullName: true, isVerified: true } } } });
            return rows.map((d) => ({ userId: d.user.id, name: d.user.fullName, org: null, value: round(d.monthlyKm, 1), orders: 0, verified: d.user.isVerified }));
        }
        if (category === 'FARMER') {
            const rows = await db.farmer.findMany({ where: { monthlySotuvTons: { gt: 0 }, ...active }, orderBy: [{ monthlySotuvTons: 'desc' }, { createdAt: 'asc' }], take, include: { user: { select: { id: true, fullName: true, isVerified: true } } } });
            return rows.map((f) => ({ userId: f.user.id, name: f.user.fullName, org: f.farmName, value: round(f.monthlySotuvTons), orders: 0, verified: f.user.isVerified }));
        }
        const rows = await db.market.findMany({ where: { monthlyXaridTons: { gt: 0 }, ...active }, orderBy: [{ monthlyXaridTons: 'desc' }, { monthlyOrders: 'desc' }, { createdAt: 'asc' }], take, include: { user: { select: { id: true, fullName: true, isVerified: true } } } });
        return rows.map((m) => ({ userId: m.user.id, name: m.user.fullName, org: m.companyName, value: round(m.monthlyXaridTons), orders: m.monthlyOrders, verified: m.user.isVerified }));
    }
    present(rows) {
        return rows.map((r, i) => ({ rank: i + 1, name: r.org ?? r.name, owner: r.org ? r.name : null, value: r.value, orders: r.orders, verified: r.verified }));
    }
    async top(now = new Date()) {
        await this.ensureCurrentPeriod(now);
        const [drivers, farmers, markets] = await Promise.all([this.topRows(this.prisma, 'DRIVER'), this.topRows(this.prisma, 'FARMER'), this.topRows(this.prisma, 'MARKET')]);
        const endsAt = (0, exports.nextRollover)(now);
        const last = await this.prisma.leaderboardWinner.findFirst({ orderBy: { month: 'desc' }, select: { month: true } });
        const winners = last ? await this.prisma.leaderboardWinner.findMany({ where: { month: last.month }, orderBy: [{ category: 'asc' }, { rank: 'asc' }] }) : [];
        return {
            month: (0, exports.monthKey)(now), endsAt, daysLeft: Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / 86_400_000)),
            reward: { proMonths: 1 },
            drivers: this.present(drivers), farmers: this.present(farmers), markets: this.present(markets),
            lastMonth: last ? { month: last.month, winners: winners.map((w) => ({ category: w.category, rank: w.rank, name: w.name, value: w.value })) } : null,
        };
    }
    async me(user, now = new Date()) {
        await this.ensureCurrentPeriod(now);
        const endsAt = (0, exports.nextRollover)(now);
        const base = { month: (0, exports.monthKey)(now), endsAt, daysLeft: Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / 86_400_000)) };
        if (user.role === 'DRIVER' && user.driver) {
            const d = await this.prisma.driver.findUniqueOrThrow({ where: { id: user.driver.id }, select: { monthlyKm: true } });
            const ahead = await this.prisma.driver.count({ where: { monthlyKm: { gt: d.monthlyKm }, user: { isActive: true } } });
            const total = await this.prisma.driver.count({ where: { monthlyKm: { gt: 0 } } });
            return { ...base, category: 'DRIVER', unit: 'km', value: round(d.monthlyKm, 1), orders: 0, rank: d.monthlyKm > 0 ? ahead + 1 : null, total };
        }
        if (user.role === 'FARMER' && user.farmer) {
            const f = await this.prisma.farmer.findUniqueOrThrow({ where: { id: user.farmer.id }, select: { monthlySotuvTons: true } });
            const ahead = await this.prisma.farmer.count({ where: { monthlySotuvTons: { gt: f.monthlySotuvTons }, user: { isActive: true } } });
            const total = await this.prisma.farmer.count({ where: { monthlySotuvTons: { gt: 0 } } });
            return { ...base, category: 'FARMER', unit: 't', value: round(f.monthlySotuvTons), orders: 0, rank: f.monthlySotuvTons > 0 ? ahead + 1 : null, total };
        }
        if (user.role === 'MARKET' && user.market) {
            const m = await this.prisma.market.findUniqueOrThrow({ where: { id: user.market.id }, select: { monthlyXaridTons: true, monthlyOrders: true } });
            const ahead = await this.prisma.market.count({ where: { monthlyXaridTons: { gt: m.monthlyXaridTons }, user: { isActive: true } } });
            const total = await this.prisma.market.count({ where: { monthlyXaridTons: { gt: 0 } } });
            return { ...base, category: 'MARKET', unit: 't', value: round(m.monthlyXaridTons), orders: m.monthlyOrders, rank: m.monthlyXaridTons > 0 ? ahead + 1 : null, total };
        }
        return { ...base, category: null, unit: null, value: 0, orders: 0, rank: null, total: 0 };
    }
};
exports.LeaderboardService = LeaderboardService;
exports.LeaderboardService = LeaderboardService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, notification_service_1.NotificationService, Object])
], LeaderboardService);
//# sourceMappingURL=leaderboard.service.js.map