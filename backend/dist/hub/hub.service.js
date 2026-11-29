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
exports.HubService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const geo_1 = require("../trust/geo");
const dock_service_1 = require("./dock.service");
const hub_stock_1 = require("./hub-stock");
const osd_1 = require("./osd");
const HUB_PUBLIC = { id: true, name: true, region: true, district: true, address: true, isActive: true, requireDockBooking: true, packagingFeePerKg: true };
const num = (d) => (d === null || d === undefined ? null : Number(d));
let HubService = class HubService {
    constructor(prisma, docks) {
        this.prisma = prisma;
        this.docks = docks;
    }
    list(user) {
        return this.prisma.hub.findMany({ where: user.role === client_1.Role.ADMIN ? {} : { isActive: true }, select: { ...HUB_PUBLIC, _count: { select: { staff: true } } }, orderBy: [{ region: 'asc' }, { name: 'asc' }] });
    }
    checkRegion(region) {
        if (!(0, geo_1.regionCenter)(region))
            throw new common_1.BadRequestException("Viloyat ro'yxatdan tanlanishi kerak (masalan: Samarqand, Toshkent shahri)");
    }
    async create(dto) {
        this.checkRegion(dto.region);
        try {
            return await this.prisma.hub.create({ data: { ...dto, district: dto.district || null, address: dto.address || null }, select: HUB_PUBLIC });
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
                throw new common_1.ConflictException('Bu nomdagi Hub allaqachon mavjud');
            throw e;
        }
    }
    async update(id, dto) {
        if (dto.region)
            this.checkRegion(dto.region);
        try {
            return await this.prisma.hub.update({ where: { id }, data: dto, select: HUB_PUBLIC });
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError) {
                if (e.code === 'P2025')
                    throw new common_1.NotFoundException('Hub topilmadi');
                if (e.code === 'P2002')
                    throw new common_1.ConflictException('Bu nomdagi Hub allaqachon mavjud');
            }
            throw e;
        }
    }
    async assignStaff(hubId, userId) {
        const [hub, u] = await Promise.all([this.prisma.hub.findUnique({ where: { id: hubId }, select: { id: true } }), this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } })]);
        if (!hub)
            throw new common_1.NotFoundException('Hub topilmadi');
        if (!u)
            throw new common_1.NotFoundException('Foydalanuvchi topilmadi');
        if (u.role !== client_1.Role.DISPATCHER)
            throw new common_1.BadRequestException('Hub xodimi dispetcher roli bilan bo\'lishi kerak');
        await this.prisma.user.update({ where: { id: userId }, data: { hubId } });
        return { ok: true };
    }
    async unassignStaff(hubId, userId) {
        const r = await this.prisma.user.updateMany({ where: { id: userId, hubId }, data: { hubId: null } });
        if (r.count === 0)
            throw new common_1.NotFoundException('Xodim bu Hub\'ga biriktirilmagan');
        return { ok: true };
    }
    scope(user) {
        return user.role === client_1.Role.DISPATCHER && user.hubId ? { id: user.hubId } : {};
    }
    assertAccess(user, hubId) {
        if (user.role === client_1.Role.DISPATCHER && user.hubId && user.hubId !== hubId)
            throw new common_1.ForbiddenException("Bu Hub sizga biriktirilmagan");
    }
    farmerId(user) {
        if (!user.farmer)
            throw new common_1.ForbiddenException('Fermer profili topilmadi');
        return user.farmer.id;
    }
    async farmerOverview(user) {
        const farmerId = this.farmerId(user);
        const products = await this.prisma.product.findMany({
            where: { farmerId, status: { not: client_1.ProductStatus.ARCHIVED } }, orderBy: { createdAt: 'desc' },
            include: { hub: { select: HUB_PUBLIC }, hubStocks: { select: { hubId: true, weightKg: true, reservedKg: true } }, hubIntakes: { where: { status: client_1.HubIntakeStatus.ANNOUNCED }, select: { id: true, declaredKg: true, hubId: true } } },
        });
        return products.map((p) => {
            const st = p.hubStocks.find((x) => x.hubId === p.hubId) ?? null;
            return {
                id: p.id, name: p.name, category: p.category, quantityKg: num(p.quantityKg), pricePerKg: num(p.pricePerKg), status: p.status,
                isRetail: p.isRetail, retailPricePerKg: num(p.retailPricePerKg), minOrderKg: num(p.minOrderKg), hub: p.hub,
                hubStock: st ? { weightKg: num(st.weightKg), reservedKg: num(st.reservedKg), availableKg: Number(st.weightKg) - Number(st.reservedKg) } : null,
                pendingIntakes: p.hubIntakes.map((i) => ({ id: i.id, hubId: i.hubId, declaredKg: num(i.declaredKg) })),
            };
        });
    }
    async announce(user, dto) {
        const farmerId = this.farmerId(user);
        const [product, hub] = await Promise.all([
            this.prisma.product.findFirst({ where: { id: dto.productId, farmerId }, include: { hubStocks: true, hubIntakes: { where: { status: client_1.HubIntakeStatus.ANNOUNCED } } } }),
            this.prisma.hub.findUnique({ where: { id: dto.hubId } }),
        ]);
        if (!product)
            throw new common_1.NotFoundException("E'lon topilmadi");
        if (product.status === client_1.ProductStatus.ARCHIVED)
            throw new common_1.ConflictException("Arxivdagi e'lonni Hub'ga topshirib bo'lmaydi");
        if (!hub || !hub.isActive)
            throw new common_1.NotFoundException('Hub topilmadi yoki faol emas');
        const pending = product.hubIntakes.reduce((a, i) => a + Number(i.declaredKg), 0);
        if (dto.declaredKg + pending > Number(product.quantityKg))
            throw new common_1.ConflictException(`E'longizda atigi ${Number(product.quantityKg) - pending} kg topshirish mumkin (qolgani boshqa topshirishlarga band)`);
        if (product.hubId && product.hubId !== hub.id && product.hubStocks.some((s) => s.hubId === product.hubId && Number(s.weightKg) > 0)) {
            throw new common_1.ConflictException("Bu mahsulot boshqa Hub omborida sotilmoqda. Avval o'sha qoldiq tugashini kuting");
        }
        if (dto.minOrderKg && dto.minOrderKg > dto.declaredKg)
            throw new common_1.BadRequestException("Eng kam buyurtma topshirilayotgan miqdordan katta bo'lmasin");
        if (hub.requireDockBooking && !dto.dockSlot)
            throw new common_1.ConflictException("Bu Hub'ga yuk topshirish uchun rampa va vaqtni tanlang");
        const intake = await this.prisma.$transaction(async (tx) => {
            await tx.product.update({ where: { id: product.id }, data: { hubId: hub.id, retailPricePerKg: dto.retailPricePerKg, minOrderKg: dto.minOrderKg ?? null } });
            const created = await tx.hubIntake.create({
                data: {
                    hubId: hub.id, productId: product.id, farmerId, declaredKg: dto.declaredKg,
                    ...(dto.boxCount && { boxCount: dto.boxCount, masterQr: (0, osd_1.generateMasterQr)(), masterQrAt: new Date() }),
                    ...(dto.usePackaging && { usePackaging: true, packagingStatus: client_1.PackagingStatus.PENDING, packagingRate: hub.packagingFeePerKg, packagingFee: (0, osd_1.packagingFee)(Number(hub.packagingFeePerKg), dto.declaredKg) }),
                },
            });
            if (dto.dockSlot)
                await this.docks.bookTx(tx, user, { hubId: hub.id, purpose: 'INTAKE', intakeId: created.id, startsAt: new Date(dto.dockSlot.startsAt), dockId: dto.dockSlot.dockId, vehiclePlate: dto.dockSlot.vehiclePlate });
            return created;
        });
        return this.intakeView(intake.id);
    }
    async cancelIntake(user, id) {
        await this.prisma.$transaction(async (tx) => {
            const r = await tx.hubIntake.updateMany({ where: { id, farmerId: this.farmerId(user), status: client_1.HubIntakeStatus.ANNOUNCED }, data: { status: client_1.HubIntakeStatus.CANCELLED } });
            if (r.count === 0)
                throw new common_1.NotFoundException("Topshirish topilmadi yoki allaqachon ko'rib chiqilgan");
            await this.docks.closeForIntake(tx, id, 'CANCELLED', 'Fermer topshirishni bekor qildi');
        });
        return this.intakeView(id);
    }
    async setRetail(user, productId, dto) {
        const p = await this.prisma.product.findFirst({ where: { id: productId, farmerId: this.farmerId(user) }, include: { hubStocks: true } });
        if (!p)
            throw new common_1.NotFoundException("E'lon topilmadi");
        const data = {};
        if (dto.retailPricePerKg !== undefined)
            data.retailPricePerKg = dto.retailPricePerKg;
        if (dto.minOrderKg !== undefined)
            data.minOrderKg = dto.minOrderKg;
        if (dto.isRetail === true) {
            const stock = p.hubStocks.find((s) => s.hubId === p.hubId);
            if (!p.hubId || !stock || Number(stock.weightKg) <= 0)
                throw new common_1.ConflictException("Chakana sotuvni yoqish uchun avval mahsulotni Hub omboriga topshiring");
            if (!(dto.retailPricePerKg ?? p.retailPricePerKg))
                throw new common_1.BadRequestException('Chakana narxni kiriting');
            data.isRetail = true;
        }
        else if (dto.isRetail === false)
            data.isRetail = false;
        await this.prisma.product.update({ where: { id: p.id }, data });
        return (await this.farmerOverview(user)).find((x) => x.id === p.id);
    }
    async intakeView(id) {
        const i = await this.prisma.hubIntake.findUniqueOrThrow({ where: { id }, include: { hub: { select: HUB_PUBLIC }, product: { select: { name: true, category: true, farmer: { select: { farmName: true } } } }, appointment: { include: { hub: { select: { name: true } }, dock: { select: { number: true, name: true } } } } } });
        return { id: i.id, dock: i.appointment ? this.docks.brief(i.appointment) : null, status: i.status, declaredKg: num(i.declaredKg), receivedKg: num(i.receivedKg), note: i.note, createdAt: i.createdAt, receivedAt: i.receivedAt, hub: { ...i.hub, packagingFeePerKg: num(i.hub.packagingFeePerKg) },
            boxCount: i.boxCount, masterQr: i.masterQr, damagedBoxes: i.damagedBoxes, kgPerBox: i.boxCount ? Math.round((Number(i.declaredKg) / i.boxCount) * 100) / 100 : null,
            usePackaging: i.usePackaging, packagingStatus: i.packagingStatus, packagingRate: num(i.packagingRate), packagingFee: num(i.packagingFee), packagedAt: i.packagedAt,
            productId: i.productId, productName: i.product.name, category: i.product.category, farmName: i.product.farmer.farmName };
    }
    async listIntakes(user, q) {
        const where = { ...(q.status && { status: q.status }) };
        if (user.role === client_1.Role.FARMER)
            where.farmerId = this.farmerId(user);
        else {
            where.hub = this.scope(user);
            if (q.hubId) {
                this.assertAccess(user, q.hubId);
                where.hubId = q.hubId;
            }
        }
        const rows = await this.prisma.hubIntake.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true } });
        return Promise.all(rows.map((r) => this.intakeView(r.id)));
    }
    async receive(user, id, dto) {
        const intake = await this.prisma.hubIntake.findUnique({ where: { id } });
        if (!intake)
            throw new common_1.NotFoundException('Topshirish topilmadi');
        this.assertAccess(user, intake.hubId);
        if (dto.receivedKg > Number(intake.declaredKg))
            throw new common_1.BadRequestException(`Qabul qilingan vazn e'lon qilingan miqdordan (${Number(intake.declaredKg)} kg) oshmasligi kerak`);
        await this.prisma.$transaction((tx) => this.finishIntake(tx, intake, { receivedKg: dto.receivedKg, damagedKg: 0, damagedBoxes: 0, note: dto.note, userId: user.id }));
        return this.intakeView(id);
    }
    async finishIntake(tx, intake, r) {
        const claimed = await tx.hubIntake.updateMany({
            where: { id: intake.id, status: client_1.HubIntakeStatus.ANNOUNCED },
            data: {
                status: client_1.HubIntakeStatus.RECEIVED, receivedKg: r.receivedKg, receivedAt: new Date(), receivedById: r.userId, note: r.note || null, damagedBoxes: r.damagedBoxes,
                ...(intake.usePackaging && { packagingFee: (0, osd_1.packagingFee)(Number(intake.packagingRate ?? 0), r.receivedKg) }),
            },
        });
        if (claimed.count === 0)
            throw new common_1.ConflictException("Bu topshirish allaqachon ko'rib chiqilgan");
        const debit = new client_1.Prisma.Decimal(r.receivedKg).add(r.damagedKg);
        const dec = await tx.$executeRaw `UPDATE "Product" SET "quantityKg" = "quantityKg" - ${debit}, "updatedAt" = now() WHERE id = ${intake.productId} AND "quantityKg" >= ${debit}`;
        if (dec === 0)
            throw new common_1.ConflictException("Fermer e'lonida yetarli qoldiq yo'q: miqdor allaqachon boshqa bronlarga ketgan bo'lishi mumkin");
        await tx.product.updateMany({ where: { id: intake.productId, quantityKg: 0, status: client_1.ProductStatus.ACTIVE }, data: { status: client_1.ProductStatus.BOOKED } });
        await tx.product.update({ where: { id: intake.productId }, data: { isRetail: true, hubId: intake.hubId } });
        await (0, hub_stock_1.addStock)(tx, intake.hubId, intake.productId, r.receivedKg, { type: 'HUB_INTAKE', id: intake.id }, r.note);
        const declared = Number(intake.declaredKg);
        const lossKg = r.damagedKg > 0 ? r.damagedKg : Math.round((declared - r.receivedKg) * 100) / 100;
        if (lossKg > 0) {
            await tx.hubOsd.create({
                data: {
                    intakeId: intake.id, hubId: intake.hubId, productId: intake.productId, farmerId: intake.farmerId,
                    type: r.damagedKg > 0 ? client_1.OsdType.DAMAGED : client_1.OsdType.SHORT, totalBoxes: intake.boxCount, damagedBoxes: r.damagedBoxes || null,
                    expectedKg: declared, receivedKg: r.receivedKg, lossKg, note: r.note || null, reportedById: r.userId,
                },
            });
        }
        await this.docks.closeForIntake(tx, intake.id, 'DONE');
    }
    async reject(user, id, dto) {
        const intake = await this.prisma.hubIntake.findUnique({ where: { id }, select: { hubId: true } });
        if (!intake)
            throw new common_1.NotFoundException('Topshirish topilmadi');
        this.assertAccess(user, intake.hubId);
        await this.prisma.$transaction(async (tx) => {
            const r = await tx.hubIntake.updateMany({ where: { id, status: client_1.HubIntakeStatus.ANNOUNCED }, data: { status: client_1.HubIntakeStatus.REJECTED, note: dto.note, receivedById: user.id, receivedAt: new Date() } });
            if (r.count === 0)
                throw new common_1.ConflictException("Bu topshirish allaqachon ko'rib chiqilgan");
            await this.docks.closeForIntake(tx, id, 'CANCELLED', 'Hub topshirishni rad etdi');
        });
        return this.intakeView(id);
    }
    async stock(user, hubId) {
        if (hubId)
            this.assertAccess(user, hubId);
        const rows = await this.prisma.hubStock.findMany({
            where: { hub: this.scope(user), ...(hubId && { hubId }) }, orderBy: { updatedAt: 'desc' }, take: 200,
            include: { hub: { select: HUB_PUBLIC }, product: { select: { id: true, name: true, category: true, isRetail: true, retailPricePerKg: true, minOrderKg: true, farmer: { select: { farmName: true } } } }, movements: { orderBy: { createdAt: 'desc' }, take: 8 } },
        });
        return rows.map((s) => ({
            id: s.id, hub: s.hub, productId: s.product.id, name: s.product.name, category: s.product.category, farmName: s.product.farmer.farmName,
            isRetail: s.product.isRetail, retailPricePerKg: num(s.product.retailPricePerKg), minOrderKg: num(s.product.minOrderKg),
            weightKg: num(s.weightKg), reservedKg: num(s.reservedKg), availableKg: Number(s.weightKg) - Number(s.reservedKg),
            movements: s.movements.map((m) => ({ type: m.type, quantityKg: num(m.quantityKg), refType: m.refType, note: m.note, createdAt: m.createdAt })),
        }));
    }
    async adjust(user, stockId, dto) {
        const st = await this.prisma.hubStock.findUnique({ where: { id: stockId }, select: { hubId: true } });
        if (!st)
            throw new common_1.NotFoundException('Qoldiq topilmadi');
        this.assertAccess(user, st.hubId);
        await this.prisma.$transaction((tx) => (0, hub_stock_1.adjustStock)(tx, stockId, dto.deltaKg, dto.note));
        return (await this.stock(user, st.hubId)).find((x) => x.id === stockId);
    }
};
exports.HubService = HubService;
exports.HubService = HubService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, dock_service_1.DockService])
], HubService);
//# sourceMappingURL=hub.service.js.map