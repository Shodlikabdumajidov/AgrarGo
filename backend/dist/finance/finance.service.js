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
exports.FinanceService = void 0;
const staged_totals_1 = require("../deal/staged-totals");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const money_tx_1 = require("../payment/money-tx");
const payment_service_1 = require("../payment/payment.service");
const prisma_service_1 = require("../prisma/prisma.service");
const num = (d) => (d === null || d === undefined ? 0 : Number(d));
const TOTAL_SQL = client_1.Prisma.sql `(p."amount" + p."deliveryFee" + p."serviceFee" + p."hubFee" - p."cashbackUsed")`;
const KIND_SQL = client_1.Prisma.sql `(CASE WHEN p."bookingId" IS NOT NULL THEN 'BOOKING' WHEN p."warehouseOrderId" IS NOT NULL THEN 'WAREHOUSE' ELSE 'LOCAL' END)`;
const LIST_INCLUDE = {
    booking: { select: { id: true, market: { select: { companyName: true } }, product: { select: { name: true, farmer: { select: { farmName: true } } } }, shipment: { select: { status: true } } } },
    warehouseOrder: { select: { id: true, market: { select: { companyName: true } }, item: { select: { name: true, farmer: { select: { farmName: true } } } }, shipment: { select: { status: true } } } },
    localOrder: { select: { id: true, status: true, consumer: { select: { user: { select: { fullName: true } } } }, product: { select: { name: true, farmer: { select: { farmName: true } } } } } },
    _count: { select: { adjustments: true } },
};
let FinanceService = class FinanceService {
    constructor(prisma, payments) {
        this.prisma = prisma;
        this.payments = payments;
    }
    range(q, col) {
        const c = client_1.Prisma.raw(col);
        return client_1.Prisma.sql `${q.from ? client_1.Prisma.sql `AND ${c} >= ${new Date(q.from)}` : client_1.Prisma.empty} ${q.to ? client_1.Prisma.sql `AND ${c} <= ${new Date(q.to)}` : client_1.Prisma.empty}`;
    }
    async summary(q) {
        const [escrow, profit, packaging, adj, cb, cbBalance] = await Promise.all([
            this.prisma.$queryRaw(client_1.Prisma.sql `
        SELECT p."status", ${KIND_SQL} AS kind, count(*) AS c, COALESCE(sum(${TOTAL_SQL}), 0) AS total, COALESCE(sum(p."refundedAmount"), 0) AS refunded
        FROM "Payment" p WHERE true ${this.range(q, 'p."createdAt"')} GROUP BY 1, 2`),
            this.prisma.$queryRaw(client_1.Prisma.sql `
        SELECT COALESCE(sum(p."serviceFee"), 0) AS commission, COALESCE(sum(p."cashbackUsed"), 0) AS cashback, COALESCE(sum(p."feeAmount"), 0) AS warehouse, COALESCE(sum(p."hubFee"), 0) AS hub, count(*) AS c
        FROM "Payment" p WHERE p."status" = 'RELEASED' ${this.range(q, 'p."releasedAt"')}`),
            this.prisma.$queryRaw(client_1.Prisma.sql `
        SELECT COALESCE(sum(a."transferAmount"), 0) AS s, count(*) AS c FROM "PaymentAdjustment" a WHERE a."kind" = 'PACKAGING' ${this.range(q, 'a."createdAt"')}`),
            this.prisma.$queryRaw(client_1.Prisma.sql `
        SELECT a."kind", count(*) AS c, COALESCE(sum(a."refundAmount"), 0) AS refund, COALESCE(sum(a."goodsAmount"), 0) AS goods
        FROM "PaymentAdjustment" a WHERE a."kind" <> 'PACKAGING' ${this.range(q, 'a."createdAt"')} GROUP BY 1`),
            this.prisma.$queryRaw(client_1.Prisma.sql `
        SELECT t."type", COALESCE(sum(t."amount"), 0) AS s, count(*) AS c FROM "CashbackTransaction" t WHERE true ${this.range(q, 't."createdAt"')} GROUP BY 1`),
            this.prisma.user.aggregate({ _sum: { cashbackBalance: true } }),
        ]);
        const stg = await (0, staged_totals_1.stagedTurnover)(this.prisma, { from: q.from ? new Date(q.from) : undefined, to: q.to ? new Date(q.to) : undefined });
        const lg = await this.prisma.$queryRaw(client_1.Prisma.sql `
      SELECT COALESCE(sum(p."amount"), 0) AS product, COALESCE(sum(p."deliveryFee"), 0) AS delivery, COALESCE(sum(p."serviceFee"), 0) AS service
      FROM "Payment" p WHERE p."status" IN ('HELD', 'RELEASED') ${this.range(q, 'p."createdAt"')}`);
        const byStatus = {};
        const byKind = {};
        for (const r of escrow) {
            const b = (byStatus[r.status] ??= { count: 0, amount: 0, refunded: 0 });
            b.count += Number(r.c);
            b.amount += num(r.total);
            b.refunded += num(r.refunded);
            if (r.status === client_1.PaymentStatus.HELD) {
                const k = (byKind[r.kind] ??= { count: 0, amount: 0 });
                k.count += Number(r.c);
                k.amount += num(r.total);
            }
        }
        const pr = profit[0];
        const commissionGross = num(pr.commission), cashbackCovered = num(pr.cashback);
        const commissionNet = commissionGross - cashbackCovered;
        const warehouseFee = num(pr.warehouse), packagingFee = num(packaging[0].s);
        const cbBy = Object.fromEntries(cb.map((x) => [x.type, { amount: num(x.s), count: Number(x.c) }]));
        return {
            volume: {
                legacy: num(lg[0].product), staged: num(stg.total), total: num(lg[0].product) + num(stg.total),
                deliveryTotal: num(lg[0].delivery) + num(stg.deliveryTotal), serviceFeeTotal: num(lg[0].service) + num(stg.serviceFeeTotal),
            },
            staged: { depositApproved: num(stg.deposit), finalApproved: num(stg.final), total: num(stg.total), deliveryTotal: num(stg.deliveryTotal), serviceFeeTotal: num(stg.serviceFeeTotal), hubFeeTotal: num(stg.hubFeeTotal), grossPaid: num(stg.grossPaid), deals: stg.deals },
            escrow: { byStatus, heldByKind: byKind, partialRefunds: Object.values(byStatus).reduce((a, x) => a + x.refunded, 0) },
            profit: {
                releasedPayments: Number(pr.c), commissionGross, cashbackCovered, commissionNet, warehouseFee, packagingFee, packagingCount: Number(packaging[0].c),
                hubFees: num(pr.hub), total: commissionNet + warehouseFee + packagingFee,
            },
            disputes: {
                refunded: adj.reduce((a, x) => a + num(x.refund), 0), count: adj.reduce((a, x) => a + Number(x.c), 0),
                byKind: Object.fromEntries(adj.map((x) => [x.kind, { count: Number(x.c), refund: num(x.refund), goods: num(x.goods) }])),
            },
            cashback: {
                earned: cbBy.EARNED?.amount ?? 0, spent: cbBy.SPENT?.amount ?? 0, restored: cbBy.REFUNDED?.amount ?? 0,
                turnover: (cbBy.EARNED?.amount ?? 0) + (cbBy.SPENT?.amount ?? 0), outstanding: num(cbBalance._sum.cashbackBalance),
                earnedCount: cbBy.EARNED?.count ?? 0, spentCount: cbBy.SPENT?.count ?? 0,
            },
        };
    }
    async cashbackMonthly() {
        const rows = await this.prisma.$queryRaw `
      SELECT to_char(date_trunc('month', t."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Tashkent'), 'YYYY-MM') AS m, t."type", COALESCE(sum(t."amount"), 0) AS s
      FROM "CashbackTransaction" t WHERE t."createdAt" >= now() - interval '6 months' GROUP BY 1, 2 ORDER BY 1`;
        const months = [...new Set(rows.map((r) => r.m))];
        return months.map((m) => ({ month: m, earned: num(rows.find((r) => r.m === m && r.type === 'EARNED')?.s), spent: num(rows.find((r) => r.m === m && r.type === 'SPENT')?.s), restored: num(rows.find((r) => r.m === m && r.type === 'REFUNDED')?.s) }));
    }
    async escrow(q) {
        const where = {
            ...(q.status && { status: q.status }),
            ...(q.kind === 'BOOKING' && { bookingId: { not: null } }),
            ...(q.kind === 'WAREHOUSE' && { warehouseOrderId: { not: null } }),
            ...(q.kind === 'LOCAL' && { localOrderId: { not: null } }),
            ...((q.from || q.to) && { createdAt: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) } }),
        };
        const limit = q.limit ?? 20, page = q.page ?? 1;
        const [total, rows] = await Promise.all([
            this.prisma.payment.count({ where }),
            this.prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit, include: LIST_INCLUDE }),
        ]);
        return { items: rows.map((r) => this.row(r)), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
    }
    kindOf(r) { return r.bookingId ? 'BOOKING' : r.warehouseOrderId ? 'WAREHOUSE' : 'LOCAL'; }
    row(r) {
        const kind = this.kindOf(r);
        const party = r.booking ? { buyer: r.booking.market.companyName, farm: r.booking.product.farmer.farmName, product: r.booking.product.name, ref: r.booking.id }
            : r.warehouseOrder ? { buyer: r.warehouseOrder.market.companyName, farm: r.warehouseOrder.item.farmer.farmName, product: r.warehouseOrder.item.name, ref: r.warehouseOrder.id }
                : { buyer: r.localOrder.consumer.user.fullName, farm: r.localOrder.product.farmer.farmName, product: r.localOrder.product.name, ref: r.localOrder.id };
        const total = r.amount.add(r.deliveryFee).add(r.serviceFee).add(r.hubFee).sub(r.cashbackUsed);
        const held = r.status === client_1.PaymentStatus.HELD;
        return {
            id: r.id, kind, status: r.status, ...party, total: num(total), amount: num(r.amount), deliveryFee: num(r.deliveryFee), serviceFee: num(r.serviceFee), hubFee: num(r.hubFee),
            cashbackUsed: num(r.cashbackUsed), refundedAmount: num(r.refundedAmount), adjustments: r._count.adjustments,
            heldAt: r.heldAt, releasedAt: r.releasedAt, refundedAt: r.refundedAt, createdAt: r.createdAt,
            resolve: held ? (kind === 'BOOKING' ? ['DAMAGE', 'PERCENT', 'RELEASE', 'REFUND'] : kind === 'WAREHOUSE' ? ['DAMAGE', 'PERCENT'] : []) : [],
        };
    }
    async paymentDetail(id) {
        const r = await this.prisma.payment.findUnique({
            where: { id }, include: { ...LIST_INCLUDE, events: { orderBy: { createdAt: 'asc' } }, splits: true, adjustments: { orderBy: { seq: 'asc' } } },
        });
        if (!r)
            throw new common_1.NotFoundException("To'lov topilmadi");
        return {
            ...this.row(r),
            events: r.events.map((e) => ({ status: e.status, actor: e.actor, note: e.note, createdAt: e.createdAt })),
            splits: r.splits.map((s) => ({ party: s.party, amount: num(s.amount), status: s.status })),
            adjustmentList: r.adjustments.map((a) => this.adjView(a)),
        };
    }
    adjView(a) {
        return {
            id: a.id, paymentId: a.paymentId, seq: a.seq, kind: a.kind, intakeId: a.intakeId, totalBoxes: a.totalBoxes, damagedBoxes: a.damagedBoxes, goodsAmount: num(a.goodsAmount), deliveryAmount: num(a.deliveryAmount),
            serviceAmount: num(a.serviceAmount), refundAmount: num(a.refundAmount), transferAmount: num(a.transferAmount), actor: a.actor, note: a.note, createdAt: a.createdAt,
        };
    }
    async adjustments(q) {
        const where = {
            ...(q.kind && { kind: q.kind }),
            ...((q.from || q.to) && { createdAt: { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lte: new Date(q.to) }) } }),
        };
        const limit = q.limit ?? 20, page = q.page ?? 1;
        const [total, rows] = await Promise.all([
            this.prisma.paymentAdjustment.count({ where }),
            this.prisma.paymentAdjustment.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
        ]);
        return { items: rows.map((a) => this.adjView(a)), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
    }
    async resolve(actor, paymentId, dto) {
        const p = await this.prisma.payment.findUnique({
            where: { id: paymentId },
            select: { id: true, status: true, bookingId: true, warehouseOrderId: true, localOrderId: true, booking: { select: { id: true, shipment: { select: { status: true } } } }, warehouseOrder: { select: { shipment: { select: { status: true } } } } },
        });
        if (!p)
            throw new common_1.NotFoundException("To'lov topilmadi");
        if (p.status !== client_1.PaymentStatus.HELD)
            throw new common_1.ConflictException("Faqat escrow'dagi (HELD) to'lovga qaror chiqariladi");
        if (p.localOrderId)
            throw new common_1.ConflictException("Chakana buyurtma ziyonini Hub xodimi qadoqlash bosqichida qayd etadi (ombor qoldig'i ham shunga bog'liq)");
        const admin = { id: actor.id, role: client_1.Role.ADMIN };
        if (dto.action === 'RELEASE' || dto.action === 'REFUND') {
            if (!p.booking)
                throw new common_1.ConflictException("Bu amal faqat bron to'lovlari uchun; ombor buyurtmasi to'lovi buyurtma orqali yopiladi");
            return dto.action === 'RELEASE' ? this.payments.release(admin, p.booking.id) : this.payments.refund(admin, p.booking.id, dto.reason);
        }
        let damaged, total;
        if (dto.action === 'DAMAGE') {
            if (!dto.damagedBoxes || !dto.totalBoxes)
                throw new common_1.BadRequestException('Yaroqsiz va jami qutilar sonini kiriting');
            damaged = dto.damagedBoxes;
            total = dto.totalBoxes;
        }
        else {
            if (!dto.percent)
                throw new common_1.BadRequestException('Qaytariladigan foizni kiriting (1-99)');
            damaged = dto.percent;
            total = 100;
        }
        const shipStatus = (p.booking?.shipment ?? p.warehouseOrder?.shipment)?.status;
        const policy = dto.deliveryPolicy ?? (shipStatus === client_1.ShipmentStatus.IN_TRANSIT || shipStatus === client_1.ShipmentStatus.DELIVERED ? 'KEEP' : 'PRORATE');
        await (0, money_tx_1.moneyTx)(this.prisma, (tx) => this.payments.adjustForDamage(tx, paymentId, {
            damagedBoxes: damaged, totalBoxes: total, deliveryPolicy: policy, actor: 'ADMIN', actorUserId: actor.id, kind: client_1.AdjustmentKind.DISPUTE,
            note: `${dto.action === 'PERCENT' ? `Nizo: mahsulot summasining ${dto.percent}% qaytarildi` : 'Nizo: ziyon'}. ${dto.reason}`,
        }), { serializable: true });
        return this.paymentDetail(paymentId);
    }
    async reconcile() {
        const [splits, status, refunds, packaging] = await Promise.all([
            this.prisma.$queryRaw(client_1.Prisma.sql `
        SELECT p.id, ${TOTAL_SQL} AS total, COALESCE(sum(s."amount"), 0) AS sp FROM "Payment" p LEFT JOIN "PaymentSplit" s ON s."paymentId" = p.id
        WHERE p."localOrderId" IS NOT NULL AND p."status" IN ('HELD', 'RELEASED') GROUP BY p.id HAVING ${TOTAL_SQL} <> COALESCE(sum(s."amount"), 0)`),
            this.prisma.$queryRaw `
        SELECT p.id, p."status", s."status" AS ss FROM "Payment" p JOIN "PaymentSplit" s ON s."paymentId" = p.id
        WHERE (p."status" = 'HELD' AND s."status" <> 'HELD') OR (p."status" = 'RELEASED' AND s."status" <> 'PAID') OR (p."status" = 'REFUNDED' AND s."status" <> 'REFUNDED')
        GROUP BY p.id, p."status", s."status"`,
            this.prisma.$queryRaw `
        SELECT p.id, p."refundedAmount" AS refunded, COALESCE(sum(a."refundAmount"), 0) AS logged FROM "Payment" p LEFT JOIN "PaymentAdjustment" a ON a."paymentId" = p.id AND a."kind" <> 'PACKAGING'
        WHERE p."status" IN ('HELD', 'RELEASED') GROUP BY p.id HAVING p."refundedAmount" <> COALESCE(sum(a."refundAmount"), 0)`,
            this.prisma.$queryRaw `
        SELECT i.id, i."packagingPaid" AS paid, COALESCE(sum(a."transferAmount"), 0) AS logged FROM "HubIntake" i LEFT JOIN "PaymentAdjustment" a ON a."intakeId" = i.id AND a."kind" = 'PACKAGING'
        WHERE i."usePackaging" = true GROUP BY i.id HAVING i."packagingPaid" <> COALESCE(sum(a."transferAmount"), 0)`,
        ]);
        const issues = [
            ...splits.map((r) => ({ type: 'SPLIT_SUM', paymentId: r.id, detail: `Ulushlar yig'indisi ${num(r.sp)} ≠ jami ${num(r.total)}` })),
            ...status.map((r) => ({ type: 'STATUS_MISMATCH', paymentId: r.id, detail: `To'lov ${r.status}, ulush ${r.ss}` })),
            ...refunds.map((r) => ({ type: 'REFUND_LOG', paymentId: r.id, detail: `Qaytarilgan ${num(r.refunded)} ≠ jurnal ${num(r.logged)}` })),
            ...packaging.map((r) => ({ type: 'PACKAGING_LOG', paymentId: null, detail: `Topshirish ${r.id}: ushlangan ${num(r.paid)} ≠ jurnal ${num(r.logged)}` })),
        ];
        return { ok: issues.length === 0, checkedAt: new Date(), issues };
    }
};
exports.FinanceService = FinanceService;
exports.FinanceService = FinanceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, payment_service_1.PaymentService])
], FinanceService);
//# sourceMappingURL=finance.service.js.map