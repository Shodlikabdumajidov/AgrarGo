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
exports.ProfileService = exports.MAX_COVER_BYTES = exports.MAX_AVATAR_BYTES = exports.UPLOADS_DIR = void 0;
exports.detectImageExt = detectImageExt;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const auth_service_1 = require("../auth/auth.service");
const public_user_1 = require("../common/public-user");
const prisma_service_1 = require("../prisma/prisma.service");
const update_profile_dto_1 = require("./dto/update-profile.dto");
exports.UPLOADS_DIR = (0, path_1.join)(process.cwd(), 'uploads');
const AVATAR_DIR = (0, path_1.join)(exports.UPLOADS_DIR, 'avatars');
const COVER_DIR = (0, path_1.join)(exports.UPLOADS_DIR, 'covers');
exports.MAX_AVATAR_BYTES = 2 * 1024 * 1024;
exports.MAX_COVER_BYTES = 4 * 1024 * 1024;
const COVER_ROLES = [client_1.Role.FARMER, client_1.Role.MARKET];
function detectImageExt(buf) {
    if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
        return 'jpg';
    if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
        return 'png';
    if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
        return 'webp';
    return null;
}
async function parseDto(cls, body) {
    const instance = (0, class_transformer_1.plainToInstance)(cls, body ?? {});
    const errors = await (0, class_validator_1.validate)(instance, { whitelist: true });
    if (errors.length) {
        throw new common_1.BadRequestException(errors.flatMap((e) => Object.values(e.constraints ?? {})));
    }
    return instance;
}
let ProfileService = class ProfileService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async get(userId) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, include: auth_service_1.USER_WITH_PROFILES });
        if (!user)
            throw new common_1.NotFoundException('Foydalanuvchi topilmadi');
        return (0, public_user_1.publicUser)(user);
    }
    async update(userId, role, body) {
        const data = {};
        const tg = (dto) => { if (dto.telegramUsername !== undefined)
            data.telegramUsername = dto.telegramUsername; };
        const set = (dto, keys) => Object.fromEntries(keys.filter((k) => dto[k] !== undefined).map((k) => [k, dto[k]]));
        if (role === client_1.Role.FARMER) {
            const dto = await parseDto(update_profile_dto_1.UpdateFarmerProfileDto, body);
            tg(dto);
            if (dto.fullName !== undefined)
                data.fullName = dto.fullName;
            data.farmer = { update: set(dto, ['farmName', 'region', 'district', 'address', 'latitude', 'longitude', 'stir']) };
        }
        else if (role === client_1.Role.DRIVER) {
            const dto = await parseDto(update_profile_dto_1.UpdateDriverProfileDto, body);
            tg(dto);
            if (dto.fullName !== undefined)
                data.fullName = dto.fullName;
            if (dto.plateNumber !== undefined)
                dto.plateNumber = dto.plateNumber.replace(/[\s-]/g, '').toUpperCase();
            data.driver = { update: set(dto, ['vehicleType', 'plateNumber', 'capacityKg', 'region', 'licenseNumber']) };
        }
        else if (role === client_1.Role.MARKET) {
            const dto = await parseDto(update_profile_dto_1.UpdateMarketProfileDto, body);
            tg(dto);
            if (dto.fullName !== undefined)
                data.fullName = dto.fullName;
            data.market = { update: set(dto, ['companyName', 'region', 'district', 'address', 'stir']) };
        }
        else if (role === client_1.Role.CONSUMER) {
            const dto = await parseDto(update_profile_dto_1.UpdateConsumerProfileDto, body);
            tg(dto);
            if (dto.fullName !== undefined)
                data.fullName = dto.fullName;
            data.consumer = { update: set(dto, ['region', 'district', 'address']) };
        }
        else {
            throw new common_1.BadRequestException("Bu rol uchun profil tahrirlash mavjud emas");
        }
        try {
            await this.prisma.user.update({ where: { id: userId }, data });
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
                const target = String(e.meta?.target ?? '');
                if (target.includes('stir'))
                    throw new common_1.ConflictException("Bu STIR allaqachon ro'yxatdan o'tgan");
                if (target.includes('plateNumber'))
                    throw new common_1.ConflictException("Bu davlat raqami allaqachon ro'yxatdan o'tgan");
            }
            throw e;
        }
        return this.get(userId);
    }
    async setAvatar(userId, file) {
        if (!file)
            throw new common_1.BadRequestException('Rasm faylini yuboring (file maydoni)');
        const ext = detectImageExt(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException("Faqat JPG, PNG yoki WEBP rasm yuklash mumkin");
        await fs_1.promises.mkdir(AVATAR_DIR, { recursive: true });
        const filename = `${userId}-${(0, crypto_1.randomBytes)(6).toString('hex')}.${ext}`;
        await fs_1.promises.writeFile((0, path_1.join)(AVATAR_DIR, filename), file.buffer);
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
        await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: `/uploads/avatars/${filename}` } });
        await this.removeFile(user?.avatarUrl);
        return this.get(userId);
    }
    async removeAvatar(userId) {
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } });
        await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } });
        await this.removeFile(user?.avatarUrl);
        return this.get(userId);
    }
    async setCover(userId, role, file) {
        if (!COVER_ROLES.includes(role))
            throw new common_1.ForbiddenException('Muqova rasmini faqat fermer va market yuklay oladi');
        if (!file)
            throw new common_1.BadRequestException('Rasm faylini yuboring (file maydoni)');
        const ext = detectImageExt(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
        await fs_1.promises.mkdir(COVER_DIR, { recursive: true });
        const filename = `${userId}-${(0, crypto_1.randomBytes)(6).toString('hex')}.${ext}`;
        await fs_1.promises.writeFile((0, path_1.join)(COVER_DIR, filename), file.buffer);
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { coverUrl: true } });
        await this.prisma.user.update({ where: { id: userId }, data: { coverUrl: `/uploads/covers/${filename}` } });
        await this.removeFile(user?.coverUrl);
        return this.get(userId);
    }
    async removeCover(userId, role) {
        if (!COVER_ROLES.includes(role))
            throw new common_1.ForbiddenException('Muqova rasmini faqat fermer va market boshqara oladi');
        const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { coverUrl: true } });
        await this.prisma.user.update({ where: { id: userId }, data: { coverUrl: null } });
        await this.removeFile(user?.coverUrl);
        return this.get(userId);
    }
    async removeFile(url) {
        if (!url)
            return;
        for (const [prefix, dir] of [['/uploads/avatars/', AVATAR_DIR], ['/uploads/covers/', COVER_DIR]]) {
            if (!url.startsWith(prefix))
                continue;
            const name = url.slice(prefix.length);
            if (name.includes('/') || name.includes('..'))
                return;
            await fs_1.promises.rm((0, path_1.join)(dir, name), { force: true });
            return;
        }
    }
};
exports.ProfileService = ProfileService;
exports.ProfileService = ProfileService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ProfileService);
//# sourceMappingURL=profile.service.js.map