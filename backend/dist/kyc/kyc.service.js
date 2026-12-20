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
exports.KycService = exports.PARTY_DOCS = exports.DRIVER_DOCS = exports.MAX_KYC_BYTES = exports.KYC_DIR = void 0;
exports.requiredDocs = requiredDocs;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const profile_service_1 = require("../profile/profile.service");
const trust_service_1 = require("../trust/trust.service");
exports.KYC_DIR = (0, path_1.join)(process.cwd(), 'private', 'kyc');
exports.MAX_KYC_BYTES = 5 * 1024 * 1024;
exports.DRIVER_DOCS = [client_1.KycDocType.ID_CARD, client_1.KycDocType.DRIVER_LICENSE, client_1.KycDocType.TECH_PASSPORT, client_1.KycDocType.FACE];
exports.PARTY_DOCS = [client_1.KycDocType.ID_CARD, client_1.KycDocType.FACE];
function requiredDocs(role) {
    return role === client_1.Role.DRIVER ? exports.DRIVER_DOCS : role === client_1.Role.FARMER || role === client_1.Role.MARKET ? exports.PARTY_DOCS : [];
}
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
let KycService = class KycService {
    constructor(prisma, trust, env) {
        this.prisma = prisma;
        this.trust = trust;
        this.env = env;
    }
    parseType(raw) {
        if (!exports.DRIVER_DOCS.includes(raw))
            throw new common_1.BadRequestException("Hujjat turi noto'g'ri");
        return raw;
    }
    async status(userId) {
        const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, isVerified: true, verifiedAt: true, kycStatus: true, kycRejectReason: true, kycDocuments: { select: { type: true, updatedAt: true } } } });
        if (!u)
            throw new common_1.NotFoundException('Foydalanuvchi topilmadi');
        const docs = Object.fromEntries(exports.DRIVER_DOCS.map((t) => [t, u.kycDocuments.find((d) => d.type === t)?.updatedAt ?? null]));
        return {
            status: u.kycStatus, isVerified: u.isVerified, verifiedAt: u.verifiedAt, rejectReason: u.kycRejectReason,
            required: requiredDocs(u.role), docs, simulated: this.env.KYC_ALLOW_SIMULATION,
        };
    }
    async upload(user, type, file) {
        const need = requiredDocs(user.role);
        if (!need.length)
            throw new common_1.ForbiddenException("Hujjat yuklash faqat haydovchi, fermer va market uchun");
        if (!need.includes(type))
            throw new common_1.BadRequestException("Bu hujjat turi sizning rolingiz uchun talab qilinmaydi");
        if (!file)
            throw new common_1.BadRequestException('Rasm faylini yuboring');
        if (file.size > exports.MAX_KYC_BYTES)
            throw new common_1.BadRequestException("Rasm hajmi 5 MB dan oshmasligi kerak");
        const ext = (0, profile_service_1.detectImageExt)(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException("Rasm JPG, PNG yoki WEBP bo'lishi kerak");
        const dir = (0, path_1.join)(exports.KYC_DIR, user.id);
        await fs_1.promises.mkdir(dir, { recursive: true });
        const rel = (0, path_1.join)(user.id, `${type}-${(0, crypto_1.randomBytes)(8).toString('hex')}.${ext}`);
        await fs_1.promises.writeFile((0, path_1.join)(exports.KYC_DIR, rel), file.buffer);
        const old = await this.prisma.kycDocument.findUnique({ where: { userId_type: { userId: user.id, type } } });
        await this.prisma.kycDocument.upsert({ where: { userId_type: { userId: user.id, type } }, create: { userId: user.id, type, path: rel }, update: { path: rel } });
        if (old)
            await fs_1.promises.rm((0, path_1.join)(exports.KYC_DIR, old.path), { force: true });
        const have = await this.prisma.kycDocument.findMany({ where: { userId: user.id }, select: { type: true } });
        if (need.every((t) => have.some((h) => h.type === t))) {
            const current = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { kycStatus: true } });
            if (user.role !== client_1.Role.DRIVER && current.kycStatus === client_1.KycStatus.VERIFIED)
                return this.status(user.id);
            const auto = user.role === client_1.Role.DRIVER && this.env.KYC_ALLOW_SIMULATION;
            await this.prisma.user.update({
                where: { id: user.id },
                data: auto ? { kycStatus: client_1.KycStatus.VERIFIED, isVerified: true, verifiedAt: new Date(), kycRejectReason: null } : { kycStatus: client_1.KycStatus.PENDING, isVerified: false, kycRejectReason: null },
            });
            this.trust.invalidate(user.id);
        }
        return this.status(user.id);
    }
    async file(viewer, ownerId, type) {
        if (viewer.role !== client_1.Role.ADMIN && viewer.id !== ownerId)
            throw new common_1.ForbiddenException("Bu hujjatga kirish huquqingiz yo'q");
        const d = await this.prisma.kycDocument.findUnique({ where: { userId_type: { userId: ownerId, type } } });
        if (!d)
            throw new common_1.NotFoundException('Hujjat topilmadi');
        const full = (0, path_1.join)(exports.KYC_DIR, d.path);
        if (!full.startsWith(exports.KYC_DIR))
            throw new common_1.ForbiddenException();
        const ext = full.split('.').pop();
        return { stream: (0, fs_1.createReadStream)(full), mime: MIME[ext] ?? 'application/octet-stream' };
    }
    async pending() {
        const users = await this.prisma.user.findMany({
            where: { kycStatus: client_1.KycStatus.PENDING }, orderBy: { updatedAt: 'asc' }, take: 200,
            select: { id: true, fullName: true, phone: true, role: true, createdAt: true, kycDocuments: { select: { type: true } }, driver: { select: { plateNumber: true, vehicleType: true } } },
        });
        return users.map((u) => ({ id: u.id, fullName: u.fullName, phone: u.phone, role: u.role, createdAt: u.createdAt, docs: u.kycDocuments.map((d) => d.type), plateNumber: u.driver?.plateNumber ?? null, vehicleType: u.driver?.vehicleType ?? null }));
    }
    async target(userId) {
        const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true, kycDocuments: { select: { type: true } } } });
        if (!u)
            throw new common_1.NotFoundException('Foydalanuvchi topilmadi');
        if (u.role === client_1.Role.ADMIN || u.role === client_1.Role.DISPATCHER)
            throw new common_1.BadRequestException("Xodimlar uchun tasdiqlash talab qilinmaydi");
        return u;
    }
    async approve(userId) {
        const u = await this.target(userId);
        if (u.role === client_1.Role.DRIVER && !exports.DRIVER_DOCS.every((t) => u.kycDocuments.some((d) => d.type === t)))
            throw new common_1.BadRequestException("Haydovchi hamma hujjatlarni yuklamagan");
        await this.prisma.user.update({ where: { id: userId }, data: { kycStatus: client_1.KycStatus.VERIFIED, isVerified: true, verifiedAt: new Date(), kycRejectReason: null } });
        this.trust.invalidate(userId);
        return this.status(userId);
    }
    async reject(userId, reason) {
        await this.target(userId);
        await this.prisma.user.update({ where: { id: userId }, data: { kycStatus: client_1.KycStatus.REJECTED, isVerified: false, verifiedAt: null, kycRejectReason: reason.trim().slice(0, 300) } });
        this.trust.invalidate(userId);
        return this.status(userId);
    }
    async revoke(userId) {
        await this.target(userId);
        await this.prisma.user.update({ where: { id: userId }, data: { kycStatus: client_1.KycStatus.NONE, isVerified: false, verifiedAt: null } });
        this.trust.invalidate(userId);
        return this.status(userId);
    }
};
exports.KycService = KycService;
exports.KycService = KycService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, trust_service_1.TrustService, Object])
], KycService);
//# sourceMappingURL=kyc.service.js.map