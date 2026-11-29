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
exports.WarehouseService = exports.MAX_ITEM_PHOTO_BYTES = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const prisma_service_1 = require("../prisma/prisma.service");
const profile_service_1 = require("../profile/profile.service");
const warehouse_policy_1 = require("./warehouse.policy");
const warehouse_view_1 = require("./warehouse.view");
const WAREHOUSE_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'warehouse');
exports.MAX_ITEM_PHOTO_BYTES = 3 * 1024 * 1024;
const MAX_ACTIVE_ANNOUNCEMENTS = 50;
const DAY = 86_400_000;
const D = (n) => new client_1.Prisma.Decimal(n);
let WarehouseService = class WarehouseService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async announce(farmerId, dto) {
        const pending = await this.prisma.warehouseItem.count({ where: { farmerId, status: client_1.WarehouseItemStatus.ANNOUNCED } });
        if (pending >= MAX_ACTIVE_ANNOUNCEMENTS) {
            throw new common_1.ConflictException("Kutilayotgan e'lonlar juda ko'p. Avval mavjudlari qabul qilinishini kuting");
        }
        const row = await this.prisma.warehouseItem.create({
            data: {
                farmerId, name: dto.name, category: dto.category, description: dto.description || null,
                storageType: (0, warehouse_policy_1.recommendStorage)(dto.category, dto.name),
                declaredWeightKg: dto.declaredWeightKg, pricePerKg: dto.pricePerKg,
            },
            include: warehouse_view_1.ITEM_INCLUDE,
        });
        return (0, warehouse_view_1.shapeItem)(row, 'owner');
    }
    async cancelAnnouncement(farmerId, id) {
        const res = await this.prisma.warehouseItem.deleteMany({ where: { id, farmerId, status: client_1.WarehouseItemStatus.ANNOUNCED } });
        if (res.count === 0) {
            const exists = await this.prisma.warehouseItem.findFirst({ where: { id, farmerId }, select: { id: true } });
            if (!exists)
                throw new common_1.NotFoundException('Yuk topilmadi');
            throw new common_1.ConflictException("Faqat hali qabul qilinmagan e'lonni bekor qilish mumkin");
        }
        return { deleted: true };
    }
    async listMine(farmerId, q) {
        return this.page({ farmerId, ...this.itemFilters(q) }, q, 'owner');
    }
    async listAll(q) {
        return this.page(this.itemFilters(q), q, 'ops');
    }
    async feed(q) {
        const where = {
            zone: client_1.WarehouseZone.OUTBOUND,
            status: client_1.WarehouseItemStatus.ACTIVE,
            weightKg: { gt: this.prisma.warehouseItem.fields.reservedKg },
            ...(q.category && { category: q.category }),
            ...(q.storageType && { storageType: q.storageType }),
            ...(q.q && {
                OR: [
                    { name: { contains: q.q, mode: 'insensitive' } },
                    { farmer: { farmName: { contains: q.q, mode: 'insensitive' } } },
                ],
            }),
        };
        return this.page(where, q, 'market');
    }
    async getOne(user, id) {
        const row = await this.prisma.warehouseItem.findUnique({ where: { id }, include: warehouse_view_1.ITEM_INCLUDE });
        const staff = this.isStaff(user);
        const own = user.role === client_1.Role.FARMER && row?.farmerId === user.farmer?.id;
        const marketVisible = user.role === client_1.Role.MARKET && row?.zone === client_1.WarehouseZone.OUTBOUND && row?.status === client_1.WarehouseItemStatus.ACTIVE;
        if (!row || !(staff || own || marketVisible))
            throw new common_1.NotFoundException('Yuk topilmadi');
        const viewer = staff ? 'ops' : own ? 'owner' : 'market';
        const shaped = (0, warehouse_view_1.shapeItem)(row, viewer);
        if (viewer === 'market')
            return shaped;
        const movements = await this.prisma.stockMovement.findMany({
            where: { itemId: id }, orderBy: { createdAt: 'desc' }, take: 50,
            select: { id: true, type: true, deltaKg: true, fromZone: true, toZone: true, note: true, createdAt: true },
        });
        return { ...shaped, movements };
    }
    async scan(code) {
        const c = code.trim();
        if (!c || c.length > 80)
            throw new common_1.BadRequestException('Kod noto\'g\'ri');
        const row = await this.prisma.warehouseItem.findFirst({
            where: { OR: [{ code: c.toUpperCase() }, { rfidTag: c }] }, include: warehouse_view_1.ITEM_INCLUDE,
        });
        if (!row)
            throw new common_1.NotFoundException('Bu kod bo\'yicha yuk topilmadi');
        return (0, warehouse_view_1.shapeItem)(row, 'ops');
    }
    async receive(actorId, id, dto) {
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                await this.prisma.$transaction(async (tx) => {
                    const now = new Date();
                    const claimed = await tx.warehouseItem.updateMany({
                        where: { id, status: client_1.WarehouseItemStatus.ANNOUNCED },
                        data: {
                            status: client_1.WarehouseItemStatus.RECEIVED, zone: client_1.WarehouseZone.INBOUND, code: this.newCode(now),
                            rfidTag: dto.rfidTag ?? null, receivedWeightKg: dto.measuredWeightKg, weightKg: dto.measuredWeightKg, receivedAt: now,
                        },
                    });
                    if (claimed.count === 0)
                        await this.explainMissing(tx, id, 'Bu yuk allaqachon qabul qilingan');
                    await tx.stockMovement.create({
                        data: { itemId: id, type: client_1.StockMovementType.RECEIVE, deltaKg: dto.measuredWeightKg, toZone: client_1.WarehouseZone.INBOUND, actorId, note: 'Qabul qilindi va tortildi' },
                    });
                });
                return this.reload(id, 'ops');
            }
            catch (e) {
                if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
                    if (String(e.meta?.target ?? '').includes('rfidTag'))
                        throw new common_1.ConflictException('Bu RFID teg boshqa yukka biriktirilgan');
                    continue;
                }
                throw e;
            }
        }
        throw new common_1.ConflictException('Shtrix-kod yaratib bo\'lmadi, qayta urinib ko\'ring');
    }
    async inspect(actorId, id, dto) {
        await this.prisma.$transaction(async (tx) => {
            const item = await tx.warehouseItem.findUnique({ where: { id } });
            if (!item)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (item.status !== client_1.WarehouseItemStatus.RECEIVED) {
                throw new common_1.ConflictException(item.status === client_1.WarehouseItemStatus.ANNOUNCED ? 'Yuk hali qabul qilinmagan' : 'Bu yuk allaqachon tekshirilgan');
            }
            const weight = item.weightKg;
            const rejected = dto.accept ? D(dto.rejectedKg ?? 0) : weight;
            if (rejected.gt(weight))
                throw new common_1.BadRequestException("Yaroqsiz miqdor yuk og'irligidan ko'p bo'lishi mumkin emas");
            const fullyRejected = !dto.accept || rejected.eq(weight);
            if (dto.accept && !dto.grade && !fullyRejected)
                throw new common_1.BadRequestException('Sifat bahosini (A/B/C) tanlang');
            const left = weight.sub(rejected);
            const claimed = await tx.warehouseItem.updateMany({
                where: { id, status: client_1.WarehouseItemStatus.RECEIVED },
                data: {
                    status: fullyRejected ? client_1.WarehouseItemStatus.REJECTED : client_1.WarehouseItemStatus.ACTIVE,
                    grade: fullyRejected ? null : dto.grade, inspectionNotes: dto.notes || null, inspectedAt: new Date(),
                    weightKg: left, rejectedKg: item.rejectedKg.add(rejected),
                },
            });
            if (claimed.count === 0)
                throw new common_1.ConflictException('Bu yuk allaqachon tekshirilgan');
            if (rejected.gt(0)) {
                await tx.stockMovement.create({
                    data: { itemId: id, type: client_1.StockMovementType.INSPECT_REJECT, deltaKg: rejected.neg(), fromZone: client_1.WarehouseZone.INBOUND, actorId, note: dto.notes || 'Sifat tekshiruvidan o\'tmadi' },
                });
            }
        });
        return this.reload(id, 'ops');
    }
    async move(actorId, id, dto) {
        await this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw `SELECT 1 FROM "WarehouseItem" WHERE id = ${id} FOR UPDATE`;
            const item = await tx.warehouseItem.findUnique({ where: { id } });
            if (!item)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (item.status !== client_1.WarehouseItemStatus.ACTIVE) {
                throw new common_1.ConflictException('Faqat sifat tekshiruvidan o\'tgan yukni zonalar orasida ko\'chirish mumkin');
            }
            if (!(0, warehouse_policy_1.canMove)(item.zone, dto.zone)) {
                throw new common_1.ConflictException(`"${item.zone}" zonasidan "${dto.zone}" zonasiga o'tib bo'lmaydi`);
            }
            if (item.zone === client_1.WarehouseZone.OUTBOUND && item.reservedKg.gt(0)) {
                throw new common_1.ConflictException("Buyurtmalar uchun zaxiralangan yukni jo'natish zonasidan chiqarib bo'lmaydi");
            }
            let unitId = null;
            if (dto.zone === client_1.WarehouseZone.STORAGE) {
                if (!dto.unitId)
                    throw new common_1.BadRequestException('Saqlash uchun kamera/omborni tanlang (unitId)');
                unitId = dto.unitId;
            }
            else if (dto.zone === client_1.WarehouseZone.OUTBOUND) {
                unitId = dto.unitId ?? item.unitId;
            }
            let expiresAt = item.expiresAt;
            if (unitId) {
                await tx.$executeRaw `SELECT pg_advisory_xact_lock(hashtext(${unitId}))`;
                const unit = await tx.storageUnit.findUnique({ where: { id: unitId } });
                if (!unit)
                    throw new common_1.NotFoundException('Kamera/ombor topilmadi');
                if (!(0, warehouse_policy_1.isStorageAcceptable)(item.storageType, unit.type) && !dto.override) {
                    throw new common_1.ConflictException(`Bu mahsulot uchun "${item.storageType}" turidagi joy kerak, "${unit.name}" (${unit.type}) mos emas. Majburan joylash uchun override: true yuboring`);
                }
                const used = await tx.warehouseItem.aggregate({
                    _sum: { weightKg: true }, where: { unitId, id: { not: id }, status: client_1.WarehouseItemStatus.ACTIVE },
                });
                if ((used._sum.weightKg ?? D(0)).add(item.weightKg).gt(unit.capacityKg)) {
                    throw new common_1.ConflictException(`"${unit.name}" sig'imi yetmaydi (sig'im: ${unit.capacityKg} kg)`);
                }
                if (!expiresAt)
                    expiresAt = new Date(Date.now() + (0, warehouse_policy_1.shelfLifeDays)(item.category, unit.type) * DAY);
            }
            const moved = await tx.warehouseItem.updateMany({
                where: { id, zone: item.zone, status: client_1.WarehouseItemStatus.ACTIVE },
                data: { zone: dto.zone, unitId, expiresAt, ...(dto.zone === client_1.WarehouseZone.STORAGE && { storedAt: new Date() }) },
            });
            if (moved.count === 0)
                throw new common_1.ConflictException("Yuk holati o'zgargan. Sahifani yangilang");
            await tx.stockMovement.create({
                data: { itemId: id, type: client_1.StockMovementType.MOVE, deltaKg: 0, fromZone: item.zone, toZone: dto.zone, actorId, note: dto.override ? 'Majburiy joylash (override)' : null },
            });
        });
        return this.reload(id, 'ops');
    }
    async sort(actorId, id, dto) {
        if (dto.sizeClass === undefined && dto.rejectedKg === undefined && dto.packagingType === undefined && dto.packageWeightKg === undefined) {
            throw new common_1.BadRequestException("Kamida bitta maydonni yuboring (sizeClass, rejectedKg, packagingType, packageWeightKg)");
        }
        await this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw `SELECT 1 FROM "WarehouseItem" WHERE id = ${id} FOR UPDATE`;
            const item = await tx.warehouseItem.findUnique({ where: { id } });
            if (!item)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (item.status !== client_1.WarehouseItemStatus.ACTIVE || item.zone !== client_1.WarehouseZone.SORTING) {
                throw new common_1.ConflictException('Saralash faqat "Saralash va qadoqlash" zonasidagi yuk uchun');
            }
            const waste = D(dto.rejectedKg ?? 0);
            if (waste.gt(item.weightKg.sub(item.reservedKg)))
                throw new common_1.BadRequestException("Yaroqsiz miqdor mavjud qoldiqdan ko'p bo'lishi mumkin emas");
            const left = item.weightKg.sub(waste);
            await tx.warehouseItem.update({
                where: { id },
                data: {
                    ...(dto.sizeClass && { sizeClass: dto.sizeClass }),
                    ...(dto.packagingType && { packagingType: dto.packagingType }),
                    ...(dto.packageWeightKg !== undefined && { packageWeightKg: dto.packageWeightKg }),
                    weightKg: left, rejectedKg: item.rejectedKg.add(waste),
                    ...(left.eq(0) && { status: client_1.WarehouseItemStatus.DEPLETED }),
                },
            });
            if (waste.gt(0)) {
                await tx.stockMovement.create({
                    data: { itemId: id, type: client_1.StockMovementType.SORT_WASTE, deltaKg: waste.neg(), fromZone: client_1.WarehouseZone.SORTING, actorId, note: 'Saralashda yaroqsiz deb chiqarildi' },
                });
            }
        });
        return this.reload(id, 'ops');
    }
    async count(actorId, id, dto) {
        await this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw `SELECT 1 FROM "WarehouseItem" WHERE id = ${id} FOR UPDATE`;
            const item = await tx.warehouseItem.findUnique({ where: { id } });
            if (!item)
                throw new common_1.NotFoundException('Yuk topilmadi');
            if (item.status !== client_1.WarehouseItemStatus.ACTIVE)
                throw new common_1.ConflictException('Faqat omborda turgan (faol) yuk sanaladi');
            const counted = D(dto.countedKg);
            if (counted.lt(item.reservedKg)) {
                throw new common_1.ConflictException(`Sanalgan miqdor zaxiralangan miqdordan (${item.reservedKg} kg) kam bo'lishi mumkin emas. Avval buyurtmalarni bekor qiling`);
            }
            const delta = counted.sub(item.weightKg);
            if (delta.eq(0))
                return;
            await tx.warehouseItem.update({
                where: { id }, data: { weightKg: counted, ...(counted.eq(0) && { status: client_1.WarehouseItemStatus.DEPLETED }) },
            });
            await tx.stockMovement.create({
                data: { itemId: id, type: client_1.StockMovementType.ADJUST, deltaKg: delta, fromZone: item.zone, toZone: item.zone, actorId, note: dto.note || 'Inventarizatsiya tuzatishi' },
            });
        });
        return this.reload(id, 'ops');
    }
    async setPhoto(user, id, file) {
        if (!file)
            throw new common_1.BadRequestException('Rasm faylini yuboring (file maydoni)');
        const item = await this.prisma.warehouseItem.findUnique({ where: { id }, select: { farmerId: true, photoUrl: true, status: true } });
        const own = user.role === client_1.Role.FARMER && item?.farmerId === user.farmer?.id;
        if (!item || !(own || this.isStaff(user)))
            throw new common_1.NotFoundException('Yuk topilmadi');
        const ext = (0, profile_service_1.detectImageExt)(file.buffer);
        if (!ext)
            throw new common_1.BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
        await fs_1.promises.mkdir(WAREHOUSE_DIR, { recursive: true });
        const filename = `${id}-${(0, crypto_1.randomBytes)(6).toString('hex')}.${ext}`;
        await fs_1.promises.writeFile((0, path_1.join)(WAREHOUSE_DIR, filename), file.buffer);
        await this.prisma.warehouseItem.update({ where: { id }, data: { photoUrl: `/uploads/warehouse/${filename}` } });
        await this.removePhoto(item.photoUrl);
        return this.reload(id, this.isStaff(user) ? 'ops' : 'owner');
    }
    async removePhoto(url) {
        if (!url || !url.startsWith('/uploads/warehouse/'))
            return;
        const name = url.slice('/uploads/warehouse/'.length);
        if (name.includes('/') || name.includes('..'))
            return;
        await fs_1.promises.rm((0, path_1.join)(WAREHOUSE_DIR, name), { force: true });
    }
    async listUnits() {
        const [units, used] = await Promise.all([
            this.prisma.storageUnit.findMany({ orderBy: [{ type: 'asc' }, { name: 'asc' }] }),
            this.prisma.warehouseItem.groupBy({ by: ['unitId'], _sum: { weightKg: true }, _count: true, where: { unitId: { not: null }, status: client_1.WarehouseItemStatus.ACTIVE } }),
        ]);
        const usage = new Map(used.map((u) => [u.unitId, u]));
        return units.map((u) => ({
            id: u.id, name: u.name, type: u.type, capacityKg: u.capacityKg,
            usedKg: usage.get(u.id)?._sum.weightKg ?? D(0), itemCount: usage.get(u.id)?._count ?? 0,
            target: { tempMinC: u.tempMinC, tempMaxC: u.tempMaxC, humidityMin: u.humidityMin, humidityMax: u.humidityMax },
            tempC: u.currentTempC, humidity: u.currentHumidity, readingAt: u.readingAt, status: (0, warehouse_view_1.unitStatus)(u),
        }));
    }
    async createUnit(dto) {
        const def = warehouse_policy_1.DEFAULT_CLIMATE[dto.type];
        const c = {
            tempMinC: dto.tempMinC ?? def.tempMinC, tempMaxC: dto.tempMaxC ?? def.tempMaxC,
            humidityMin: dto.humidityMin ?? def.humidityMin, humidityMax: dto.humidityMax ?? def.humidityMax,
        };
        if (c.tempMinC >= c.tempMaxC)
            throw new common_1.BadRequestException("Minimal harorat maksimaldan kichik bo'lishi kerak");
        if (c.humidityMin >= c.humidityMax)
            throw new common_1.BadRequestException("Minimal namlik maksimaldan kichik bo'lishi kerak");
        try {
            const u = await this.prisma.storageUnit.create({ data: { name: dto.name, type: dto.type, capacityKg: dto.capacityKg, ...c } });
            return { id: u.id, name: u.name, type: u.type };
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
                throw new common_1.ConflictException('Bu nomdagi kamera/ombor allaqachon bor');
            throw e;
        }
    }
    async createDefaultUnits() {
        return this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw `SELECT pg_advisory_xact_lock(hashtext('warehouse-default-units'))`;
            if ((await tx.storageUnit.count()) > 0)
                throw new common_1.ConflictException('Kameralar allaqachon yaratilgan');
            const defs = [
                ['Quruq ombor A', client_1.StorageType.DRY, 50_000],
                ['Sovitkich kamera 1', client_1.StorageType.COLD, 20_000],
                ['Sovitkich kamera 2', client_1.StorageType.COLD, 20_000],
                ['Ventilyatsiyali ombor', client_1.StorageType.VENTILATED, 40_000],
            ];
            await tx.storageUnit.createMany({ data: defs.map(([name, type, capacityKg]) => ({ name, type, capacityKg, ...warehouse_policy_1.DEFAULT_CLIMATE[type] })) });
            return { created: defs.length };
        });
    }
    async recordReading(id, dto) {
        const res = await this.prisma.storageUnit.updateMany({ where: { id }, data: { currentTempC: dto.tempC, currentHumidity: dto.humidity, readingAt: new Date() } });
        if (res.count === 0)
            throw new common_1.NotFoundException('Kamera/ombor topilmadi');
        const u = await this.prisma.storageUnit.findUniqueOrThrow({ where: { id } });
        return { id: u.id, tempC: u.currentTempC, humidity: u.currentHumidity, readingAt: u.readingAt, status: (0, warehouse_view_1.unitStatus)(u) };
    }
    async inventory() {
        const active = { status: client_1.WarehouseItemStatus.ACTIVE };
        const [byZone, byCategory, byStorage, units, expiring, pendingInbound, orders] = await Promise.all([
            this.prisma.warehouseItem.groupBy({ by: ['zone'], _sum: { weightKg: true, reservedKg: true }, _count: true, where: active }),
            this.prisma.warehouseItem.groupBy({ by: ['category'], _sum: { weightKg: true }, _count: true, where: active }),
            this.prisma.warehouseItem.groupBy({ by: ['storageType'], _sum: { weightKg: true }, _count: true, where: active }),
            this.listUnits(),
            this.prisma.warehouseItem.findMany({
                where: { ...active, expiresAt: { lte: new Date(Date.now() + 3 * DAY) } }, orderBy: { expiresAt: 'asc' }, take: 20,
                select: { id: true, code: true, name: true, weightKg: true, expiresAt: true, zone: true },
            }),
            this.prisma.warehouseItem.groupBy({ by: ['status'], _count: true, where: { status: { in: [client_1.WarehouseItemStatus.ANNOUNCED, client_1.WarehouseItemStatus.RECEIVED] } } }),
            this.prisma.warehouseOrder.groupBy({ by: ['status'], _count: true, where: { status: { in: ['PENDING', 'PICKING', 'PICKED', 'DISPATCHED'] } } }),
        ]);
        const zero = D(0);
        const sum = (rows) => rows.reduce((a, r) => a.add(r._sum.weightKg ?? zero), zero);
        return {
            totalKg: sum(byZone),
            byZone: Object.values(client_1.WarehouseZone).map((z) => {
                const r = byZone.find((x) => x.zone === z);
                return { zone: z, itemCount: r?._count ?? 0, weightKg: r?._sum.weightKg ?? zero, reservedKg: r?._sum.reservedKg ?? zero };
            }),
            byCategory: byCategory.map((r) => ({ category: r.category, itemCount: r._count, weightKg: r._sum.weightKg ?? zero })),
            byStorageType: byStorage.map((r) => ({ storageType: r.storageType, itemCount: r._count, weightKg: r._sum.weightKg ?? zero })),
            units,
            alarms: units.filter((u) => u.status === 'ALARM' || u.status === 'WARN').map((u) => ({ unitId: u.id, name: u.name, status: u.status, tempC: u.tempC, humidity: u.humidity })),
            expiringSoon: expiring,
            awaiting: Object.fromEntries(pendingInbound.map((r) => [r.status, r._count])),
            openOrders: Object.fromEntries(orders.map((r) => [r.status, r._count])),
        };
    }
    isStaff(user) {
        return user.role === client_1.Role.DISPATCHER || user.role === client_1.Role.ADMIN;
    }
    itemFilters(q) {
        return {
            ...(q.zone && { zone: q.zone }),
            ...(q.status && { status: q.status }),
            ...(q.q && {
                OR: [
                    { name: { contains: q.q, mode: 'insensitive' } },
                    { code: { contains: q.q.toUpperCase() } },
                    { farmer: { farmName: { contains: q.q, mode: 'insensitive' } } },
                ],
            }),
        };
    }
    async page(where, q, viewer) {
        const limit = q.limit ?? 12;
        const page = q.page ?? 1;
        const [total, rows] = await Promise.all([
            this.prisma.warehouseItem.count({ where }),
            this.prisma.warehouseItem.findMany({
                where, orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit, include: warehouse_view_1.ITEM_INCLUDE,
            }),
        ]);
        return { items: rows.map((r) => (0, warehouse_view_1.shapeItem)(r, viewer)), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
    }
    async reload(id, viewer) {
        const row = await this.prisma.warehouseItem.findUniqueOrThrow({ where: { id }, include: warehouse_view_1.ITEM_INCLUDE });
        return (0, warehouse_view_1.shapeItem)(row, viewer);
    }
    async explainMissing(tx, id, conflictMsg) {
        const exists = await tx.warehouseItem.findUnique({ where: { id }, select: { id: true } });
        if (!exists)
            throw new common_1.NotFoundException('Yuk topilmadi');
        throw new common_1.ConflictException(conflictMsg);
    }
    newCode(now) {
        let r = '';
        for (let i = 0; i < 8; i++)
            r += warehouse_policy_1.CODE_ALPHABET[(0, crypto_1.randomInt)(warehouse_policy_1.CODE_ALPHABET.length)];
        return (0, warehouse_policy_1.formatCode)(now, r);
    }
};
exports.WarehouseService = WarehouseService;
exports.WarehouseService = WarehouseService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WarehouseService);
//# sourceMappingURL=warehouse.service.js.map