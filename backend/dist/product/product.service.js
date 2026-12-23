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
exports.ProductService = exports.MAX_PRODUCT_PHOTOS = exports.MAX_PRODUCT_PHOTO_BYTES = exports.PRODUCT_PHOTO_DIR = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const profile_service_1 = require("../profile/profile.service");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const notification_service_1 = require("../telegram/notification.service");
const pre_harvest_1 = require("../pre-harvest/pre-harvest");
const metrology_1 = require("./metrology");
exports.PRODUCT_PHOTO_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'products');
exports.MAX_PRODUCT_PHOTO_BYTES = 4 * 1024 * 1024;
exports.MAX_PRODUCT_PHOTOS = 5;
const PHOTO_URL_PREFIX = '/uploads/products/';
let ProductService = class ProductService {
    constructor(prisma, notify) {
        this.prisma = prisma;
        this.notify = notify;
    }
    async create(farmerId, dto, userId) {
        const p = await this.createRow(farmerId, dto, userId);
        this.notify.productPosted(p.id);
        return p;
    }
    async createRow(farmerId, dto, userId, createdBy) {
        const { managedFarmerId, ...rest } = dto;
        const by = { createdByType: createdBy?.type ?? client_1.CreatedByType.FARMER, createdByUserId: createdBy?.userId ?? userId ?? null };
        if (!managedFarmerId)
            return this.prisma.product.create({ data: { ...this.toData(rest), farmerId, ...by, ...(await this.passportFor(rest)) } });
        const agent = userId ? await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, isVerifiedAgent: true, isActive: true, agentCommissionRate: true } }) : null;
        if (!agent || !agent.isActive || !agent.isVerifiedAgent)
            throw new common_1.ForbiddenException("Dehqon nomidan e'lon joylash faqat tasdiqlangan hududiy agentlarga ruxsat etiladi");
        const mf = await this.prisma.managedFarmer.findFirst({ where: { id: managedFarmerId, agentId: agent.id }, select: { id: true } });
        if (!mf)
            throw new common_1.NotFoundException('Dehqon topilmadi');
        return this.prisma.product.create({
            data: { ...this.toData(rest), farmerId, ...by, createdByAgentId: agent.id, managedFarmerId: mf.id, agentCommissionRate: agent.agentCommissionRate, ...(await this.passportFor(rest)) },
            include: { managedFarmer: { select: { id: true, fullName: true, village: true } } },
        });
    }
    async passportFor(d) {
        return d.packagingKind === client_1.PackagingKind.STANDARD_CRATE || d.priceStdCratePerKg ? { passportCode: await this.newPassportCode() } : {};
    }
    async createByOperator(operatorUserId, farmerPhone, dto) {
        const farmer = await this.prisma.farmer.findFirst({ where: { user: { phone: farmerPhone, isActive: true } }, select: { id: true } });
        if (!farmer)
            throw new common_1.NotFoundException('Bu telefon raqamli fermer topilmadi');
        const p = await this.createRow(farmer.id, { ...dto, managedFarmerId: undefined }, undefined, { type: client_1.CreatedByType.OPERATOR, userId: operatorUserId });
        this.notify.productPosted(p.id);
        return p;
    }
    async findAllByFarmer(farmerId, query) {
        const rows = await this.prisma.product.findMany({
            where: { farmerId, ...(query.status && { status: query.status }) },
            orderBy: { createdAt: 'desc' },
            include: { managedFarmer: { select: { id: true, fullName: true, village: true } } },
        });
        const agg = rows.length ? await this.prisma.priceOffer.groupBy({
            by: ['productId'], where: { productId: { in: rows.map((r) => r.id) }, status: { in: [client_1.OfferStatus.PENDING, client_1.OfferStatus.COUNTERED] } }, _count: true, _max: { pricePerKg: true },
        }) : [];
        const m = new Map(agg.map((a) => [a.productId, a]));
        return rows.map((r) => ({ ...r, offerCount: m.get(r.id)?._count ?? 0, topOfferPricePerKg: m.get(r.id)?._max.pricePerKg ?? null }));
    }
    async findOneByFarmer(farmerId, id) {
        const product = await this.prisma.product.findFirst({ where: { id, farmerId } });
        if (!product)
            throw new common_1.NotFoundException("E'lon topilmadi");
        return product;
    }
    async update(farmerId, id, dto) {
        const cur = await this.findOneByFarmer(farmerId, id);
        const pk = dto.packagingType !== undefined || dto.crateCount !== undefined || dto.grossWeightKg !== undefined;
        const merged = pk ? { ...dto, packagingType: dto.packagingType ?? cur.packagingType ?? undefined, crateCount: dto.crateCount ?? cur.crateCount ?? undefined, grossWeightKg: dto.grossWeightKg ?? (cur.grossWeightKg ? Number(cur.grossWeightKg) : undefined) } : dto;
        const withPrice = merged.isPreHarvest && merged.pricePerKg === undefined ? { ...merged, pricePerKg: Number(cur.pricePerKg) } : merged;
        const unitClear = dto.saleUnit === undefined && (dto.quantityKg !== undefined || dto.pricePerKg !== undefined) || dto.saleUnit === null;
        const clearUnit = unitClear && cur.saleUnit !== null ? { saleUnit: null, unitWeightKg: null, unitPrice: null } : {};
        return this.prisma.product.update({ where: { id }, data: { ...this.toData(withPrice), ...clearUnit, ...(cur.passportCode ? {} : await this.passportFor({ packagingKind: dto.packagingKind ?? cur.packagingKind, priceStdCratePerKg: dto.priceStdCratePerKg ?? (cur.priceStdCratePerKg ? Number(cur.priceStdCratePerKg) : null) })) } });
    }
    async remove(farmerId, id) {
        await this.findOneByFarmer(farmerId, id);
        const photos = (await this.findOneByFarmer(farmerId, id)).photos;
        const blocking = await this.prisma.booking.count({
            where: {
                productId: id,
                OR: [{ status: { in: [client_1.BookingStatus.PENDING, client_1.BookingStatus.APPROVED] } }, { payment: { isNot: null } }],
            },
        });
        if (blocking > 0) {
            throw new common_1.ConflictException("Bu e'londa faol bronlar yoki to'lov tarixi bor. Uni o'chirmasdan arxivlang");
        }
        await this.prisma.$transaction([
            this.prisma.booking.deleteMany({ where: { productId: id } }),
            this.prisma.product.delete({ where: { id } }),
        ]);
        await Promise.all(photos.map((u) => this.removeFile(u)));
        return { deleted: true };
    }
    async addPhoto(farmerId, id, file) {
        const cur = await this.findOneByFarmer(farmerId, id);
        if (!file)
            throw new common_1.BadRequestException('Rasm faylini yuboring (file maydoni)');
        if (cur.photos.length >= exports.MAX_PRODUCT_PHOTOS)
            throw new common_1.BadRequestException(`Ko'pi bilan ${exports.MAX_PRODUCT_PHOTOS} ta rasm yuklash mumkin`);
        const ext = (0, profile_service_1.detectImageExt)(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
        await fs_1.promises.mkdir(exports.PRODUCT_PHOTO_DIR, { recursive: true });
        const name = `${(0, crypto_1.randomBytes)(12).toString('hex')}.${ext}`;
        await fs_1.promises.writeFile((0, path_1.join)(exports.PRODUCT_PHOTO_DIR, name), file.buffer);
        return this.prisma.product.update({ where: { id }, data: { photos: { push: `${PHOTO_URL_PREFIX}${name}` } } });
    }
    async removePhoto(farmerId, id, index) {
        const cur = await this.findOneByFarmer(farmerId, id);
        const url = cur.photos[index];
        if (!url)
            throw new common_1.NotFoundException('Rasm topilmadi');
        const row = await this.prisma.product.update({ where: { id }, data: { photos: cur.photos.filter((_, i) => i !== index) } });
        await this.removeFile(url);
        return row;
    }
    async removeFile(url) {
        if (!url.startsWith(PHOTO_URL_PREFIX))
            return;
        await fs_1.promises.unlink((0, path_1.join)(exports.PRODUCT_PHOTO_DIR, url.slice(PHOTO_URL_PREFIX.length).replace(/[\\/]/g, ''))).catch(() => undefined);
    }
    toData(dto) {
        const { harvestDate, isPreHarvest, expectedHarvestDate, advancePercent, weightUnit, caliberUnit, scaleCertNumber, qualityGrade, caliberMm, defectPercent, recommendedTempC, packagingType, crateCount, grossWeightKg, ...rest } = dto;
        this.checkSaleUnit(rest);
        const metro = this.metro({ weightUnit, caliberUnit, scaleCertNumber, qualityGrade, caliberMm, defectPercent, recommendedTempC, packagingType, crateCount, grossWeightKg, quantityKg: rest.quantityKg });
        const base = { ...rest, ...metro, ...this.preHarvest({ isPreHarvest, expectedHarvestDate, advancePercent, pricePerKg: rest.pricePerKg }) };
        if (harvestDate === null)
            return { ...base, harvestDate: null };
        return harvestDate ? { ...base, harvestDate: new Date(harvestDate) } : base;
    }
    checkSaleUnit(d) {
        if (!d.saleUnit)
            return;
        if (!d.unitWeightKg || !d.unitPrice)
            throw new common_1.BadRequestException("Yashik/qop uchun 1 birlik og'irligi va narxini kiriting");
        if (d.pricePerKg !== undefined && Math.abs(d.unitPrice / d.unitWeightKg - d.pricePerKg) > Math.max(0.05, d.pricePerKg * 0.002)) {
            throw new common_1.BadRequestException("Birlik narxi va 1 kg narxi mos kelmayapti");
        }
    }
    preHarvest(i) {
        if (i.isPreHarvest === undefined)
            return {};
        try {
            return (0, pre_harvest_1.preHarvestData)(i);
        }
        catch (e) {
            if (e instanceof pre_harvest_1.PreHarvestError)
                throw new common_1.BadRequestException(e.message);
            throw e;
        }
    }
    metro(m) {
        try {
            return (0, metrology_1.metrologyData)(m);
        }
        catch (e) {
            if (e instanceof metrology_1.MetrologyError)
                throw new common_1.BadRequestException(e.message);
            throw e;
        }
    }
    async newPassportCode() {
        for (let i = 0; i < 12; i++) {
            const code = (0, metrology_1.genPassportCode)();
            const [p, b] = await Promise.all([this.prisma.product.findUnique({ where: { passportCode: code }, select: { id: true } }), this.prisma.booking.findUnique({ where: { passportCode: code }, select: { id: true } })]);
            if (!p && !b)
                return code;
        }
        throw new common_1.ConflictException('Pasport kodi yaratilmadi, qayta urinib ko\'ring');
    }
    async passport(farmerId, id) {
        let p = await this.findOneByFarmer(farmerId, id);
        if (!p.passportCode) {
            const std = await this.passportFor({ packagingKind: p.packagingKind, priceStdCratePerKg: p.priceStdCratePerKg ? Number(p.priceStdCratePerKg) : null });
            if (!std.passportCode)
                throw new common_1.ConflictException("QR-pasport faqat standart yashikdagi e'lonlar uchun beriladi");
            p = await this.prisma.product.update({ where: { id }, data: std });
        }
        return (0, metrology_1.passportView)({ ...p, ownerId: p.createdByAgentId ?? p.farmerId, viaAgent: !!p.createdByAgentId });
    }
};
exports.ProductService = ProductService;
exports.ProductService = ProductService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, notification_service_1.NotificationService])
], ProductService);
//# sourceMappingURL=product.service.js.map