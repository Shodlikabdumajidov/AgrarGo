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
exports.SettingsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const FALLBACK = {
    siteName: 'AgrarGo',
    callCenterPhones: ['+998 78 140 09 09'],
    supportEmail: null,
    telegramHandle: null,
    telegramUrl: null,
    instagramUrl: null,
    facebookUrl: null,
    youtubeUrl: null,
    workingHours: { uz: '', ru: '', en: '' },
    address: { uz: '', ru: '', en: '' },
    warehouseRegion: 'Samarqand',
    warehouseDistrict: 'Samarqand shahri',
    warehouseAddress: null,
};
let SettingsService = class SettingsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getPublic() {
        const row = await this.prisma.systemSettings.findUnique({ where: { id: 1 } });
        if (!row)
            return { ...FALLBACK, updatedAt: null };
        const { id: _id, updatedById: _by, ...rest } = row;
        return rest;
    }
    async getForAdmin() {
        const row = await this.prisma.systemSettings.findUnique({ where: { id: 1 } });
        return row ?? { id: 1, ...FALLBACK, updatedById: null, updatedAt: null };
    }
    async update(actorId, dto) {
        const before = await this.getForAdmin();
        const fields = { updatedById: actorId };
        for (const k of ['siteName', 'supportEmail', 'telegramUrl', 'instagramUrl', 'facebookUrl', 'youtubeUrl', 'warehouseRegion', 'warehouseDistrict', 'warehouseAddress']) {
            if (dto[k] !== undefined)
                fields[k] = dto[k];
        }
        if (dto.telegramHandle !== undefined)
            fields.telegramHandle = dto.telegramHandle ? dto.telegramHandle.replace(/^@?/, '@') : null;
        if (dto.callCenterPhones)
            fields.callCenterPhones = dto.callCenterPhones.map((p) => p.trim());
        if (dto.workingHours)
            fields.workingHours = { uz: dto.workingHours.uz, ru: dto.workingHours.ru, en: dto.workingHours.en };
        if (dto.address)
            fields.address = { uz: dto.address.uz, ru: dto.address.ru, en: dto.address.en };
        const row = await this.prisma.systemSettings.upsert({
            where: { id: 1 },
            update: fields,
            create: { ...FALLBACK, ...fields, id: 1 },
        });
        return { row, before };
    }
};
exports.SettingsService = SettingsService;
exports.SettingsService = SettingsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SettingsService);
//# sourceMappingURL=settings.service.js.map