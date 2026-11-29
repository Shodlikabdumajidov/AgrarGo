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
exports.RatingsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const trust_service_1 = require("./trust.service");
let RatingsService = class RatingsService {
    constructor(prisma, trust) {
        this.prisma = prisma;
        this.trust = trust;
    }
    async create(raterId, dto) {
        const s = await this.prisma.shipment.findUnique({
            where: { id: dto.shipmentId },
            select: { status: true, farmer: { select: { userId: true } }, market: { select: { userId: true } }, driver: { select: { userId: true } } },
        });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        const users = { FARMER: s.farmer.userId, MARKET: s.market.userId, DRIVER: s.driver?.userId ?? null };
        const myRole = Object.keys(users).find((r) => users[r] === raterId);
        if (!myRole)
            throw new common_1.ForbiddenException("Siz bu yukda ishtirok etmagansiz");
        if (s.status !== client_1.ShipmentStatus.DELIVERED)
            throw new common_1.BadRequestException("Faqat yetkazib berilgan yukni baholash mumkin");
        if (dto.targetRole === myRole)
            throw new common_1.BadRequestException("O'zingizni baholay olmaysiz");
        const targetId = users[dto.targetRole];
        if (!targetId)
            throw new common_1.BadRequestException("Baholanadigan tomon topilmadi");
        if (dto.targetRole !== 'DRIVER' && (dto.friendly || dto.damaged))
            throw new common_1.BadRequestException("Bu teglar faqat haydovchiga beriladi");
        try {
            const r = await this.prisma.shipmentRating.create({
                data: { shipmentId: dto.shipmentId, raterId, targetId, stars: dto.stars, friendly: !!dto.friendly, damaged: !!dto.damaged, comment: dto.comment || null },
                select: { id: true, shipmentId: true, stars: true, friendly: true, damaged: true, createdAt: true },
            });
            this.trust.invalidate(targetId);
            return { ...r, targetRole: dto.targetRole };
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
                throw new common_1.ConflictException("Siz bu yukni allaqachon baholagansiz");
            throw e;
        }
    }
    async mine(userId) {
        const rows = await this.prisma.shipmentRating.findMany({
            where: { raterId: userId }, orderBy: { createdAt: 'desc' }, take: 500,
            select: { shipmentId: true, stars: true, target: { select: { role: true } } },
        });
        return rows.map((r) => ({ shipmentId: r.shipmentId, targetRole: r.target.role, stars: r.stars }));
    }
};
exports.RatingsService = RatingsService;
exports.RatingsService = RatingsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, trust_service_1.TrustService])
], RatingsService);
//# sourceMappingURL=ratings.service.js.map