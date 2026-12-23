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
exports.BatchService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const view = (b) => ({
    id: b.id, route: b.route, productCategory: b.productCategory, collectionDate: b.collectionDate,
    targetTons: b.targetTons.toNumber(), collectedTons: b.collectedTons.toNumber(), remainingTons: Math.max(0, b.targetTons.sub(b.collectedTons).toNumber()),
    percent: b.targetTons.gt(0) ? Math.min(100, Math.round(b.collectedTons.div(b.targetTons).mul(100).toNumber())) : 0,
    status: b.status, farmers: b._count?.participations ?? 0,
});
let BatchService = class BatchService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async listActive() {
        const rows = await this.prisma.shipmentBatch.findMany({
            where: { status: { in: [client_1.BatchStatus.OPEN, client_1.BatchStatus.FULL, client_1.BatchStatus.IN_TRANSIT] }, collectionDate: { gte: new Date(Date.now() - 24 * 3_600_000) } },
            orderBy: { collectionDate: 'asc' }, take: 20, include: { _count: { select: { participations: true } } },
        });
        return rows.map(view);
    }
    async join(farmerId, batchId, tons, productId) {
        if (!(tons > 0) || tons > 1000)
            throw new common_1.BadRequestException("Hajm 0 dan katta (tonna) bo'lishi kerak");
        if (productId) {
            const own = await this.prisma.product.findFirst({ where: { id: productId, farmerId }, select: { id: true } });
            if (!own)
                throw new common_1.NotFoundException("E'lon topilmadi");
        }
        const t = new client_1.Prisma.Decimal(tons);
        const out = await this.prisma.$transaction(async (tx) => {
            await tx.$queryRaw `SELECT id FROM "ShipmentBatch" WHERE id = ${batchId} FOR UPDATE`;
            const b = await tx.shipmentBatch.findUnique({ where: { id: batchId } });
            if (!b)
                throw new common_1.NotFoundException('Partiya topilmadi');
            if (b.status !== client_1.BatchStatus.OPEN)
                throw new common_1.ConflictException(b.status === client_1.BatchStatus.FULL ? "Partiya to'lgan" : "Partiya yig'ishga yopilgan");
            const mine = await tx.batchParticipation.findUnique({ where: { batchId_farmerId: { batchId, farmerId } } });
            const delta = t.sub(mine?.tons ?? new client_1.Prisma.Decimal(0));
            const left = b.targetTons.sub(b.collectedTons);
            if (delta.gt(left))
                throw new common_1.ConflictException(`Partiyada faqat ${left.toNumber()} t joy qoldi`);
            await tx.batchParticipation.upsert({
                where: { batchId_farmerId: { batchId, farmerId } },
                create: { batchId, farmerId, tons: t, productId: productId ?? null },
                update: { tons: t, ...(productId && { productId }) },
            });
            const collected = b.collectedTons.add(delta);
            return tx.shipmentBatch.update({
                where: { id: batchId }, data: { collectedTons: collected, status: collected.gte(b.targetTons) ? client_1.BatchStatus.FULL : client_1.BatchStatus.OPEN },
                include: { _count: { select: { participations: true } } },
            });
        });
        return view(out);
    }
    async create(dto) {
        const b = await this.prisma.shipmentBatch.create({ data: { route: dto.route.trim(), productCategory: dto.productCategory.trim(), collectionDate: dto.collectionDate, targetTons: new client_1.Prisma.Decimal(dto.targetTons) } });
        return view(b);
    }
    async setStatus(id, status) {
        const b = await this.prisma.shipmentBatch.update({ where: { id }, data: { status }, include: { _count: { select: { participations: true } } } }).catch(() => null);
        if (!b)
            throw new common_1.NotFoundException('Partiya topilmadi');
        return view(b);
    }
};
exports.BatchService = BatchService;
exports.BatchService = BatchService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], BatchService);
//# sourceMappingURL=batch.service.js.map