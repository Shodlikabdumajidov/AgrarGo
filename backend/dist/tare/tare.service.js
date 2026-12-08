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
exports.TareService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const payment_provider_1 = require("../payment/provider/payment-provider");
const tare_1 = require("./tare");
const INCLUDE = {
    renter: { select: { id: true, fullName: true, role: true } },
    provider: { select: { id: true, fullName: true, role: true } },
};
let TareService = class TareService {
    constructor(prisma, provider) {
        this.prisma = prisma;
        this.provider = provider;
    }
    catalog() {
        return Object.entries(tare_1.TARE_CATALOG).map(([type, c]) => ({ type, ...c }));
    }
    quote(type, quantity, days) {
        try {
            const q = (0, tare_1.tareQuote)(type, quantity, days);
            return { dailyRent: q.dailyRent.toFixed(2), totalRentFee: q.totalRentFee.toFixed(2), depositAmount: q.depositAmount.toFixed(2), totalDue: q.totalRentFee.add(q.depositAmount).toFixed(2) };
        }
        catch (e) {
            if (e instanceof tare_1.TareError)
                throw new common_1.BadRequestException(e.message);
            throw e;
        }
    }
    providers() {
        return this.prisma.user.findMany({
            where: { isActive: true, OR: [{ role: client_1.Role.DISPATCHER }, { role: client_1.Role.AGRO_SUPPLIER }, { isVerifiedAgent: true }] },
            select: { id: true, fullName: true, role: true, isVerifiedAgent: true, agentRegion: true },
            orderBy: { fullName: 'asc' },
            take: 200,
        });
    }
    async create(user, dto) {
        if (user.role !== client_1.Role.FARMER)
            throw new common_1.ForbiddenException('Tarani faqat fermer yoki hududiy agent ijaraga oladi');
        const q = (() => { try {
            return (0, tare_1.tareQuote)(dto.tareType, dto.quantity, dto.rentalDays);
        }
        catch (e) {
            if (e instanceof tare_1.TareError)
                throw new common_1.BadRequestException(e.message);
            throw e;
        } })();
        const prov = await this.prisma.user.findFirst({ where: { id: dto.providerId, isActive: true, OR: [{ role: client_1.Role.DISPATCHER }, { role: client_1.Role.AGRO_SUPPLIER }, { isVerifiedAgent: true }] }, select: { id: true } });
        if (!prov)
            throw new common_1.BadRequestException('Tara beruvchi topilmadi');
        if (prov.id === user.id)
            throw new common_1.BadRequestException("O'zingizdan ijaraga ola olmaysiz");
        return this.prisma.tareRental.create({
            data: { renterId: user.id, providerId: prov.id, tareType: dto.tareType, quantity: dto.quantity, rentalDays: dto.rentalDays, totalRentFee: q.totalRentFee, depositAmount: q.depositAmount },
            include: INCLUDE,
        });
    }
    mine(user) {
        return this.prisma.tareRental.findMany({
            where: user.role === client_1.Role.ADMIN ? {} : { OR: [{ renterId: user.id }, { providerId: user.id }] },
            orderBy: { createdAt: 'desc' }, take: 200, include: INCLUDE,
        });
    }
    async mustProvide(user, id) {
        const r = await this.prisma.tareRental.findUnique({ where: { id } });
        if (!r)
            throw new common_1.NotFoundException('Ijara topilmadi');
        if (user.role !== client_1.Role.ADMIN && r.providerId !== user.id)
            throw new common_1.ForbiddenException('Bu ijara sizga tegishli emas');
        return r;
    }
    async approve(user, id) {
        const r = await this.mustProvide(user, id);
        const claimed = await this.prisma.tareRental.updateMany({ where: { id, status: client_1.TareStatus.REQUESTED }, data: { status: client_1.TareStatus.ACTIVE, approvedAt: new Date() } });
        if (claimed.count === 0)
            throw new common_1.ConflictException('Ijara holati o\'zgargan');
        try {
            const due = r.depositAmount.add(r.totalRentFee);
            const res = await this.provider.charge({ paymentId: `tare:${id}`, amount: due.toFixed(2), currency: 'UZS' });
            return this.prisma.tareRental.update({ where: { id }, data: { providerRef: res.ref }, include: INCLUDE });
        }
        catch (e) {
            await this.prisma.tareRental.update({ where: { id }, data: { status: client_1.TareStatus.REQUESTED, approvedAt: null } });
            throw new common_1.BadRequestException("Mablag' yechilmadi, qayta urinib ko'ring");
        }
    }
    async close(user, id, outcome) {
        const r = await this.mustProvide(user, id);
        return this.settle(r.id, outcome, null);
    }
    async exchange(user, id) {
        if (user.role !== client_1.Role.MARKET)
            throw new common_1.ForbiddenException('Tara almashinuvini faqat market tasdiqlaydi');
        const r = await this.prisma.tareRental.findUnique({ where: { id } });
        if (!r)
            throw new common_1.NotFoundException('Ijara topilmadi');
        return this.settle(id, 'RETURNED', user.id);
    }
    async settle(id, outcome, marketId) {
        const claimed = await this.prisma.tareRental.updateMany({ where: { id, status: client_1.TareStatus.ACTIVE }, data: { status: outcome, closedAt: new Date(), exchangeMarketId: marketId } });
        if (claimed.count === 0)
            throw new common_1.ConflictException('Ijara faol emas (tasdiqlanmagan yoki allaqachon yopilgan)');
        const r = await this.prisma.tareRental.findUniqueOrThrow({ where: { id } });
        const s = (0, tare_1.tareSettlement)(r.depositAmount, outcome);
        if (s.refund.gt(0))
            await this.provider.refund({ paymentId: `tare:${id}`, amount: s.refund.toFixed(2), currency: 'UZS' });
        if (s.forfeit.gt(0))
            await this.provider.payout({ paymentId: `tare:${id}`, amount: s.forfeit.toFixed(2), currency: 'UZS' });
        return this.prisma.tareRental.update({ where: { id }, data: { depositRefunded: s.refund, depositForfeited: s.forfeit }, include: INCLUDE });
    }
};
exports.TareService = TareService;
exports.TareService = TareService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(payment_provider_1.PAYMENT_PROVIDER)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], TareService);
//# sourceMappingURL=tare.service.js.map