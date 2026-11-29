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
exports.ComplaintService = exports.MAX_COMPLAINTS_PER_DAY = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const notification_service_1 = require("../telegram/notification.service");
const risk_1 = require("./risk");
exports.MAX_COMPLAINTS_PER_DAY = 5;
const PENALTY = { UPHELD: 1, PARTIAL: 0.5, REJECTED: 0 };
const BAN_REASON = 'PENALTY';
const userSel = { id: true, fullName: true, role: true, phone: true, penaltyPoints: true, bannedAt: true, farmer: { select: { farmName: true } }, market: { select: { companyName: true } } };
const orgOf = (u) => u.farmer?.farmName ?? u.market?.companyName ?? null;
const round = (n) => Math.round(n * 10) / 10;
let ComplaintService = class ComplaintService {
    constructor(prisma, notify) {
        this.prisma = prisma;
        this.notify = notify;
    }
    async partners(user) {
        const found = new Map();
        const add = (u, at) => {
            if (!u || u.id === user.id)
                return;
            const cur = found.get(u.id);
            if (cur) {
                cur.orders++;
                if (at > cur.last)
                    cur.last = at;
            }
            else
                found.set(u.id, { user: u, orders: 1, last: at });
        };
        const shipSel = { createdAt: true, farmer: { select: { user: { select: userSel } } }, market: { select: { user: { select: userSel } } }, driver: { select: { user: { select: userSel } } } };
        if (user.role === client_1.Role.FARMER && user.farmer) {
            for (const s of await this.prisma.shipment.findMany({ where: { farmerId: user.farmer.id }, select: shipSel, take: 500 })) {
                add(s.market.user, s.createdAt);
                add(s.driver?.user, s.createdAt);
            }
            for (const b of await this.prisma.booking.findMany({ where: { product: { farmerId: user.farmer.id } }, select: { createdAt: true, market: { select: { user: { select: userSel } } } }, take: 500 }))
                add(b.market.user, b.createdAt);
        }
        else if (user.role === client_1.Role.MARKET && user.market) {
            for (const s of await this.prisma.shipment.findMany({ where: { marketId: user.market.id }, select: shipSel, take: 500 })) {
                add(s.farmer.user, s.createdAt);
                add(s.driver?.user, s.createdAt);
            }
            for (const b of await this.prisma.booking.findMany({ where: { marketId: user.market.id }, select: { createdAt: true, product: { select: { farmer: { select: { user: { select: userSel } } } } } }, take: 500 }))
                add(b.product.farmer.user, b.createdAt);
        }
        else if (user.role === client_1.Role.DRIVER && user.driver) {
            for (const s of await this.prisma.shipment.findMany({ where: { driverId: user.driver.id }, select: shipSel, take: 500 })) {
                add(s.farmer.user, s.createdAt);
                add(s.market.user, s.createdAt);
            }
        }
        else
            throw new common_1.ForbiddenException('Shikoyat faqat fermer, haydovchi va market uchun');
        return [...found.values()].sort((a, b) => b.last.getTime() - a.last.getTime())
            .map((f) => ({ userId: f.user.id, fullName: f.user.fullName, role: f.user.role, org: orgOf(f.user), orders: f.orders, penaltyPoints: f.user.penaltyPoints }));
    }
    mine(c) {
        return {
            id: c.id, status: c.status, reason: c.reason, createdAt: c.createdAt, decidedAt: c.decidedAt, decisionNote: c.decisionNote, penalty: c.penalty,
            accused: { id: c.accused.id, fullName: c.accused.fullName, role: c.accused.role, org: orgOf(c.accused) },
            canWithdraw: c.status !== client_1.ComplaintStatus.REJECTED && c.status !== client_1.ComplaintStatus.WITHDRAWN,
        };
    }
    async create(user, accusedId, reason) {
        if (accusedId === user.id)
            throw new common_1.BadRequestException("O'zingizga shikoyat qila olmaysiz");
        const partners = await this.partners(user);
        if (!partners.some((p) => p.userId === accusedId))
            throw new common_1.BadRequestException("Shikoyat faqat zakazlar tarixingizdagi hamkorlarga yuboriladi");
        const open = await this.prisma.complaint.count({ where: { reporterId: user.id, accusedId, status: client_1.ComplaintStatus.PENDING } });
        if (open > 0)
            throw new common_1.ConflictException("Bu hamkor bo'yicha ko'rib chiqilayotgan shikoyatingiz bor");
        const today = await this.prisma.complaint.count({ where: { reporterId: user.id, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
        if (today >= exports.MAX_COMPLAINTS_PER_DAY)
            throw new common_1.ConflictException("Bir kunda juda ko'p shikoyat yubordingiz. Keyinroq urinib ko'ring");
        const c = await this.prisma.complaint.create({ data: { reporterId: user.id, accusedId, reason: reason.trim() }, include: { accused: { select: userSel } } });
        this.notify.complaintFiled(c.id);
        return { ...this.mine(c), message: "Shikoyatingiz qabul qilindi va 3 ish kuni ichida ko'rib chiqiladi" };
    }
    async listMine(user) {
        const rows = await this.prisma.complaint.findMany({ where: { reporterId: user.id }, orderBy: { createdAt: 'desc' }, take: 100, include: { accused: { select: userSel } } });
        return rows.map((c) => this.mine(c));
    }
    async withdraw(user, id) {
        await this.prisma.$transaction(async (tx) => {
            const c = await tx.complaint.findFirst({ where: { id, reporterId: user.id } });
            if (!c)
                throw new common_1.NotFoundException('Shikoyat topilmadi');
            if (c.status === client_1.ComplaintStatus.WITHDRAWN || c.status === client_1.ComplaintStatus.REJECTED)
                throw new common_1.ConflictException("Bu shikoyat allaqachon yopilgan");
            const claimed = await tx.complaint.updateMany({ where: { id, status: c.status }, data: { status: client_1.ComplaintStatus.WITHDRAWN, decidedAt: c.decidedAt ?? new Date() } });
            if (claimed.count === 0)
                throw new common_1.ConflictException("Shikoyat holati o'zgargan. Sahifani yangilang");
            if (c.penalty > 0)
                await this.adjust(tx, c.accusedId, -c.penalty);
        });
        return this.listMine(user).then((l) => l.find((x) => x.id === id));
    }
    async listAll(status) {
        const rows = await this.prisma.complaint.findMany({
            where: status ? { status } : {}, orderBy: [{ createdAt: 'desc' }], take: 200,
            include: { reporter: { select: userSel }, accused: { select: userSel } },
        });
        const pending = await this.prisma.complaint.count({ where: { status: client_1.ComplaintStatus.PENDING } });
        const view = (u) => ({ id: u.id, fullName: u.fullName, role: u.role, phone: u.phone, org: orgOf(u), penaltyPoints: u.penaltyPoints, banned: !!u.bannedAt });
        return {
            pending,
            items: rows.map((c) => ({
                id: c.id, status: c.status, reason: c.reason, createdAt: c.createdAt, decidedAt: c.decidedAt, decisionNote: c.decisionNote, penalty: c.penalty,
                reporter: view(c.reporter), accused: view(c.accused),
            })),
        };
    }
    async decide(staff, id, decision, note) {
        let newlyBanned = null;
        const banned = await this.prisma.$transaction(async (tx) => {
            const c = await tx.complaint.findUnique({ where: { id } });
            if (!c)
                throw new common_1.NotFoundException('Shikoyat topilmadi');
            const penalty = PENALTY[decision];
            const status = decision === 'UPHELD' ? client_1.ComplaintStatus.UPHELD : decision === 'PARTIAL' ? client_1.ComplaintStatus.PARTIAL : client_1.ComplaintStatus.REJECTED;
            const claimed = await tx.complaint.updateMany({
                where: { id, status: client_1.ComplaintStatus.PENDING },
                data: { status, penalty, decisionNote: note?.trim() || null, decidedById: staff.id, decidedAt: new Date() },
            });
            if (claimed.count === 0)
                throw new common_1.ConflictException("Bu shikoyat allaqachon ko'rib chiqilgan yoki qaytarib olingan");
            const wasBanned = (await tx.user.findUniqueOrThrow({ where: { id: c.accusedId }, select: { bannedAt: true } })).bannedAt !== null;
            if (penalty > 0)
                await this.adjust(tx, c.accusedId, penalty);
            const isBanned = (await tx.user.findUniqueOrThrow({ where: { id: c.accusedId }, select: { bannedAt: true } })).bannedAt !== null;
            if (isBanned && !wasBanned)
                newlyBanned = c.accusedId;
            return isBanned;
        });
        if (newlyBanned)
            this.notify.userBanned(newlyBanned);
        const all = await this.listAll();
        return { ...all.items.find((x) => x.id === id), accusedBanned: banned };
    }
    async adjust(tx, userId, delta) {
        const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { penaltyPoints: true, bannedAt: true, banReason: true, role: true, farmer: { select: { id: true } }, driver: { select: { id: true } } } });
        const points = Math.max(0, round(u.penaltyPoints + delta));
        await tx.user.update({ where: { id: userId }, data: { penaltyPoints: points } });
        if (points >= risk_1.BAN_POINTS && !u.bannedAt)
            await this.ban(tx, userId, u);
        else if (points < risk_1.BAN_POINTS && u.bannedAt && u.banReason === BAN_REASON)
            await this.unban(tx, userId, u);
    }
    async ban(tx, userId, u) {
        await tx.user.update({ where: { id: userId }, data: { isActive: false, bannedAt: new Date(), banReason: BAN_REASON, tokenVersion: { increment: 1 } } });
        if (u.farmer) {
            await tx.product.updateMany({ where: { farmerId: u.farmer.id, status: client_1.ProductStatus.ACTIVE }, data: { status: client_1.ProductStatus.FROZEN } });
            await tx.priceOffer.updateMany({ where: { product: { farmerId: u.farmer.id }, status: { in: ['PENDING', 'COUNTERED'] } }, data: { status: 'CANCELLED', decidedAt: new Date() } });
        }
        if (u.driver)
            await tx.driverPost.updateMany({ where: { driverId: u.driver.id, isActive: true }, data: { isActive: false } });
        await tx.priceOffer.updateMany({ where: { market: { userId }, status: { in: ['PENDING', 'COUNTERED'] } }, data: { status: 'CANCELLED', decidedAt: new Date() } });
    }
    async unban(tx, userId, u) {
        await tx.user.update({ where: { id: userId }, data: { isActive: true, bannedAt: null, banReason: null } });
        if (u.farmer)
            await tx.product.updateMany({ where: { farmerId: u.farmer.id, status: client_1.ProductStatus.FROZEN }, data: { status: client_1.ProductStatus.ACTIVE } });
    }
};
exports.ComplaintService = ComplaintService;
exports.ComplaintService = ComplaintService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, notification_service_1.NotificationService])
], ComplaintService);
//# sourceMappingURL=complaint.service.js.map