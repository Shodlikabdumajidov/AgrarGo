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
exports.AgentService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const escrow_math_1 = require("../payment/escrow-math");
const num = (v) => (v === null || v === undefined ? null : v.toString());
let AgentService = class AgentService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async requireAgent(viewer) {
        const u = await this.prisma.user.findUnique({ where: { id: viewer.id }, select: { id: true, role: true, isVerifiedAgent: true, isActive: true, farmer: { select: { id: true } } } });
        if (!u || !u.isActive || u.role !== client_1.Role.FARMER || !u.isVerifiedAgent)
            throw new common_1.ForbiddenException("Faqat tasdiqlangan hududiy agent bu amalni bajara oladi");
        return u;
    }
    async me(viewer) {
        const u = await this.prisma.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { isVerifiedAgent: true, agentRegion: true, agentCommissionRate: true, agentBalance: true, agentVerifiedAt: true } });
        const app = await this.prisma.agentApplication.findFirst({ where: { userId: viewer.id }, orderBy: { createdAt: 'desc' } });
        return {
            isVerifiedAgent: u.isVerifiedAgent, region: u.agentRegion, commissionRate: u.isVerifiedAgent ? num(u.agentCommissionRate) : null, balance: num(u.agentBalance), verifiedAt: u.agentVerifiedAt,
            application: app ? { id: app.id, status: app.status, region: app.region, rejectReason: app.rejectReason, createdAt: app.createdAt } : null,
        };
    }
    async apply(viewer, dto) {
        if (!dto.documentInfo && !dto.experience)
            throw new common_1.BadRequestException("Pasport/guvohnoma ma'lumoti yoki tajriba izohini kiriting");
        const u = await this.prisma.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { isVerifiedAgent: true, role: true, farmer: { select: { id: true } } } });
        if (u.role !== client_1.Role.FARMER || !u.farmer)
            throw new common_1.ForbiddenException("Hududiy agent bo'lish uchun fermer profili kerak");
        if (u.isVerifiedAgent)
            throw new common_1.ConflictException('Siz allaqachon tasdiqlangan hududiy agentsiz');
        const pending = await this.prisma.agentApplication.findFirst({ where: { userId: viewer.id, status: client_1.AgentApplicationStatus.PENDING } });
        if (pending)
            throw new common_1.ConflictException("Arizangiz ko'rib chiqilmoqda. Administrator javobini kuting");
        const a = await this.prisma.agentApplication.create({ data: { userId: viewer.id, region: dto.region, documentInfo: dto.documentInfo || null, experience: dto.experience || null } });
        return { id: a.id, status: a.status, region: a.region, createdAt: a.createdAt };
    }
    async listFarmers(viewer) {
        await this.requireAgent(viewer);
        const rows = await this.prisma.managedFarmer.findMany({ where: { agentId: viewer.id }, orderBy: { createdAt: 'desc' }, include: { _count: { select: { products: true } } } });
        const sums = await this.prisma.agentEarning.groupBy({ by: ['managedFarmerId'], where: { agentId: viewer.id }, _count: { _all: true }, _sum: { farmerNet: true, commission: true } });
        const by = new Map(sums.map((s) => [s.managedFarmerId, s]));
        return rows.map((f) => ({ ...this.farmerView(f), listings: f._count.products, deals: by.get(f.id)?._count._all ?? 0, farmerNetTotal: num(by.get(f.id)?._sum.farmerNet) ?? '0', commissionTotal: num(by.get(f.id)?._sum.commission) ?? '0' }));
    }
    async createFarmer(viewer, dto) {
        await this.requireAgent(viewer);
        const dup = await this.prisma.managedFarmer.findUnique({ where: { agentId_phone: { agentId: viewer.id, phone: dto.phone } } });
        if (dup)
            throw new common_1.ConflictException("Bu telefon raqamli dehqon allaqachon ro'yxatingizda bor");
        const f = await this.prisma.managedFarmer.create({ data: { agentId: viewer.id, fullName: dto.fullName, phone: dto.phone, village: dto.village, payoutCardOrPhone: dto.payoutCardOrPhone, language: dto.language ?? 'uz' } });
        return this.farmerView(f);
    }
    async farmerDetail(viewer, id) {
        await this.requireAgent(viewer);
        const f = await this.prisma.managedFarmer.findFirst({ where: { id, agentId: viewer.id } });
        if (!f)
            throw new common_1.NotFoundException('Dehqon topilmadi');
        const earnings = await this.prisma.agentEarning.findMany({ where: { agentId: viewer.id, managedFarmerId: id }, orderBy: { createdAt: 'desc' }, take: 50 });
        return { ...this.farmerView(f), history: earnings.map((e) => this.earningView(e)) };
    }
    farmerView(f) {
        return { id: f.id, fullName: f.fullName, phone: f.phone, village: f.village, payoutCardOrPhone: f.payoutCardOrPhone, language: f.language, createdAt: f.createdAt };
    }
    earningView(e) {
        return { id: e.id, productName: e.productName, gross: e.gross.toString(), rate: e.rate.toString(), commission: e.commission.toString(), farmerNet: e.farmerNet.toString(), partial: e.partial, smsSent: !!e.smsSentAt, createdAt: e.createdAt };
    }
    async dashboard(viewer) {
        const u = await this.requireAgent(viewer);
        const [user, farmers, active, deals, sums, recent] = await Promise.all([
            this.prisma.user.findUniqueOrThrow({ where: { id: viewer.id }, select: { agentCommissionRate: true, agentBalance: true, agentRegion: true } }),
            this.prisma.managedFarmer.count({ where: { agentId: u.id } }),
            this.prisma.product.count({ where: { createdByAgentId: u.id, status: 'ACTIVE', quantityKg: { gt: 0 } } }),
            this.prisma.agentEarning.count({ where: { agentId: u.id } }),
            this.prisma.agentEarning.aggregate({ where: { agentId: u.id }, _sum: { commission: true, farmerNet: true } }),
            this.prisma.agentEarning.findMany({ where: { agentId: u.id }, orderBy: { createdAt: 'desc' }, take: 10, include: { managedFarmer: { select: { fullName: true, village: true } } } }),
        ]);
        return {
            region: user.agentRegion, commissionRate: user.agentCommissionRate.toString(), balance: user.agentBalance.toString(),
            farmers, activeListings: active, completedDeals: deals, totalCommission: (sums._sum.commission ?? new client_1.Prisma.Decimal(0)).toString(), totalFarmerNet: (sums._sum.farmerNet ?? new client_1.Prisma.Decimal(0)).toString(),
            recent: recent.map((e) => ({ ...this.earningView(e), farmer: e.managedFarmer ? { fullName: e.managedFarmer.fullName, village: e.managedFarmer.village } : null })),
        };
    }
    quote(grossAmount, rate) {
        const cut = (0, escrow_math_1.agentSplit)(grossAmount, rate ?? escrow_math_1.AGENT_RATE_DEFAULT);
        return { agentPayout: cut.agentPayout.toString(), farmerNetPayout: cut.farmerNetPayout.toString() };
    }
    async applications(status) {
        const rows = await this.prisma.agentApplication.findMany({
            where: { ...(status && { status }) }, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 200,
            include: { user: { select: { id: true, fullName: true, phone: true, isVerifiedAgent: true, agentCommissionRate: true, agentRegion: true, farmer: { select: { region: true, district: true } } } } },
        });
        return rows.map((a) => ({
            id: a.id, userId: a.userId, status: a.status, region: a.region, documentInfo: a.documentInfo, experience: a.experience, rejectReason: a.rejectReason, createdAt: a.createdAt, reviewedAt: a.reviewedAt,
            user: { fullName: a.user.fullName, phone: a.user.phone, isVerifiedAgent: a.user.isVerifiedAgent, commissionRate: a.user.isVerifiedAgent ? a.user.agentCommissionRate.toString() : null, location: a.user.farmer ? `${a.user.farmer.region}, ${a.user.farmer.district}` : null },
        }));
    }
    async verify(adminId, userId, commissionRate, region) {
        const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
        if (!u || u.role !== client_1.Role.FARMER)
            throw new common_1.NotFoundException('Fermer topilmadi');
        const app = await this.prisma.agentApplication.findFirst({ where: { userId, status: client_1.AgentApplicationStatus.PENDING }, orderBy: { createdAt: 'desc' } });
        const already = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { isVerifiedAgent: true } });
        if (!app && !already.isVerifiedAgent)
            throw new common_1.ConflictException("Bu foydalanuvchining ko'rib chiqilmagan arizasi yo'q");
        await this.prisma.$transaction(async (tx) => {
            await tx.user.update({ where: { id: userId }, data: { isVerifiedAgent: true, agentCommissionRate: commissionRate, agentVerifiedAt: new Date(), agentRegion: region?.trim() || app?.region || undefined } });
            if (app)
                await tx.agentApplication.update({ where: { id: app.id }, data: { status: client_1.AgentApplicationStatus.APPROVED, reviewedBy: adminId, reviewedAt: new Date(), rejectReason: null } });
        });
        return this.me({ id: userId, role: client_1.Role.FARMER });
    }
    async reject(adminId, userId, reason) {
        const app = await this.prisma.agentApplication.findFirst({ where: { userId, status: client_1.AgentApplicationStatus.PENDING }, orderBy: { createdAt: 'desc' } });
        if (!app)
            throw new common_1.NotFoundException('Ko\'rib chiqiladigan ariza topilmadi');
        await this.prisma.agentApplication.update({ where: { id: app.id }, data: { status: client_1.AgentApplicationStatus.REJECTED, reviewedBy: adminId, reviewedAt: new Date(), rejectReason: reason?.trim() || null } });
        return this.me({ id: userId, role: client_1.Role.FARMER });
    }
    async setCommission(userId, commissionRate) {
        const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { isVerifiedAgent: true } });
        if (!u || !u.isVerifiedAgent)
            throw new common_1.NotFoundException('Tasdiqlangan agent topilmadi');
        await this.prisma.user.update({ where: { id: userId }, data: { agentCommissionRate: commissionRate } });
        return this.me({ id: userId, role: client_1.Role.FARMER });
    }
    async revoke(userId) {
        const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { isVerifiedAgent: true } });
        if (!u || !u.isVerifiedAgent)
            throw new common_1.NotFoundException('Tasdiqlangan agent topilmadi');
        await this.prisma.user.update({ where: { id: userId }, data: { isVerifiedAgent: false } });
        return this.me({ id: userId, role: client_1.Role.FARMER });
    }
};
exports.AgentService = AgentService;
exports.AgentService = AgentService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AgentService);
//# sourceMappingURL=agent.service.js.map