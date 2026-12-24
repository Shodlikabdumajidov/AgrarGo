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
var TrustService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TrustService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const badges_1 = require("./badges");
const geo_1 = require("./geo");
const DAY = 86_400_000, HOUR = 3_600_000;
const TASHKENT_OFFSET_H = 5;
const CACHE_MS = 60_000;
let TrustService = TrustService_1 = class TrustService {
    constructor(prisma) {
        this.prisma = prisma;
        this.cache = new Map();
    }
    invalidate(...userIds) { userIds.forEach((id) => this.cache.delete(id)); }
    static allowedHours(km) { return km / 50 + 1; }
    async metrics(userId) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { farmer: true, driver: true, market: true, consumer: true } });
        if (!user)
            throw new common_1.NotFoundException('Foydalanuvchi topilmadi');
        const now = Date.now();
        const ratings = await this.prisma.shipmentRating.findMany({ where: { targetId: userId }, select: { stars: true, friendly: true, damaged: true } });
        const avg = ratings.length ? ratings.reduce((a, r) => a + r.stars, 0) / ratings.length : 0;
        const m = {
            role: user.role, ageDays: Math.floor((now - user.createdAt.getTime()) / DAY), verified: user.isVerified, deals: 0,
            rating: { avg: Math.round(avg * 100) / 100, count: ratings.length },
            driver: { delivered: 0, onTime: 0, damageReports: ratings.filter((r) => r.damaged).length, nightLong: 0, reefer: 0, ecoReturn: 0, fiveStars: ratings.filter((r) => r.stars === 5).length, friendly: ratings.filter((r) => r.friendly).length, km: 0, eldStreak: 0, urgent: 0, paidMonths: 0, subActive: false },
            farmer: { weightKg: 0, fastApprovals: 0, decided: 0, rejected: 0 },
            market: { paidPayments: 0, depositPaid: 0, refunded: 0, weightKg: 0 },
        };
        if (user.driver) {
            const d = user.driver;
            const rows = await this.prisma.shipment.findMany({
                where: { driverId: d.id, status: client_1.ShipmentStatus.DELIVERED },
                select: { assignedAt: true, deliveredAt: true, originRegion: true, destRegion: true, urgent: true, events: { select: { status: true, createdAt: true } } },
                orderBy: { deliveredAt: 'asc' },
            });
            m.driver.delivered = m.deals = rows.length;
            const reefer = /ref|sovutg/i.test(d.vehicleType);
            const damagedShipments = await this.prisma.shipmentRating.count({ where: { targetId: userId, damaged: true } });
            rows.forEach((s, i) => {
                const km = (0, geo_1.routeKm)(s.originRegion, s.destRegion);
                m.driver.km += km;
                const start = s.events.find((e) => e.status === client_1.ShipmentStatus.IN_TRANSIT)?.createdAt;
                const end = s.deliveredAt ?? s.events.find((e) => e.status === client_1.ShipmentStatus.DELIVERED)?.createdAt;
                if (start && end && (end.getTime() - start.getTime()) / HOUR <= TrustService_1.allowedHours(km))
                    m.driver.onTime++;
                if (start && km >= 200) {
                    const h = new Date(start.getTime() + TASHKENT_OFFSET_H * HOUR).getUTCHours();
                    if (h >= 22 || h < 6)
                        m.driver.nightLong++;
                }
                if (s.urgent)
                    m.driver.urgent++;
                const prev = i > 0 ? rows[i - 1] : null;
                if (prev && prev.deliveredAt && s.assignedAt && s.assignedAt.getTime() - prev.deliveredAt.getTime() <= 48 * HOUR && s.assignedAt >= prev.deliveredAt
                    && (0, geo_1.normRegion)(s.originRegion) === (0, geo_1.normRegion)(prev.destRegion) && (0, geo_1.normRegion)(prev.destRegion) !== (0, geo_1.normRegion)(d.region) && (0, geo_1.normRegion)(s.destRegion) === (0, geo_1.normRegion)(d.region))
                    m.driver.ecoReturn++;
            });
            if (reefer)
                m.driver.reefer = Math.max(0, rows.length - damagedShipments);
            const days = await this.prisma.$queryRaw(client_1.Prisma.sql `
        SELECT (date_trunc('day', "recordedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Tashkent'))::date AS d FROM "LocationLog" WHERE "driverId" = ${d.id}
        GROUP BY 1 HAVING count(*) >= 5 ORDER BY 1`);
            let run = 0, best = 0, last = 0;
            days.forEach((r) => { const t = Date.UTC(r.d.getUTCFullYear(), r.d.getUTCMonth(), r.d.getUTCDate()); run = last && t - last === DAY ? run + 1 : 1; last = t; best = Math.max(best, run); });
            m.driver.eldStreak = best;
            const subs = await this.prisma.subscriptionPayment.aggregate({ where: { userId }, _sum: { months: true } });
            m.driver.paidMonths = subs._sum.months ?? 0;
            m.driver.subActive = !!user.subscriptionEndsAt && user.subscriptionEndsAt.getTime() > now;
        }
        else if (user.farmer) {
            const f = user.farmer;
            const ship = await this.prisma.shipment.aggregate({ where: { farmerId: f.id, status: client_1.ShipmentStatus.DELIVERED }, _count: true, _sum: { weightKg: true } });
            const stagedDone = await this.prisma.booking.count({ where: { stagedPayment: true, dealStage: client_1.DealStage.COMPLETED, product: { farmerId: f.id }, NOT: { shipment: { status: client_1.ShipmentStatus.DELIVERED } } } });
            m.deals = ship._count + stagedDone;
            m.farmer.weightKg = Number(ship._sum.weightKg ?? 0);
            const bks = await this.prisma.booking.findMany({ where: { product: { farmerId: f.id }, status: { in: ['APPROVED', 'REJECTED'] } }, select: { status: true, createdAt: true, decidedAt: true }, take: 5000 });
            m.farmer.decided = bks.length;
            m.farmer.rejected = bks.filter((b) => b.status === 'REJECTED').length;
            m.farmer.fastApprovals = bks.filter((b) => b.status === 'APPROVED' && b.decidedAt && b.decidedAt.getTime() - b.createdAt.getTime() <= 2 * HOUR).length;
        }
        else if (user.market) {
            const mk = user.market;
            const ship = await this.prisma.shipment.aggregate({ where: { marketId: mk.id, status: client_1.ShipmentStatus.DELIVERED }, _count: true, _sum: { weightKg: true } });
            const stagedDone = await this.prisma.booking.count({ where: { stagedPayment: true, dealStage: client_1.DealStage.COMPLETED, marketId: mk.id, NOT: { shipment: { status: client_1.ShipmentStatus.DELIVERED } } } });
            m.deals = ship._count + stagedDone;
            m.market.weightKg = Number(ship._sum.weightKg ?? 0);
            const own = { OR: [{ booking: { marketId: mk.id } }, { warehouseOrder: { marketId: mk.id } }] };
            m.market.paidPayments = await this.prisma.payment.count({ where: { AND: [own, { status: { in: [client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED] } }] } });
            m.market.refunded = await this.prisma.payment.count({ where: { AND: [own, { status: client_1.PaymentStatus.REFUNDED }] } });
            m.market.depositPaid = await this.prisma.booking.count({ where: { stagedPayment: true, marketId: mk.id, dealStage: { not: client_1.DealStage.CANCELLED }, dealPayments: { some: { status: 'APPROVED', paymentStage: 'DEPOSIT' } } } });
            m.market.paidPayments += await this.prisma.booking.count({ where: { stagedPayment: true, marketId: mk.id, dealStage: client_1.DealStage.COMPLETED } });
            m.market.refunded += await this.prisma.booking.count({ where: { stagedPayment: true, marketId: mk.id, dealStage: client_1.DealStage.CANCELLED, manualRefundStatus: { not: 'NONE' } } });
        }
        return m;
    }
    async full(userId) {
        const hit = this.cache.get(userId);
        if (hit && Date.now() - hit.at < CACHE_MS)
            return hit.v;
        const m = await this.metrics(userId);
        const badges = (0, badges_1.evaluateBadges)(m);
        const unlocked = badges.filter((b) => b.unlocked);
        const v = {
            verified: m.verified, status: (0, badges_1.trustStatus)(m), rank: m.role === client_1.Role.DRIVER ? (0, badges_1.driverRank)(badges) : null,
            unlocked: unlocked.length, total: badges.length,
            topBadges: [...unlocked].sort((a, b) => b.weight - a.weight).slice(0, 3).map((b) => b.id),
            rating: m.rating, deals: m.deals, badges, ageDays: m.ageDays, depositPaidCount: m.market.depositPaid,
        };
        this.cache.set(userId, { at: Date.now(), v });
        return v;
    }
    async summary(userId) {
        const { badges, ageDays, ...s } = await this.full(userId);
        return s;
    }
    async summaries(userIds) {
        const out = new Map();
        await Promise.all([...new Set(userIds)].map(async (id) => { try {
            out.set(id, await this.summary(id));
        }
        catch { } }));
        return out;
    }
};
exports.TrustService = TrustService;
exports.TrustService = TrustService = TrustService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], TrustService);
//# sourceMappingURL=trust.service.js.map