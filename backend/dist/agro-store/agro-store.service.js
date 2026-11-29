"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgroStoreService = exports.MAX_AGRO_FILE_BYTES = exports.AGRO_PHOTO_DIR = exports.AGRO_PRIVATE_DIR = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const bcrypt = __importStar(require("bcrypt"));
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const role_labels_1 = require("../common/role-labels");
const prisma_service_1 = require("../prisma/prisma.service");
const profile_service_1 = require("../profile/profile.service");
const agro_store_data_1 = require("./agro-store.data");
const BCRYPT_ROUNDS = 10;
exports.AGRO_PRIVATE_DIR = (0, path_1.join)(process.cwd(), 'private', 'agro');
exports.AGRO_PHOTO_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'agro-store');
exports.MAX_AGRO_FILE_BYTES = 5 * 1024 * 1024;
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };
function detectDocExt(buf) {
    if (buf.length > 4 && buf.subarray(0, 5).toString('latin1') === '%PDF-')
        return 'pdf';
    return (0, profile_service_1.detectImageExt)(buf);
}
const SUPPLIER_INCLUDE = { user: { select: { id: true, phone: true, fullName: true, isActive: true, createdAt: true } }, _count: { select: { products: true } } };
let AgroStoreService = class AgroStoreService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async catalog(mode) {
        const real = await this.prisma.agroProduct.findMany({
            where: { mode: mode === 'crop' ? client_1.AgroMode.CROP : client_1.AgroMode.LIVESTOCK, isActive: true, supplier: { verification: client_1.AgroVerification.VERIFIED, user: { isActive: true } } },
            orderBy: { createdAt: 'desc' }, take: 60, include: { supplier: { select: { orgName: true, type: true } } },
        });
        const mapped = real.map((p) => ({
            id: p.id, mode, source: 'SUPPLIER', category: p.category, price: Number(p.price), unit: p.unit, stockQty: Number(p.stockQty), imageUrl: p.imageUrl,
            cityDeliveryFee: null, partialFreight: true, supplier: { orgName: p.supplier.orgName, type: p.supplier.type },
            name: { uz: p.name, ru: p.name, en: p.name }, description: { uz: p.description, ru: p.description, en: p.description }, usage: { uz: p.usage, ru: p.usage, en: p.usage },
        }));
        return {
            status: 'COMING_SOON', orderingEnabled: false, mode, modes: ['crop', 'livestock'],
            products: [...mapped, ...agro_store_data_1.AGRO_PRODUCTS.filter((x) => x.mode === mode).map((x) => ({ ...x, source: 'MOCK' }))],
            posts: agro_store_data_1.AGRO_POSTS.filter((x) => x.mode === mode),
        };
    }
    async createSupplier(dto) {
        const existing = await this.prisma.user.findUnique({ where: { phone: dto.phone }, select: { role: true } });
        if (existing)
            throw new common_1.ConflictException((0, role_labels_1.roleTakenMessage)(existing.role));
        try {
            const u = await this.prisma.user.create({
                data: {
                    phone: dto.phone, fullName: dto.contactName, role: client_1.Role.AGRO_SUPPLIER, passwordHash: await bcrypt.hash(dto.password, BCRYPT_ROUNDS),
                    agroSupplier: { create: { type: dto.type, orgName: dto.orgName, contactName: dto.contactName } },
                },
                select: { agroSupplier: { include: SUPPLIER_INCLUDE } },
            });
            return this.present(u.agroSupplier);
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
                throw new common_1.ConflictException("Bu telefon raqam allaqachon ro'yxatdan o'tgan");
            throw e;
        }
    }
    async listSuppliers(q) {
        const rows = await this.prisma.agroSupplier.findMany({
            where: { ...(q.status && { verification: q.status }), ...(q.type && { type: q.type }) },
            orderBy: { createdAt: 'desc' }, take: 200, include: SUPPLIER_INCLUDE,
        });
        return rows.map((r) => this.present(r));
    }
    async supplierById(id) {
        const s = await this.prisma.agroSupplier.findUnique({ where: { id }, include: SUPPLIER_INCLUDE });
        if (!s)
            throw new common_1.NotFoundException('Sotuvchi topilmadi');
        return s;
    }
    requirements(s) {
        if (s.type === client_1.AgroSupplierType.PHARMACY) {
            const missing = [...(s.licenseDoc ? [] : ['license']), ...(s.stirDoc ? [] : ['stir'])];
            return { required: ['license', 'stir'], missing };
        }
        return { required: ['stir|passportInfo'], missing: s.stir || s.passportInfo ? [] : ['stir|passportInfo'] };
    }
    async verify(id) {
        const s = await this.supplierById(id);
        const req = this.requirements(s);
        if (req.missing.length)
            throw new common_1.BadRequestException(s.type === client_1.AgroSupplierType.PHARMACY
                ? "Dorixona verifikatsiyasi uchun litsenziya va STIR guvohnomasi rasmlari yuklangan bo'lishi kerak"
                : "O'g'it sotuvchi verifikatsiyasi uchun STIR yoki pasport ma'lumoti kiritilgan bo'lishi kerak");
        const row = await this.prisma.agroSupplier.update({ where: { id }, data: { verification: client_1.AgroVerification.VERIFIED, verifiedAt: new Date(), rejectReason: null }, include: SUPPLIER_INCLUDE });
        return this.present(row);
    }
    async reject(id, reason) {
        await this.supplierById(id);
        const row = await this.prisma.agroSupplier.update({ where: { id }, data: { verification: client_1.AgroVerification.REJECTED, verifiedAt: null, rejectReason: reason }, include: SUPPLIER_INCLUDE });
        return this.present(row);
    }
    async mineRow(userId) {
        const s = await this.prisma.agroSupplier.findUnique({ where: { userId }, include: SUPPLIER_INCLUDE });
        if (!s)
            throw new common_1.ForbiddenException('Sotuvchi profili topilmadi');
        return s;
    }
    async me(userId) { return this.present(await this.mineRow(userId)); }
    async updateMe(userId, dto) {
        const s = await this.mineRow(userId);
        const row = await this.prisma.agroSupplier.update({
            where: { id: s.id },
            data: { ...dto, ...(s.verification === client_1.AgroVerification.REJECTED && { verification: client_1.AgroVerification.PENDING, rejectReason: null }) },
            include: SUPPLIER_INCLUDE,
        });
        return this.present(row);
    }
    parseDocType(raw) {
        if (raw !== 'license' && raw !== 'stir')
            throw new common_1.BadRequestException("Hujjat turi: license yoki stir");
        return raw;
    }
    async uploadDoc(userId, type, file) {
        const s = await this.mineRow(userId);
        if (!file)
            throw new common_1.BadRequestException('Fayl yuboring (file maydoni)');
        if (file.size > exports.MAX_AGRO_FILE_BYTES)
            throw new common_1.BadRequestException('Fayl hajmi 5 MB dan oshmasligi kerak');
        const ext = detectDocExt(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException('Faqat PDF, JPG, PNG yoki WEBP yuklash mumkin');
        await fs_1.promises.mkdir((0, path_1.join)(exports.AGRO_PRIVATE_DIR, s.id), { recursive: true });
        const rel = (0, path_1.join)(s.id, `${type}-${(0, crypto_1.randomBytes)(8).toString('hex')}.${ext}`);
        await fs_1.promises.writeFile((0, path_1.join)(exports.AGRO_PRIVATE_DIR, rel), file.buffer);
        const old = type === 'license' ? s.licenseDoc : s.stirDoc;
        const row = await this.prisma.agroSupplier.update({
            where: { id: s.id },
            data: { ...(type === 'license' ? { licenseDoc: rel } : { stirDoc: rel }), ...(s.verification === client_1.AgroVerification.REJECTED && { verification: client_1.AgroVerification.PENDING, rejectReason: null }) },
            include: SUPPLIER_INCLUDE,
        });
        if (old)
            await fs_1.promises.rm((0, path_1.join)(exports.AGRO_PRIVATE_DIR, old), { force: true });
        return this.present(row);
    }
    async docFile(supplierId, userId, type) {
        const s = supplierId ? await this.supplierById(supplierId) : await this.mineRow(userId);
        const rel = type === 'license' ? s.licenseDoc : s.stirDoc;
        if (!rel)
            throw new common_1.NotFoundException('Hujjat topilmadi');
        const full = (0, path_1.join)(exports.AGRO_PRIVATE_DIR, rel);
        if (!full.startsWith(exports.AGRO_PRIVATE_DIR))
            throw new common_1.ForbiddenException();
        return { stream: (0, fs_1.createReadStream)(full), mime: MIME[full.split('.').pop()] ?? 'application/octet-stream' };
    }
    async ownedProduct(userId, id) {
        const s = await this.mineRow(userId);
        const p = await this.prisma.agroProduct.findUnique({ where: { id } });
        if (!p || p.supplierId !== s.id)
            throw new common_1.NotFoundException('Mahsulot topilmadi');
        return { s, p };
    }
    presentProduct(p, verified) {
        return { ...p, price: Number(p.price), stockQty: Number(p.stockQty), visible: verified && p.isActive };
    }
    async myProducts(userId) {
        const s = await this.mineRow(userId);
        const rows = await this.prisma.agroProduct.findMany({ where: { supplierId: s.id }, orderBy: { createdAt: 'desc' }, take: 200 });
        return rows.map((p) => this.presentProduct(p, s.verification === client_1.AgroVerification.VERIFIED));
    }
    async createProduct(userId, dto) {
        if (dto.acceptOffer !== true)
            throw new common_1.BadRequestException("Post joylash uchun ommaviy oferta va mahsulot sifatiga shaxsiy javobgarlik roziligini tasdiqlang");
        const s = await this.mineRow(userId);
        const p = await this.prisma.agroProduct.create({
            data: { supplierId: s.id, name: dto.name, category: dto.category, mode: dto.mode ?? client_1.AgroMode.CROP, description: dto.description ?? '', usage: dto.usage ?? '', price: dto.price, unit: dto.unit ?? 'kg', stockQty: dto.stockQty ?? 0, offerAcceptedAt: new Date() },
        });
        return this.presentProduct(p, s.verification === client_1.AgroVerification.VERIFIED);
    }
    async updateProduct(userId, id, dto) {
        const { s } = await this.ownedProduct(userId, id);
        const p = await this.prisma.agroProduct.update({ where: { id }, data: { ...dto } });
        return this.presentProduct(p, s.verification === client_1.AgroVerification.VERIFIED);
    }
    async removeProduct(userId, id) {
        const { p } = await this.ownedProduct(userId, id);
        await this.prisma.agroProduct.delete({ where: { id } });
        if (p.imageUrl)
            await fs_1.promises.rm((0, path_1.join)(exports.AGRO_PHOTO_DIR, p.imageUrl.split('/').pop()), { force: true });
        return { deleted: true };
    }
    async setPhoto(userId, id, file) {
        const { s, p } = await this.ownedProduct(userId, id);
        if (!file)
            throw new common_1.BadRequestException('Rasm faylini yuboring (file maydoni)');
        if (file.size > exports.MAX_AGRO_FILE_BYTES)
            throw new common_1.BadRequestException('Rasm hajmi 5 MB dan oshmasligi kerak');
        const ext = (0, profile_service_1.detectImageExt)(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
        await fs_1.promises.mkdir(exports.AGRO_PHOTO_DIR, { recursive: true });
        const name = `${(0, crypto_1.randomBytes)(12).toString('hex')}.${ext}`;
        await fs_1.promises.writeFile((0, path_1.join)(exports.AGRO_PHOTO_DIR, name), file.buffer);
        const row = await this.prisma.agroProduct.update({ where: { id }, data: { imageUrl: `/uploads/agro-store/${name}` } });
        if (p.imageUrl)
            await fs_1.promises.rm((0, path_1.join)(exports.AGRO_PHOTO_DIR, p.imageUrl.split('/').pop()), { force: true });
        return this.presentProduct(row, s.verification === client_1.AgroVerification.VERIFIED);
    }
    present(s) {
        const { licenseDoc, stirDoc, user, _count, ...rest } = s;
        return { ...rest, phone: user.phone, isActive: user.isActive, productCount: _count.products, hasLicense: !!licenseDoc, hasStirDoc: !!stirDoc, ...this.requirements(s) };
    }
};
exports.AgroStoreService = AgroStoreService;
exports.AgroStoreService = AgroStoreService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AgroStoreService);
//# sourceMappingURL=agro-store.service.js.map