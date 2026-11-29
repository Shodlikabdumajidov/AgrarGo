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
exports.SafetyService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const EBOL_INCLUDE = {
    driver: { select: { plateNumber: true, vehicleType: true, user: { select: { fullName: true, phone: true } } } },
    farmer: { select: { farmName: true, user: { select: { fullName: true, phone: true } } } },
    shipment: { select: { id: true, cargoName: true, weightKg: true, originRegion: true, destRegion: true, status: true } },
    localOrder: { select: { id: true, quantityKg: true, status: true, product: { select: { name: true } } } },
};
const startOfTashkentDay = () => {
    const d = new Date(Date.now() + 5 * 3600_000);
    d.setUTCHours(0, 0, 0, 0);
    return new Date(d.getTime() - 5 * 3600_000);
};
let SafetyService = class SafetyService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async summary() {
        const [pendingUsers, signedTotal, signedToday] = await Promise.all([
            this.prisma.user.count({ where: { kycStatus: client_1.KycStatus.PENDING } }),
            this.prisma.eBolContract.count({ where: { status: 'SIGNED' } }),
            this.prisma.eBolContract.count({ where: { status: 'SIGNED', signedAt: { gte: startOfTashkentDay() } } }),
        ]);
        return { pendingUsers, signedTotal, signedToday };
    }
    async listEbol(q) {
        const where = {
            ...(q.status && { status: q.status }),
            ...(q.kind === 'SHIPMENT' && { shipmentId: { not: null } }),
            ...(q.kind === 'LOCAL' && { localOrderId: { not: null } }),
        };
        const limit = q.limit ?? 20;
        const page = q.page ?? 1;
        const [total, rows] = await Promise.all([
            this.prisma.eBolContract.count({ where }),
            this.prisma.eBolContract.findMany({ where, orderBy: [{ signedAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit, include: EBOL_INCLUDE }),
        ]);
        return { items: rows.map((r) => this.view(r)), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
    }
    async getEbol(id) {
        const r = await this.prisma.eBolContract.findUnique({ where: { id }, include: EBOL_INCLUDE });
        if (!r)
            throw new common_1.NotFoundException('Shartnoma topilmadi');
        return this.view(r);
    }
    view(r) {
        const shipment = r.shipment;
        const local = r.localOrder;
        return {
            id: r.id,
            status: r.status,
            signedAt: r.signedAt,
            kind: shipment ? 'SHIPMENT' : 'LOCAL',
            shipmentId: r.shipmentId,
            localOrderId: r.localOrderId,
            orderStatus: shipment?.status ?? local?.status ?? null,
            cargo: shipment
                ? { name: shipment.cargoName, weightKg: Number(shipment.weightKg), route: `${shipment.originRegion} → ${shipment.destRegion}` }
                : local ? { name: local.product.name, weightKg: Number(local.quantityKg), route: null } : null,
            driver: { id: r.driverId, fullName: r.driver.user.fullName, phone: r.driver.user.phone, plateNumber: r.driver.plateNumber },
            farmer: { id: r.farmerId, farmName: r.farmer.farmName, fullName: r.farmer.user.fullName, phone: r.farmer.user.phone },
            contractHash: r.contractHash,
        };
    }
};
exports.SafetyService = SafetyService;
exports.SafetyService = SafetyService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SafetyService);
//# sourceMappingURL=safety.service.js.map