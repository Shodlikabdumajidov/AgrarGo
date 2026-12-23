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
exports.MarketplaceService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const metrology_1 = require("../product/metrology");
const VIEW_WINDOW_MS = 24 * 60 * 60 * 1000;
const PUBLIC_PRODUCT_SELECT = {
    id: true,
    viewsCount: true,
    name: true,
    category: true,
    quantityKg: true,
    pricePerKg: true,
    harvestDate: true,
    isPreHarvest: true,
    expectedHarvestDate: true,
    advancePercent: true,
    lockedPricePerKg: true,
    description: true,
    photos: true,
    deliveryPayer: true,
    saleUnit: true, unitWeightKg: true, unitPrice: true,
    packagingKind: true, priceBagPerKg: true, priceCratePerKg: true, priceStdCratePerKg: true,
    createdAt: true,
    createdByAgentId: true,
    qualityGrade: true, caliberMm: true, defectPercent: true, recommendedTempC: true, packagingType: true, crateCount: true, grossWeightKg: true, netWeightKg: true,
    isMetrologicallyVerified: true, tolerancePercent: true, scaleCertNumber: true, passportCode: true,
    managedFarmer: { select: { fullName: true, village: true } },
    createdByAgent: { select: { fullName: true } },
    farmer: {
        select: {
            farmName: true,
            region: true,
            district: true,
            isVerified: true,
            user: { select: { fullName: true, penaltyPoints: true, isVerified: true } },
        },
    },
};
function toPublicProduct({ farmer, createdByAgentId, createdByAgent, managedFarmer, ...product }) {
    return {
        ...product,
        agent: createdByAgentId && createdByAgent ? { fullName: createdByAgent.fullName, managedFarmer: managedFarmer ?? null } : null,
        farmer: {
            fullName: farmer.user.fullName,
            penaltyPoints: farmer.user.penaltyPoints,
            farmName: farmer.farmName,
            region: farmer.region,
            district: farmer.district,
            isVerified: farmer.user.isVerified || farmer.isVerified,
        },
    };
}
let MarketplaceService = class MarketplaceService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(query) {
        const { q, category, region, sort, page, limit, minPrice, maxPrice, minQty, maxQty } = query;
        if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)
            throw new common_1.BadRequestException("Minimal narx maksimal narxdan katta bo'lmasligi kerak");
        if (minQty !== undefined && maxQty !== undefined && minQty > maxQty)
            throw new common_1.BadRequestException("Minimal miqdor maksimal miqdordan katta bo'lmasligi kerak");
        const where = {
            status: client_1.ProductStatus.ACTIVE,
            quantityKg: { gt: 0, ...(minQty !== undefined && { gte: minQty }), ...(maxQty !== undefined && { lte: maxQty }) },
            ...((minPrice !== undefined || maxPrice !== undefined) && { pricePerKg: { ...(minPrice !== undefined && { gte: minPrice }), ...(maxPrice !== undefined && { lte: maxPrice }) } }),
            ...(category && { category: { equals: category, mode: 'insensitive' } }),
            ...(region && { farmer: { region: { equals: region, mode: 'insensitive' } } }),
            ...(q && {
                OR: [
                    { name: { contains: q, mode: 'insensitive' } },
                    { category: { contains: q, mode: 'insensitive' } },
                    { farmer: { farmName: { contains: q, mode: 'insensitive' } } },
                    { farmer: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
                ],
            }),
        };
        const orderBy = sort === 'price_asc' ? [{ pricePerKg: 'asc' }, { id: 'asc' }]
            : sort === 'price_desc' ? [{ pricePerKg: 'desc' }, { id: 'asc' }]
                : [{ createdAt: 'desc' }, { id: 'asc' }];
        const [total, rows, bounds] = await this.prisma.$transaction([
            this.prisma.product.count({ where }),
            this.prisma.product.findMany({
                where,
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
                select: PUBLIC_PRODUCT_SELECT,
            }),
            this.prisma.product.aggregate({
                where: { status: client_1.ProductStatus.ACTIVE, quantityKg: { gt: 0 } },
                _min: { pricePerKg: true, quantityKg: true },
                _max: { pricePerKg: true, quantityKg: true },
            }),
        ]);
        const items = rows.map(toPublicProduct);
        return {
            items,
            meta: {
                page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)),
                ranges: {
                    price: { min: bounds._min.pricePerKg, max: bounds._max.pricePerKg },
                    quantity: { min: bounds._min.quantityKg, max: bounds._max.quantityKg },
                },
            },
        };
    }
    async lot(id) {
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(id))
            throw new common_1.NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
        const row = await this.prisma.product.findFirst({ where: { id, status: client_1.ProductStatus.ACTIVE, quantityKg: { gt: 0 } }, select: PUBLIC_PRODUCT_SELECT });
        if (!row)
            throw new common_1.NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
        return toPublicProduct(row);
    }
    async recordView(id, viewer) {
        if (!/^[A-Za-z0-9_-]{8,64}$/.test(id))
            throw new common_1.NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
        const p = await this.prisma.product.findFirst({ where: { id, status: client_1.ProductStatus.ACTIVE }, select: { id: true, viewsCount: true, farmer: { select: { userId: true } } } });
        if (!p)
            throw new common_1.NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
        if (viewer.userId && viewer.userId === p.farmer.userId)
            return { counted: false, viewsCount: p.viewsCount };
        const key = viewer.userId ? `u:${viewer.userId}` : `g:${(0, crypto_1.createHash)('sha256').update(`${viewer.ip ?? ''}|${viewer.ua ?? ''}`).digest('hex').slice(0, 32)}`;
        const cutoff = new Date(Date.now() - VIEW_WINDOW_MS);
        let counted = false;
        try {
            await this.prisma.productView.create({ data: { productId: id, viewerKey: key } });
            counted = true;
        }
        catch (e) {
            if (e?.code !== 'P2002')
                throw e;
            const r = await this.prisma.productView.updateMany({ where: { productId: id, viewerKey: key, lastViewedAt: { lt: cutoff } }, data: { lastViewedAt: new Date() } });
            counted = r.count === 1;
        }
        if (!counted)
            return { counted: false, viewsCount: p.viewsCount };
        const upd = await this.prisma.product.update({ where: { id }, data: { viewsCount: { increment: 1 } }, select: { viewsCount: true } });
        return { counted: true, viewsCount: upd.viewsCount };
    }
    async passport(code) {
        const c = String(code ?? '').toUpperCase();
        if (!metrology_1.PASSPORT_RE.test(c))
            throw new common_1.NotFoundException('Pasport topilmadi');
        let p = await this.prisma.product.findUnique({ where: { passportCode: c } });
        let order = null;
        if (!p) {
            const b = await this.prisma.booking.findUnique({ where: { passportCode: c }, include: { product: true } });
            if (b) {
                p = b.product;
                order = { passportCode: c };
            }
        }
        if (!p || p.status === 'FROZEN')
            throw new common_1.NotFoundException('Pasport topilmadi');
        return { ...(0, metrology_1.passportView)({ ...p, passportCode: c, ownerId: p.createdByAgentId ?? p.farmerId, viaAgent: !!p.createdByAgentId }), kind: order ? 'ORDER' : 'LISTING' };
    }
};
exports.MarketplaceService = MarketplaceService;
exports.MarketplaceService = MarketplaceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MarketplaceService);
//# sourceMappingURL=marketplace.service.js.map