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
exports.PRODUCT_PHOTO_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'products');
exports.MAX_PRODUCT_PHOTO_BYTES = 4 * 1024 * 1024;
exports.MAX_PRODUCT_PHOTOS = 5;
const PHOTO_URL_PREFIX = '/uploads/products/';
let ProductService = class ProductService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(farmerId, dto, userId) {
        const { managedFarmerId, ...rest } = dto;
        if (!managedFarmerId)
            return this.prisma.product.create({ data: { ...this.toData(rest), farmerId } });
        const agent = userId ? await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, isVerifiedAgent: true, isActive: true, agentCommissionRate: true } }) : null;
        if (!agent || !agent.isActive || !agent.isVerifiedAgent)
            throw new common_1.ForbiddenException("Dehqon nomidan e'lon joylash faqat tasdiqlangan hududiy agentlarga ruxsat etiladi");
        const mf = await this.prisma.managedFarmer.findFirst({ where: { id: managedFarmerId, agentId: agent.id }, select: { id: true } });
        if (!mf)
            throw new common_1.NotFoundException('Dehqon topilmadi');
        return this.prisma.product.create({
            data: { ...this.toData(rest), farmerId, createdByAgentId: agent.id, managedFarmerId: mf.id, agentCommissionRate: agent.agentCommissionRate },
            include: { managedFarmer: { select: { id: true, fullName: true, village: true } } },
        });
    }
    findAllByFarmer(farmerId, query) {
        return this.prisma.product.findMany({
            where: { farmerId, ...(query.status && { status: query.status }) },
            orderBy: { createdAt: 'desc' },
            include: { managedFarmer: { select: { id: true, fullName: true, village: true } } },
        });
    }
    async findOneByFarmer(farmerId, id) {
        const product = await this.prisma.product.findFirst({ where: { id, farmerId } });
        if (!product)
            throw new common_1.NotFoundException("E'lon topilmadi");
        return product;
    }
    async update(farmerId, id, dto) {
        await this.findOneByFarmer(farmerId, id);
        return this.prisma.product.update({ where: { id }, data: this.toData(dto) });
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
        const { harvestDate, ...rest } = dto;
        if (harvestDate === null)
            return { ...rest, harvestDate: null };
        return harvestDate ? { ...rest, harvestDate: new Date(harvestDate) } : rest;
    }
};
exports.ProductService = ProductService;
exports.ProductService = ProductService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ProductService);
//# sourceMappingURL=product.service.js.map