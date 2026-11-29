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
exports.DriverPostService = exports.MAX_ACTIVE_POSTS = exports.MAX_POST_PHOTOS = exports.MAX_POST_PHOTO_BYTES = exports.DRIVER_POST_DIR = void 0;
exports.maskPhone = maskPhone;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const prisma_service_1 = require("../prisma/prisma.service");
const profile_service_1 = require("../profile/profile.service");
const geo_search_1 = require("../common/geo-search");
const geo_1 = require("../trust/geo");
const rates_service_1 = require("../rates/rates.service");
const trust_service_1 = require("../trust/trust.service");
exports.DRIVER_POST_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'driver-posts');
exports.MAX_POST_PHOTO_BYTES = 4 * 1024 * 1024;
exports.MAX_POST_PHOTOS = 6;
exports.MAX_ACTIVE_POSTS = 3;
const URL_PREFIX = '/uploads/driver-posts/';
function maskPhone(phone) {
    const d = phone.replace(/\D/g, '');
    if (d.length === 12 && d.startsWith('998'))
        return `+998 ${d.slice(3, 5)} *** ** ${d.slice(10)}`;
    return d.length > 4 ? `${'*'.repeat(d.length - 2)}${d.slice(-2)}` : '***';
}
const include = { driver: { include: { user: true } } };
let DriverPostService = class DriverPostService {
    constructor(prisma, trust, rates) {
        this.prisma = prisma;
        this.trust = trust;
        this.rates = rates;
    }
    async present(rows, distances) {
        const trust = await this.trust.summaries(rows.map((r) => r.driver.userId));
        const market = new Map(await Promise.all(rows.map(async (r) => [r.id, r.pricePerKm ? await this.rates.compareText(r.routes[0], r.pricePerKm, r.driver.region) : null])));
        return rows.map((r) => {
            const u = r.driver.user, t = trust.get(u.id);
            return {
                id: r.id, status: r.status, trailerType: r.trailerType, capacityKg: r.capacityKg, routes: r.routes, workHours: r.workHours,
                currentLocation: r.currentLocation, pickupEtaMinutes: r.pickupEtaMinutes, pricePerKm: r.pricePerKm, priceNote: r.priceNote,
                extras: r.extras, description: r.description, photos: r.photos, deliveryEtaAt: r.deliveryEtaAt, returnPickupAt: r.returnPickupAt,
                loadMode: r.loadMode, maxCapacityKg: r.maxCapacityKg, availableCapacityKg: r.availableCapacityKg, usedCapacityKg: r.maxCapacityKg - r.availableCapacityKg,
                marketRate: market.get(r.id) ?? null,
                lat: r.lat, lng: r.lng, ...(distances?.has(r.id) && { distanceKm: distances.get(r.id) }),
                wantsBackhaul: r.wantsBackhaul, isActive: r.isActive, createdAt: r.createdAt, vehicleType: r.driver.vehicleType, region: r.driver.region,
                driver: {
                    id: r.driverId, userId: u.id, fullName: u.fullName, avatarUrl: u.avatarUrl, phoneMasked: maskPhone(u.phone), penaltyPoints: u.penaltyPoints,
                    verified: t?.verified ?? u.isVerified, status: t?.status ?? 'NEW', rank: t?.rank ?? null, topBadges: t?.topBadges ?? [],
                    rating: t?.rating ?? { avg: 0, count: 0 }, deals: t?.deals ?? 0, unlocked: t?.unlocked ?? 0, total: t?.total ?? 0,
                },
            };
        });
    }
    async list(query) {
        const where = { isActive: true };
        if (query.status)
            where.status = query.status;
        if (query.trailerType)
            where.trailerType = query.trailerType;
        if (query.loadMode)
            where.loadMode = query.loadMode;
        const radius = (0, geo_search_1.parseRadius)(query);
        let distances;
        if (radius) {
            const hits = await (0, geo_search_1.idsWithinRadius)(this.prisma, 'DriverPost', radius, 'lat', 'lng', client_1.Prisma.sql `"isActive" = TRUE`);
            distances = new Map(hits.map((h) => [h.id, h.distanceKm]));
            where.id = { in: hits.map((h) => h.id) };
        }
        const extras = (query.extras ?? '').split(',').map((x) => x.trim()).filter((x) => x in client_1.DriverExtra);
        if (extras.length)
            where.extras = { hasEvery: extras };
        const and = [];
        const region = (query.region ?? '').trim();
        if (region)
            and.push({ OR: [{ currentLocation: { contains: region, mode: 'insensitive' } }, { routes: { hasSome: [region] } }, { driver: { region: { contains: region, mode: 'insensitive' } } }] });
        const q = (query.q ?? '').trim();
        if (q)
            and.push({ OR: [
                    { currentLocation: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } },
                    { driver: { user: { fullName: { contains: q, mode: 'insensitive' } } } }, { driver: { vehicleType: { contains: q, mode: 'insensitive' } } },
                    { driver: { region: { contains: q, mode: 'insensitive' } } },
                ] });
        if (and.length)
            where.AND = and;
        let rows = await this.prisma.driverPost.findMany({ where, include, orderBy: { createdAt: 'desc' }, take: 200 });
        if (!radius && (q || region)) {
            const needle = (q || region).toLowerCase();
            const extra = await this.prisma.driverPost.findMany({ where: { ...where, AND: undefined, routes: { isEmpty: false } }, include, take: 400, orderBy: { createdAt: 'desc' } });
            const seen = new Set(rows.map((r) => r.id));
            for (const r of extra)
                if (!seen.has(r.id) && r.routes.some((x) => x.toLowerCase().includes(needle)))
                    rows.push(r);
            rows = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 200);
        }
        if (distances)
            rows.sort((a, b) => distances.get(a.id) - distances.get(b.id));
        return this.present(rows, distances);
    }
    async mine(driverId) {
        const rows = await this.prisma.driverPost.findMany({ where: { driverId }, include, orderBy: { createdAt: 'desc' } });
        return this.present(rows);
    }
    rules(dto, merged) {
        if (dto.deliveryEtaAt && dto.returnPickupAt && dto.returnPickupAt < dto.deliveryEtaAt)
            throw new common_1.BadRequestException("Qaytish yukini olish vaqti yetkazish vaqtidan oldin bo'lmasligi kerak");
        void merged;
    }
    async create(driverId, dto) {
        const active = await this.prisma.driverPost.count({ where: { driverId, isActive: true } });
        if (active >= exports.MAX_ACTIVE_POSTS)
            throw new common_1.BadRequestException(`Bir vaqtda ${exports.MAX_ACTIVE_POSTS} tadan ortiq faol e'lon bo'lishi mumkin emas`);
        if (!dto.routes.length)
            throw new common_1.BadRequestException("Kamida bitta yo'nalish kiriting");
        this.rules(dto, dto);
        const onRoute = dto.status === 'ON_ROUTE';
        const driver = await this.prisma.driver.findUnique({ where: { id: driverId }, select: { region: true } });
        const point = dto.lat !== undefined && dto.lng !== undefined ? (0, geo_1.snapPoint)(dto.lat, dto.lng) : (0, geo_1.findRegionCenter)(dto.currentLocation, driver?.region);
        const loadMode = dto.loadMode ?? 'FTL';
        const available = Math.min(dto.availableCapacityKg ?? dto.capacityKg, dto.capacityKg);
        const row = await this.prisma.driverPost.create({
            data: {
                driverId, status: dto.status, trailerType: dto.trailerType, capacityKg: dto.capacityKg,
                loadMode, maxCapacityKg: dto.capacityKg, availableCapacityKg: loadMode === 'LTL' ? available : dto.capacityKg,
                lat: point ? point[0] : null, lng: point ? point[1] : null, routes: dto.routes, workHours: dto.workHours || null,
                currentLocation: dto.currentLocation, pickupEtaMinutes: dto.pickupEtaMinutes ?? null, pricePerKm: dto.pricePerKm ?? null, priceNote: dto.priceNote || null,
                extras: dto.extras ?? [], description: dto.description || null,
                deliveryEtaAt: onRoute ? dto.deliveryEtaAt ?? null : null, returnPickupAt: onRoute ? dto.returnPickupAt ?? null : null,
                wantsBackhaul: onRoute ? dto.wantsBackhaul ?? true : false, isActive: dto.isActive ?? true,
            },
            include,
        });
        return (await this.present([row]))[0];
    }
    async owned(id, driverId) {
        const p = await this.prisma.driverPost.findUnique({ where: { id } });
        if (!p)
            throw new common_1.NotFoundException("E'lon topilmadi");
        if (driverId !== null && p.driverId !== driverId)
            throw new common_1.ForbiddenException("Bu e'lon sizga tegishli emas");
        return p;
    }
    async update(id, driverId, dto) {
        const cur = await this.owned(id, driverId);
        if (dto.routes && !dto.routes.length)
            throw new common_1.BadRequestException("Kamida bitta yo'nalish kiriting");
        if (dto.isActive === true && !cur.isActive) {
            const active = await this.prisma.driverPost.count({ where: { driverId: cur.driverId, isActive: true } });
            if (active >= exports.MAX_ACTIVE_POSTS)
                throw new common_1.BadRequestException(`Bir vaqtda ${exports.MAX_ACTIVE_POSTS} tadan ortiq faol e'lon bo'lishi mumkin emas`);
        }
        const status = dto.status ?? cur.status;
        const eta = dto.deliveryEtaAt ?? cur.deliveryEtaAt ?? undefined, ret = dto.returnPickupAt ?? cur.returnPickupAt ?? undefined;
        this.rules({ deliveryEtaAt: eta, returnPickupAt: ret }, { status });
        const { lat, lng, capacityKg, availableCapacityKg, ...rest } = dto;
        const data = { ...rest, workHours: dto.workHours === undefined ? undefined : dto.workHours || null, priceNote: dto.priceNote === undefined ? undefined : dto.priceNote || null, description: dto.description === undefined ? undefined : dto.description || null };
        if (capacityKg !== undefined || availableCapacityKg !== undefined) {
            const max = capacityKg ?? cur.maxCapacityKg;
            const avail = availableCapacityKg ?? cur.availableCapacityKg + (max - cur.maxCapacityKg);
            Object.assign(data, { capacityKg: max, maxCapacityKg: max, availableCapacityKg: Math.max(0, Math.min(max, avail)) });
        }
        const point = lat !== undefined && lng !== undefined ? (0, geo_1.snapPoint)(lat, lng) : dto.currentLocation ? (0, geo_1.findRegionCenter)(dto.currentLocation) : null;
        if (point)
            Object.assign(data, { lat: point[0], lng: point[1] });
        if (status === 'AVAILABLE')
            Object.assign(data, { deliveryEtaAt: null, returnPickupAt: null, wantsBackhaul: false });
        const row = await this.prisma.driverPost.update({ where: { id }, data, include });
        return (await this.present([row]))[0];
    }
    async remove(id, driverId) {
        const cur = await this.owned(id, driverId);
        await this.prisma.driverPost.delete({ where: { id } });
        await Promise.all(cur.photos.map((u) => this.removeFile(u)));
        return { ok: true };
    }
    async addPhoto(id, driverId, file) {
        const cur = await this.owned(id, driverId);
        if (!file)
            throw new common_1.BadRequestException('Rasm faylini yuboring (file maydoni)');
        if (cur.photos.length >= exports.MAX_POST_PHOTOS)
            throw new common_1.BadRequestException(`Ko'pi bilan ${exports.MAX_POST_PHOTOS} ta rasm yuklash mumkin`);
        const ext = (0, profile_service_1.detectImageExt)(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
        await fs_1.promises.mkdir(exports.DRIVER_POST_DIR, { recursive: true });
        const name = `${(0, crypto_1.randomBytes)(12).toString('hex')}.${ext}`;
        await fs_1.promises.writeFile((0, path_1.join)(exports.DRIVER_POST_DIR, name), file.buffer);
        const row = await this.prisma.driverPost.update({ where: { id }, data: { photos: { push: `${URL_PREFIX}${name}` } }, include });
        return (await this.present([row]))[0];
    }
    async removePhoto(id, driverId, index) {
        const cur = await this.owned(id, driverId);
        const url = cur.photos[index];
        if (!url)
            throw new common_1.NotFoundException('Rasm topilmadi');
        const row = await this.prisma.driverPost.update({ where: { id }, data: { photos: cur.photos.filter((_, i) => i !== index) }, include });
        await this.removeFile(url);
        return (await this.present([row]))[0];
    }
    async contact(id, role) {
        const p = await this.prisma.driverPost.findUnique({ where: { id }, include });
        if (!p || !p.isActive)
            throw new common_1.NotFoundException("E'lon topilmadi");
        return { phone: p.driver.user.phone, fullName: p.driver.user.fullName, telegramUsername: p.driver.user.telegramUsername };
    }
    async removeFile(url) {
        if (!url.startsWith(URL_PREFIX))
            return;
        const name = url.slice(URL_PREFIX.length);
        if (name.includes('/') || name.includes('..'))
            return;
        await fs_1.promises.rm((0, path_1.join)(exports.DRIVER_POST_DIR, name), { force: true });
    }
};
exports.DriverPostService = DriverPostService;
exports.DriverPostService = DriverPostService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, trust_service_1.TrustService, rates_service_1.RatesService])
], DriverPostService);
//# sourceMappingURL=driver-post.service.js.map