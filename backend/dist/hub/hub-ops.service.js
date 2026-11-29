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
exports.HubOpsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const hub_service_1 = require("./hub.service");
const osd_1 = require("./osd");
const num = (d) => (d === null || d === undefined ? null : Number(d));
const qrTaken = (e) => e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
let HubOpsService = class HubOpsService {
    constructor(prisma, hubs) {
        this.prisma = prisma;
        this.hubs = hubs;
    }
    async attachMasterQr(user, intakeId, dto) {
        const intake = await this.prisma.hubIntake.findUnique({ where: { id: intakeId }, select: { hubId: true, farmerId: true, status: true, masterQr: true } });
        if (!intake)
            throw new common_1.NotFoundException('Topshirish topilmadi');
        if (user.role === client_1.Role.FARMER) {
            if (!user.farmer || user.farmer.id !== intake.farmerId)
                throw new common_1.NotFoundException('Topshirish topilmadi');
        }
        else
            this.hubs.assertAccess(user, intake.hubId);
        if (intake.status !== client_1.HubIntakeStatus.ANNOUNCED)
            throw new common_1.ConflictException("QR faqat qabul qilinmagan topshirishga biriktiriladi");
        if (intake.masterQr && dto.code && dto.code !== intake.masterQr)
            throw new common_1.ConflictException(`Bu partiyaga allaqachon ${intake.masterQr} QR kodi biriktirilgan`);
        try {
            await this.prisma.hubIntake.update({
                where: { id: intakeId },
                data: { boxCount: dto.boxCount, ...(!intake.masterQr && { masterQr: dto.code ?? (0, osd_1.generateMasterQr)(), masterQrAt: new Date() }) },
            });
        }
        catch (e) {
            if (qrTaken(e))
                throw new common_1.ConflictException("Bu QR kod boshqa partiyaga biriktirilgan");
            throw e;
        }
        return this.hubs.intakeView(intakeId);
    }
    async byQr(user, rawCode) {
        const code = (0, osd_1.normalizeQr)(rawCode);
        const intake = await this.prisma.hubIntake.findUnique({ where: { masterQr: code } });
        if (!intake)
            throw new common_1.NotFoundException('Bunday Master QR topilmadi');
        this.hubs.assertAccess(user, intake.hubId);
        return intake;
    }
    async lookup(user, code) {
        const intake = await this.byQr(user, code);
        const view = await this.hubs.intakeView(intake.id);
        return { ...view, canReceive: intake.status === client_1.HubIntakeStatus.ANNOUNCED && !!intake.boxCount };
    }
    async receiveByQr(user, code, dto) {
        const intake = await this.byQr(user, code);
        if (intake.status !== client_1.HubIntakeStatus.ANNOUNCED)
            throw new common_1.ConflictException("Bu partiya allaqachon ko'rib chiqilgan");
        if (!intake.boxCount)
            throw new common_1.ConflictException("Partiyada quti soni belgilanmagan: avval Master QR'ga quti sonini kiriting");
        const damaged = dto.mode === 'PARTIAL' ? dto.damagedBoxes : 0;
        if (dto.mode === 'PARTIAL') {
            if (!damaged)
                throw new common_1.BadRequestException('Yaroqsiz qutilar sonini kiriting');
            if (damaged >= intake.boxCount)
                throw new common_1.BadRequestException(`Yaroqsiz qutilar soni ${intake.boxCount} dan kam bo'lsin. Hammasi yaroqsiz bo'lsa topshirishni rad eting`);
        }
        else if (dto.damagedBoxes)
            throw new common_1.BadRequestException("To'liq qabulda yaroqsiz qutilar bo'lmaydi: «Qisman ziyon» ni tanlang");
        const split = (0, osd_1.osdSplit)(Number(intake.declaredKg), intake.boxCount, damaged ?? 0);
        await this.prisma.$transaction((tx) => this.hubs.finishIntake(tx, intake, { receivedKg: split.receivedKg, damagedKg: split.damagedKg, damagedBoxes: damaged ?? 0, note: dto.note, userId: user.id }));
        return this.hubs.intakeView(intake.id);
    }
    async osdReport(user, q) {
        if (q.hubId)
            this.hubs.assertAccess(user, q.hubId);
        const where = {
            hub: this.hubs.scope(user), ...(q.hubId && { hubId: q.hubId }),
            ...((q.from || q.to) && { createdAt: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) } }),
        };
        const limit = q.limit ?? 20, page = q.page ?? 1;
        const [total, agg, byType, rows] = await Promise.all([
            this.prisma.hubOsd.count({ where }),
            this.prisma.hubOsd.aggregate({ where, _sum: { lossKg: true, damagedBoxes: true, expectedKg: true } }),
            this.prisma.hubOsd.groupBy({ by: ['type'], where, _count: true, _sum: { lossKg: true } }),
            this.prisma.hubOsd.findMany({
                where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
                include: {
                    hub: { select: { name: true } },
                    intake: { select: { masterQr: true, boxCount: true, product: { select: { name: true, farmer: { select: { farmName: true } } } }, receivedBy: { select: { fullName: true } } } },
                    localOrder: { select: { product: { select: { name: true, farmer: { select: { farmName: true } } } } } },
                },
            }),
        ]);
        const lossKg = num(agg._sum.lossKg) ?? 0, expectedKg = num(agg._sum.expectedKg) ?? 0;
        return {
            summary: {
                count: total, lossKg, damagedBoxes: agg._sum.damagedBoxes ?? 0, expectedKg, lossPercent: expectedKg ? Math.round((lossKg / expectedKg) * 1000) / 10 : 0,
                byType: Object.fromEntries(byType.map((t) => [t.type, { count: t._count, lossKg: num(t._sum.lossKg) ?? 0 }])),
            },
            items: rows.map((r) => {
                const product = (r.intake ?? r.localOrder).product;
                return {
                    id: r.id, intakeId: r.intakeId, localOrderId: r.localOrderId, source: r.intakeId ? 'INTAKE' : 'ORDER', type: r.type, createdAt: r.createdAt, hub: r.hub.name, masterQr: r.intake?.masterQr ?? null,
                    productName: product.name, farmName: product.farmer.farmName, totalBoxes: r.totalBoxes, damagedBoxes: r.damagedBoxes,
                    expectedKg: num(r.expectedKg), receivedKg: num(r.receivedKg), lossKg: num(r.lossKg), refundAmount: num(r.refundAmount), note: r.note, reportedBy: r.intake?.receivedBy?.fullName ?? null,
                };
            }),
            total, page, pages: Math.max(1, Math.ceil(total / limit)),
        };
    }
    async packagingQueue(user, hubId) {
        if (hubId)
            this.hubs.assertAccess(user, hubId);
        const rows = await this.prisma.hubIntake.findMany({
            where: { usePackaging: true, packagingStatus: client_1.PackagingStatus.PENDING, status: { in: [client_1.HubIntakeStatus.ANNOUNCED, client_1.HubIntakeStatus.RECEIVED] }, hub: this.hubs.scope(user), ...(hubId && { hubId }) },
            orderBy: [{ status: 'desc' }, { createdAt: 'asc' }], take: 200, select: { id: true },
        });
        return Promise.all(rows.map((r) => this.hubs.intakeView(r.id)));
    }
    async markPackaged(user, id) {
        const intake = await this.prisma.hubIntake.findUnique({ where: { id }, select: { hubId: true } });
        if (!intake)
            throw new common_1.NotFoundException('Topshirish topilmadi');
        this.hubs.assertAccess(user, intake.hubId);
        const r = await this.prisma.hubIntake.updateMany({
            where: { id, usePackaging: true, packagingStatus: client_1.PackagingStatus.PENDING, status: client_1.HubIntakeStatus.RECEIVED },
            data: { packagingStatus: client_1.PackagingStatus.DONE, packagedAt: new Date(), packagedById: user.id },
        });
        if (r.count === 0)
            throw new common_1.ConflictException("Qadoqlash faqat qabul qilingan va qadoqlash kutilayotgan yuk uchun belgilanadi");
        return this.hubs.intakeView(id);
    }
};
exports.HubOpsService = HubOpsService;
exports.HubOpsService = HubOpsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, hub_service_1.HubService])
], HubOpsService);
//# sourceMappingURL=hub-ops.service.js.map