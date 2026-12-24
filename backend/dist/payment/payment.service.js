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
exports.PaymentService = void 0;
const log_1 = require("../common/log");
const cashback_service_1 = require("../cashback/cashback.service");
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const local_pricing_1 = require("../local/local-pricing");
const deal_cancel_1 = require("../deal/deal-cancel");
const stock_1 = require("../booking/stock");
const payment_factory_1 = require("./payment.factory");
const app_env_module_1 = require("../config/app-env.module");
const notification_service_1 = require("../telegram/notification.service");
const prisma_service_1 = require("../prisma/prisma.service");
const pricing_service_1 = require("../pricing/pricing.service");
const pricing_1 = require("../pricing/pricing");
const payment_policy_1 = require("./payment.policy");
const payment_provider_1 = require("./provider/payment-provider");
const escrow_math_1 = require("./escrow-math");
const money_tx_1 = require("./money-tx");
const pre_harvest_1 = require("../pre-harvest/pre-harvest");
const escrow_math_2 = require("./escrow-math");
const agent_notify_service_1 = require("../agent/agent-notify.service");
const PAYMENT_INCLUDE = {
    events: { orderBy: { createdAt: client_1.Prisma.SortOrder.asc } },
    booking: {
        select: {
            id: true,
            marketId: true,
            quantityKg: true,
            pricePerKg: true,
            status: true,
            productId: true,
            product: { select: { name: true, category: true, farmerId: true, createdByAgentId: true, managedFarmerId: true, agentCommissionRate: true, managedFarmer: { select: { payoutCardOrPhone: true } }, farmer: { select: { farmName: true, region: true, userId: true } } } },
            market: { select: { companyName: true, region: true } },
            shipment: { select: { id: true, status: true, deliveredAt: true, driverId: true } },
        },
    },
    splits: { orderBy: { party: client_1.Prisma.SortOrder.asc } },
    localOrder: {
        select: {
            id: true, status: true, consumerId: true, farmerId: true, hubId: true, courierId: true, quantityKg: true, pricePerKg: true, deliveredAt: true,
            product: { select: { name: true, category: true, farmer: { select: { farmName: true, region: true } } } },
            hub: { select: { name: true, region: true } },
            consumer: { select: { user: { select: { fullName: true } } } },
        },
    },
    warehouseOrder: {
        select: {
            id: true,
            status: true,
            marketId: true,
            quantityKg: true,
            pricePerKg: true,
            item: { select: { name: true, category: true, farmerId: true, farmer: { select: { farmName: true, region: true } } } },
            market: { select: { companyName: true, region: true } },
            shipment: { select: { id: true, status: true, deliveredAt: true, driverId: true } },
        },
    },
};
const logger = new common_1.Logger('Payments');
let PaymentService = class PaymentService {
    constructor(prisma, provider, env, notify, pricing, cashback, agentNotify) {
        this.prisma = prisma;
        this.provider = provider;
        this.env = env;
        this.notify = notify;
        this.pricing = pricing;
        this.cashback = cashback;
        this.agentNotify = agentNotify;
    }
    total(row) {
        return row.amount.add(row.deliveryFee).add(row.serviceFee).add(row.hubFee).sub(row.cashbackUsed ?? 0);
    }
    async holdForLocalOrder(tx, order, q, cb = null) {
        const cashbackUsed = cb?.amount ?? new client_1.Prisma.Decimal(0);
        if (cb && cashbackUsed.gt(0))
            await this.cashback.spend(tx, cb.userId, cashbackUsed, { type: 'LOCAL_ORDER', id: order.id }, 'Platforma xizmat haqi keshbek bilan qoplandi');
        const payment = await tx.payment.create({
            data: {
                localOrderId: order.id, amount: q.productAmount, hubFee: q.hubFee, deliveryFee: q.courierFee, serviceFee: q.serviceFee, cashbackUsed,
                distanceKm: 0, currency: 'UZS', status: client_1.PaymentStatus.HELD, heldAt: new Date(), provider: this.provider.name,
            },
        });
        const res = await this.callProvider("Mablag' yechilmadi", () => this.provider.charge({ paymentId: payment.id, amount: q.total.sub(cashbackUsed).toFixed(2), currency: payment.currency }));
        await tx.payment.update({ where: { id: payment.id }, data: { providerRef: res.ref } });
        const partyId = { FARMER: order.farmerId, HUB: order.hubId, COURIER: null, PLATFORM: null };
        await tx.paymentSplit.createMany({ data: (0, local_pricing_1.localSplits)(q, cashbackUsed).map((x) => ({ paymentId: payment.id, party: x.party, partyId: partyId[x.party], amount: x.amount, status: client_1.SplitStatus.HELD })) });
        await this.event(tx, payment.id, client_1.PaymentStatus.HELD, 'CONSUMER', `Mablag' escrow'ga o'tkazildi: jami ${q.total.toFixed(2)}${cashbackUsed.gt(0) ? `, keshbek ${cashbackUsed.toFixed(2)}, to'landi ${q.total.sub(cashbackUsed).toFixed(2)}` : ''} (${res.ref})`);
        return payment;
    }
    async holdForCheckout(tx, checkoutId, lines, buyerUserId) {
        const total = lines.reduce((a, l) => a.add(l.q.total).sub(l.cashback ?? 0), new client_1.Prisma.Decimal(0));
        const ids = [];
        for (const { order, q, cashback } of lines) {
            const cb = cashback ?? new client_1.Prisma.Decimal(0);
            if (cb.gt(0) && buyerUserId)
                await this.cashback.spend(tx, buyerUserId, cb, { type: 'LOCAL_ORDER', id: order.id }, 'Platforma xizmat haqi keshbek bilan qoplandi');
            const payment = await tx.payment.create({
                data: { localOrderId: order.id, cashbackUsed: cb, amount: q.productAmount, hubFee: q.hubFee, deliveryFee: q.courierFee, serviceFee: q.serviceFee, distanceKm: 0, currency: 'UZS', status: client_1.PaymentStatus.HELD, heldAt: new Date(), provider: this.provider.name },
            });
            const partyId = { FARMER: order.farmerId, HUB: order.hubId, COURIER: null, PLATFORM: null };
            await tx.paymentSplit.createMany({ data: (0, local_pricing_1.localSplits)(q, cb).map((x) => ({ paymentId: payment.id, party: x.party, partyId: partyId[x.party], amount: x.amount, status: client_1.SplitStatus.HELD })) });
            ids.push(payment.id);
        }
        const res = await this.callProvider("Mablag' yechilmadi", () => this.provider.charge({ paymentId: checkoutId, amount: total.toFixed(2), currency: 'UZS' }));
        await tx.payment.updateMany({ where: { id: { in: ids } }, data: { providerRef: res.ref } });
        await tx.localCheckout.update({ where: { id: checkoutId }, data: { providerRef: res.ref } });
        for (const id of ids)
            await this.event(tx, id, client_1.PaymentStatus.HELD, 'CONSUMER', `Savat to'lovi: umumiy ${total.toFixed(2)} (${res.ref}), shu buyurtma ulushi escrow'ga o'tkazildi`);
        return { total, paymentIds: ids, ref: res.ref };
    }
    async releaseForLocalOrder(tx, orderId, actor, courierId) {
        await tx.$queryRaw `SELECT id FROM "Payment" WHERE "localOrderId" = ${orderId} FOR UPDATE`;
        const row = await tx.payment.findUnique({ where: { localOrderId: orderId }, include: { splits: true } });
        if (!row)
            throw new common_1.NotFoundException("Buyurtma to'lovi topilmadi");
        const claimed = await tx.payment.updateMany({ where: { id: row.id, status: client_1.PaymentStatus.HELD }, data: { status: client_1.PaymentStatus.RELEASED, releasedAt: new Date() } });
        if (claimed.count === 0)
            throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
        await this.cashback.earnForPayment(tx, row.id);
        const amounts = new Map(row.splits.map((sp) => [sp.id, sp.amount]));
        const farmerSplit = row.splits.find((x) => x.party === 'FARMER'), hubSplit = row.splits.find((x) => x.party === 'HUB');
        const lo = await tx.localOrder.findUnique({ where: { id: orderId }, select: { farmerId: true, hubId: true } });
        let packaging = new client_1.Prisma.Decimal(0);
        if (farmerSplit && hubSplit && lo) {
            packaging = await this.settlePackaging(tx, row.id, lo.farmerId, lo.hubId, farmerSplit.amount, actor);
            if (packaging.gt(0)) {
                amounts.set(farmerSplit.id, farmerSplit.amount.sub(packaging));
                amounts.set(hubSplit.id, hubSplit.amount.add(packaging));
            }
        }
        const refs = [];
        for (const sp of row.splits) {
            const amount = amounts.get(sp.id);
            let ref = 'PLATFORM-INCOME';
            if (sp.party !== 'PLATFORM' && amount.gt(0)) {
                const res = await this.callProvider(`Mablag' ${sp.party} ulushiga o'tkazilmadi`, () => this.provider.payout({ paymentId: `${row.id}:${sp.party.toLowerCase()}`, amount: amount.toFixed(2), currency: row.currency }));
                ref = res.ref;
            }
            else if (sp.party !== 'PLATFORM')
                ref = null;
            await tx.paymentSplit.update({ where: { id: sp.id }, data: { status: client_1.SplitStatus.PAID, ref, settledAt: new Date(), ...(!amount.eq(sp.amount) && { amount }), ...(sp.party === 'COURIER' && { partyId: courierId }) } });
            refs.push(`${sp.party}=${amount.toFixed(2)}`);
        }
        await this.event(tx, row.id, client_1.PaymentStatus.RELEASED, actor, `Escrow taqsimlandi: ${refs.join(', ')}` + (packaging.gt(0) ? `; qadoqlash haqi ${packaging.toFixed(2)} fermer ulushidan Hub'ga o'tkazildi` : ''));
        return row.id;
    }
    async nextSeq(tx, paymentId) {
        const a = await tx.paymentAdjustment.aggregate({ where: { paymentId }, _max: { seq: true } });
        return (a._max.seq ?? 0) + 1;
    }
    async settlePackaging(tx, paymentId, farmerId, hubId, farmerShare, actor) {
        const dues = await tx.$queryRaw `
      SELECT id, ("packagingFee" - "packagingPaid") AS due FROM "HubIntake"
      WHERE "farmerId" = ${farmerId} AND "hubId" = ${hubId} AND "usePackaging" = true AND "packagingStatus" = 'DONE' AND "packagingFee" > "packagingPaid"
      ORDER BY "packagedAt" ASC, id ASC FOR UPDATE`;
        const plan = (0, escrow_math_1.packagingDeductions)(farmerShare, dues);
        let seq = await this.nextSeq(tx, paymentId);
        for (const it of plan.items) {
            await tx.hubIntake.update({ where: { id: it.id }, data: { packagingPaid: { increment: it.take } } });
            await tx.paymentAdjustment.create({ data: { paymentId, seq: seq++, kind: client_1.AdjustmentKind.PACKAGING, intakeId: it.id, transferAmount: it.take, actor, note: "Qadoqlash xizmati haqi fermer ulushidan Hub ulushiga o'tkazildi" } });
        }
        return plan.total;
    }
    async adjustForDamage(tx, paymentId, p) {
        await tx.$queryRaw `SELECT id FROM "Payment" WHERE id = ${paymentId} FOR UPDATE`;
        const row = await tx.payment.findUnique({ where: { id: paymentId }, include: { splits: true } });
        if (!row)
            throw new common_1.NotFoundException("To'lov topilmadi");
        if (row.status !== client_1.PaymentStatus.HELD)
            throw new common_1.ConflictException("Faqat escrow'dagi (HELD) to'lov qayta hisoblanadi");
        let calc;
        try {
            calc = (0, escrow_math_1.damageRefund)({ amount: row.amount, deliveryFee: row.deliveryFee, serviceFee: row.serviceFee, feeAmount: row.feeAmount, cashbackUsed: row.cashbackUsed, isLocal: !!row.localOrderId }, p.damagedBoxes, p.totalBoxes, p.deliveryPolicy);
        }
        catch (e) {
            throw new common_1.ConflictException(e.message);
        }
        if (calc.goods.lte(0))
            throw new common_1.ConflictException("Ziyon qiymati juda kichik: summa o'zgarmaydi");
        const seq = await this.nextSeq(tx, paymentId);
        await tx.payment.update({
            where: { id: paymentId },
            data: { amount: { decrement: calc.goods }, deliveryFee: { decrement: calc.delivery }, serviceFee: { decrement: calc.service }, feeAmount: { decrement: calc.fee }, refundedAmount: { increment: calc.refund } },
        });
        const farmerSplit = row.splits.find((x) => x.party === 'FARMER');
        if (row.localOrderId && farmerSplit)
            await tx.paymentSplit.update({ where: { id: farmerSplit.id }, data: { amount: { decrement: calc.goods } } });
        const res = await this.callProvider("Mablag' qaytarilmadi", () => this.provider.refund({ paymentId: `${paymentId}:adj:${seq}`, amount: calc.refund.toFixed(2), currency: row.currency }));
        const adj = await tx.paymentAdjustment.create({
            data: {
                paymentId, seq, kind: p.kind ?? client_1.AdjustmentKind.DAMAGE, intakeId: p.intakeId, totalBoxes: p.totalBoxes, damagedBoxes: p.damagedBoxes,
                goodsAmount: calc.goods, deliveryAmount: calc.delivery, serviceAmount: calc.service, refundAmount: calc.refund, providerRef: res.ref, actor: p.actor, actorUserId: p.actorUserId, note: p.note?.trim() || null,
            },
        });
        await this.event(tx, paymentId, client_1.PaymentStatus.HELD, p.actor, `Ziyon: ${p.totalBoxes} qutidan ${p.damagedBoxes} tasi yaroqsiz. Xaridorga ${calc.refund.toFixed(2)} qaytarildi (mahsulot ${calc.goods.toFixed(2)}${calc.delivery.gt(0) ? `, yo'l haqi ${calc.delivery.toFixed(2)}` : ''}${calc.service.gt(0) ? `, komissiya ${calc.service.toFixed(2)}` : ''}), fermer ulushi kamaydi (${res.ref})${p.note ? `. ${p.note}` : ''}`);
        return { adjustmentId: adj.id, seq, goods: calc.goods, delivery: calc.delivery, service: calc.service, refund: calc.refund };
    }
    async settlePartial(tx, bookingId, p) {
        const found = await tx.payment.findUnique({ where: { bookingId }, select: { id: true } });
        if (!found)
            throw new common_1.NotFoundException("To'lov topilmadi");
        await tx.$queryRaw `SELECT id FROM "Payment" WHERE id = ${found.id} FOR UPDATE`;
        const row = await tx.payment.findUniqueOrThrow({ where: { id: found.id }, include: PAYMENT_INCLUDE });
        if (row.status !== client_1.PaymentStatus.HELD)
            throw new common_1.ConflictException("Faqat escrow'dagi (HELD) to'lov taqsimlanadi");
        if (!p.fermerPayout.add(p.buyerRefund).eq(row.amount))
            throw new common_1.ConflictException("Taqsimot summasi escrow'dagi mahsulot summasiga teng emas (hisob-kitob to'xtatildi)");
        if (p.driverHold.lt(0) || p.driverHold.gt(row.deliveryFee))
            throw new common_1.ConflictException("Ushlanma yo'l haqidan oshib ketdi");
        const seq = await this.nextSeq(tx, row.id);
        const claimed = await tx.payment.updateMany({
            where: { id: row.id, status: client_1.PaymentStatus.HELD },
            data: { status: client_1.PaymentStatus.RELEASED, releasedAt: new Date() },
        });
        if (claimed.count === 0)
            throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
        await tx.payment.update({ where: { id: row.id }, data: { amount: p.fermerPayout, deliveryFee: { decrement: p.driverHold }, refundedAmount: { increment: p.buyerRefund } } });
        await this.cashback.earnForPayment(tx, row.id);
        const driverPay = row.deliveryFee.sub(p.driverHold);
        const cur = row.currency;
        const cut = await this.settleAgent(tx, row, p.fermerPayout, true);
        const farmerRes = p.fermerPayout.gt(0) ? await this.callProvider("Mablag' fermerga o'tkazilmadi", () => this.provider.payout({ paymentId: `${row.id}:partial:farmer`, amount: (cut ? cut.farmerNetPayout : p.fermerPayout).toFixed(2), currency: cur, ...(cut && this.destinationOf(row) && { destination: this.destinationOf(row) }) })) : null;
        const refundRes = p.buyerRefund.gt(0) ? await this.callProvider("Mablag' qaytarilmadi", () => this.provider.refund({ paymentId: `${row.id}:partial:refund`, amount: p.buyerRefund.toFixed(2), currency: cur })) : null;
        const driverRes = driverPay.gt(0) && this.bookingOf(row).shipment?.driverId ? await this.callProvider("Mablag' haydovchiga o'tkazilmadi", () => this.provider.payout({ paymentId: `${row.id}:driver`, amount: driverPay.toFixed(2), currency: cur })) : null;
        await tx.paymentAdjustment.create({ data: { paymentId: row.id, seq, kind: client_1.AdjustmentKind.PARTIAL, goodsAmount: p.buyerRefund, deliveryAmount: p.driverHold, refundAmount: p.buyerRefund, providerRef: refundRes?.ref ?? farmerRes?.ref, actor: p.actor, note: p.note?.trim() || null } });
        await this.event(tx, row.id, client_1.PaymentStatus.RELEASED, p.actor, `Qisman qabul: fermerga ${p.fermerPayout.toFixed(2)}${farmerRes ? ` (${farmerRes.ref})` : ''}, xaridorga qaytarildi ${p.buyerRefund.toFixed(2)}${refundRes ? ` (${refundRes.ref})` : ''}, haydovchiga ${driverPay.toFixed(2)}${driverRes ? ` (${driverRes.ref})` : ''}` + (p.driverHold.gt(0) ? `; yo'l haqi ushlanmasi ${p.driverHold.toFixed(2)} moderator qaroriga qadar muzlatildi` : ''));
        return { paymentId: row.id, driverPaid: driverPay };
    }
    destinationOf(row) {
        return row.booking?.product?.managedFarmer?.payoutCardOrPhone ?? undefined;
    }
    async settleAgent(tx, row, gross, partial) {
        const product = row.booking?.product;
        if (!product?.createdByAgentId)
            return null;
        const rate = product.agentCommissionRate ?? new client_1.Prisma.Decimal(escrow_math_2.AGENT_RATE_DEFAULT);
        const cut = (0, escrow_math_2.agentSplit)(gross, rate);
        if (!cut.agentPayout.add(cut.farmerNetPayout).eq(gross))
            throw new common_1.ConflictException("Agent taqsimoti fermer ulushiga teng emas (hisob-kitob to'xtatildi)");
        await tx.payment.update({ where: { id: row.id }, data: { agentId: product.createdByAgentId, managedFarmerId: product.managedFarmerId, agentCommissionAmount: cut.agentPayout, agentFarmerNet: cut.farmerNetPayout } });
        if (gross.gt(0)) {
            await tx.user.update({ where: { id: product.createdByAgentId }, data: { agentBalance: { increment: cut.agentPayout } } });
            await tx.agentEarning.create({ data: { paymentId: row.id, agentId: product.createdByAgentId, managedFarmerId: product.managedFarmerId, productName: product.name, gross, rate, commission: cut.agentPayout, farmerNet: cut.farmerNetPayout, partial } });
        }
        return cut;
    }
    async settleDriverHold(tx, bookingId, outcome, hold, actor, note) {
        const found = await tx.payment.findUnique({ where: { bookingId }, select: { id: true } });
        if (!found)
            throw new common_1.NotFoundException("To'lov topilmadi");
        await tx.$queryRaw `SELECT id FROM "Payment" WHERE id = ${found.id} FOR UPDATE`;
        const row = await tx.payment.findUniqueOrThrow({ where: { id: found.id } });
        if (row.status !== client_1.PaymentStatus.RELEASED)
            throw new common_1.ConflictException("Ushlanma faqat taqsimlangan to'lov uchun hal qilinadi");
        const seq = await this.nextSeq(tx, row.id);
        if (outcome === 'RELEASE') {
            const res = await this.callProvider("Mablag' haydovchiga o'tkazilmadi", () => this.provider.payout({ paymentId: `${row.id}:partial:hold`, amount: hold.toFixed(2), currency: row.currency }));
            await tx.payment.update({ where: { id: row.id }, data: { deliveryFee: { increment: hold } } });
            await this.event(tx, row.id, client_1.PaymentStatus.RELEASED, actor, `Haydovchi ushlanmasi (${hold.toFixed(2)}) haydovchiga o'tkazildi (${res.ref})` + (note ? `. ${note}` : ''));
            return { ref: res.ref };
        }
        const res = await this.callProvider("Mablag' qaytarilmadi", () => this.provider.refund({ paymentId: `${row.id}:partial:hold`, amount: hold.toFixed(2), currency: row.currency }));
        await tx.payment.update({ where: { id: row.id }, data: { refundedAmount: { increment: hold } } });
        await tx.paymentAdjustment.create({ data: { paymentId: row.id, seq, kind: client_1.AdjustmentKind.PARTIAL, refundAmount: hold, providerRef: res.ref, actor, note: note?.trim() || "Haydovchi ushlanmasi xaridorga qaytarildi" } });
        await this.event(tx, row.id, client_1.PaymentStatus.RELEASED, actor, `Haydovchi ushlanmasi (${hold.toFixed(2)}) xaridorga qaytarildi (${res.ref})` + (note ? `. ${note}` : ''));
        return { ref: res.ref };
    }
    async partialTerms(tx, bookingId) {
        const p = await tx.payment.findUnique({ where: { bookingId }, select: { status: true, amount: true, deliveryFee: true, serviceFee: true, currency: true } });
        return p;
    }
    async refundForLocalOrder(tx, orderId, actor, reason) {
        const row = await tx.payment.findUnique({ where: { localOrderId: orderId } });
        if (!row)
            throw new common_1.NotFoundException("Buyurtma to'lovi topilmadi");
        const claimed = await tx.payment.updateMany({ where: { id: row.id, status: client_1.PaymentStatus.HELD }, data: { status: client_1.PaymentStatus.REFUNDED, refundedAt: new Date() } });
        if (claimed.count === 0)
            throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
        const res = await this.callProvider("Mablag' qaytarilmadi", () => this.provider.refund({ paymentId: row.id, amount: this.total(row).toFixed(2), currency: row.currency }));
        if (row.cashbackUsed.gt(0)) {
            const buyer = await tx.localOrder.findUnique({ where: { id: orderId }, select: { consumer: { select: { userId: true } } } });
            if (buyer)
                await this.cashback.restore(tx, buyer.consumer.userId, { type: 'LOCAL_ORDER', id: orderId });
        }
        await tx.paymentSplit.updateMany({ where: { paymentId: row.id }, data: { status: client_1.SplitStatus.REFUNDED, settledAt: new Date(), ref: res.ref } });
        await this.event(tx, row.id, client_1.PaymentStatus.REFUNDED, actor, `${reason?.trim() || "Mablag' xaridorga qaytarildi"} (${res.ref})`);
        return row.id;
    }
    async reduceDeliveryFee(tx, paymentId, newFee, actor) {
        await tx.$queryRaw `SELECT id FROM "Payment" WHERE id = ${paymentId} FOR UPDATE`;
        const row = await tx.payment.findUnique({ where: { id: paymentId } });
        if (!row)
            throw new common_1.NotFoundException("To'lov topilmadi");
        if (row.status !== client_1.PaymentStatus.HELD)
            throw new common_1.ConflictException("Faqat escrow'dagi (HELD) to'lov yo'l haqi o'zgaradi");
        const fee = new client_1.Prisma.Decimal(newFee);
        const diff = row.deliveryFee.sub(fee);
        if (diff.lt(0))
            throw new common_1.ConflictException("Taklif escrow'dagi yo'l haqidan yuqori bo'lishi mumkin emas");
        if (diff.eq(0))
            return { diff, refunded: new client_1.Prisma.Decimal(0) };
        const farmerPays = row.deliveryPayer === 'FARMER';
        await tx.payment.update({
            where: { id: paymentId },
            data: { deliveryFee: fee, ...(farmerPays ? { amount: { increment: diff } } : { refundedAmount: { increment: diff } }) },
        });
        let ref = '';
        if (!farmerPays)
            ref = (await this.callProvider("Mablag' qaytarilmadi", () => this.provider.refund({ paymentId: `${paymentId}:bid`, amount: diff.toFixed(2), currency: row.currency }))).ref;
        await this.event(tx, paymentId, client_1.PaymentStatus.HELD, actor, `Haydovchi taklifi qabul qilindi: yo'l haqi ${row.deliveryFee.toFixed(2)} -> ${fee.toFixed(2)}. ` + (farmerPays ? `Farq (${diff.toFixed(2)}) fermer sof summasiga qo'shildi` : `Xaridorga ${diff.toFixed(2)} qaytarildi (${ref})`));
        return { diff, refunded: farmerPays ? new client_1.Prisma.Decimal(0) : diff };
    }
    async payDriver(row, driverId) {
        if (!driverId || row.deliveryFee.lte(0))
            return null;
        return this.callProvider("Mablag' haydovchiga o'tkazilmadi", () => this.provider.payout({ paymentId: `${row.id}:driver`, amount: row.deliveryFee.toFixed(2), currency: row.currency }));
    }
    warehouseFee(amount) {
        return amount.mul(this.env.WAREHOUSE_FEE_PERCENT).div(100).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
    }
    async holdForWarehouseOrder(tx, order, route) {
        const amount = (0, payment_factory_1.computeAmount)(order.quantityKg, order.pricePerKg);
        const fee = this.warehouseFee(amount);
        const q = route ? this.pricing.quote(route.originRegion, route.destRegion, amount, order.quantityKg) : null;
        const payment = await tx.payment.create({
            data: {
                warehouseOrderId: order.id, amount, feeAmount: fee, deliveryFee: q?.deliveryFee ?? 0, serviceFee: q?.serviceFee ?? 0, distanceKm: q?.distanceKm ?? 0, currency: 'UZS', status: client_1.PaymentStatus.HELD,
                heldAt: new Date(), provider: this.provider.name,
            },
        });
        const res = await this.callProvider("Mablag' yechilmadi", () => this.provider.charge({ paymentId: payment.id, amount: this.total(payment).toFixed(2), currency: payment.currency }));
        await tx.payment.update({ where: { id: payment.id }, data: { providerRef: res.ref } });
        await this.event(tx, payment.id, client_1.PaymentStatus.HELD, 'MARKET', `Mablag' escrow'ga o'tkazildi (${res.ref})`);
        return payment;
    }
    async releaseForWarehouseOrder(tx, orderId, actor) {
        const row = await tx.payment.findUnique({ where: { warehouseOrderId: orderId } });
        if (!row)
            return null;
        const claimed = await tx.payment.updateMany({ where: { id: row.id, status: client_1.PaymentStatus.HELD }, data: { status: client_1.PaymentStatus.RELEASED, releasedAt: new Date() } });
        if (claimed.count === 0)
            throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
        await this.cashback.earnForPayment(tx, row.id);
        const farmerNet = row.amount.sub(row.feeAmount);
        const res = await this.callProvider("Mablag' fermerga o'tkazilmadi", () => this.provider.payout({ paymentId: row.id, amount: farmerNet.toFixed(2), currency: row.currency }));
        const ship = await tx.shipment.findFirst({ where: { warehouseOrderId: orderId }, select: { driverId: true } });
        const drv = await this.payDriver(row, ship?.driverId);
        await this.event(tx, row.id, client_1.PaymentStatus.RELEASED, actor, `Mablag' fermerga (${farmerNet.toFixed(2)}) va omborxonaga (${row.feeAmount.toFixed(2)}) o'tkazildi (${res.ref})` + (drv ? `; haydovchiga ${row.deliveryFee.toFixed(2)} (${drv.ref})` : ''));
        return row.id;
    }
    async refundForWarehouseOrder(tx, orderId, actor, reason) {
        const row = await tx.payment.findUnique({ where: { warehouseOrderId: orderId } });
        if (!row)
            return null;
        const claimed = await tx.payment.updateMany({ where: { id: row.id, status: client_1.PaymentStatus.HELD }, data: { status: client_1.PaymentStatus.REFUNDED, refundedAt: new Date() } });
        if (claimed.count === 0)
            throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
        const res = await this.callProvider("Mablag' qaytarilmadi", () => this.provider.refund({ paymentId: row.id, amount: this.total(row).toFixed(2), currency: row.currency }));
        await this.event(tx, row.id, client_1.PaymentStatus.REFUNDED, actor, `${reason?.trim() || "Mablag' xaridorga qaytarildi"} (${res.ref})`);
        return row.id;
    }
    async init(user, bookingId, useCashback = false) {
        const actor = this.actorOf(user);
        if ((await this.prisma.booking.findUnique({ where: { id: bookingId }, select: { stagedPayment: true } }))?.stagedPayment)
            throw new common_1.ConflictException("Bu bitimda bosqichli to'lov: bo'nakni Bitim bo'limidan to'lang");
        if (this.env.PAYMENT_MODE === 'manual')
            throw new common_1.ConflictException("To'lov chek orqali amalga oshiriladi: karta raqamiga o'tkazing va chek rasmini yuboring");
        let newlyHeld = false;
        const id = await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            const row = await this.load(tx, bookingId, user);
            if (row.status === client_1.PaymentStatus.HELD)
                return row.id;
            this.ensure((0, payment_policy_1.payDecision)(actor, this.ctx(row)));
            const claimed = await tx.payment.updateMany({
                where: { id: row.id, status: client_1.PaymentStatus.PENDING },
                data: { status: client_1.PaymentStatus.HELD, heldAt: new Date() },
            });
            if (claimed.count === 0) {
                const fresh = await tx.payment.findUniqueOrThrow({ where: { id: row.id }, select: { status: true } });
                if (fresh.status === client_1.PaymentStatus.HELD)
                    return row.id;
                throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
            }
            const preHarvest = !!row.advancePercent;
            const cb = useCashback && !preHarvest ? await this.cashback.spendable(tx, user.id, row.serviceFee) : new client_1.Prisma.Decimal(0);
            if (cb.gt(0))
                await this.cashback.spend(tx, user.id, cb, { type: 'BOOKING', id: bookingId }, 'Platforma xizmat haqi keshbek bilan qoplandi');
            const res = await this.callProvider("Mablag' yechilmadi", () => this.provider.charge(this.providerRequest(row, preHarvest ? (0, pre_harvest_1.splitAdvance)(this.total(row), row.advancePercent).advance : this.total(row).sub(cb))));
            await tx.payment.update({ where: { id: row.id }, data: { providerRef: res.ref, provider: this.provider.name, cashbackUsed: cb } });
            await this.event(tx, row.id, client_1.PaymentStatus.HELD, actor, `${preHarvest ? `Pre-Harvest: ${row.advancePercent}% avans` : 'Mablag\''} escrow'ga o'tkazildi${cb.gt(0) ? ` (keshbek ${cb.toFixed(2)})` : ''} (${res.ref})`);
            newlyHeld = true;
            return row.id;
        });
        if (newlyHeld)
            this.notify.escrowHeld({ bookingId });
        return this.reload(id, user);
    }
    async release(user, bookingId) {
        const actor = this.actorOf(user);
        const id = await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            const row = await this.load(tx, bookingId, user);
            this.ensure((0, payment_policy_1.releaseDecision)(actor, this.ctx(row)));
            return this.releaseRow(tx, row, actor);
        });
        void this.agentNotify.flushForBooking(bookingId);
        return this.reload(id, user);
    }
    async releaseOnDelivery(bookingId) {
        try {
            await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
                const row = await tx.payment.findUnique({ where: { bookingId }, include: PAYMENT_INCLUDE });
                if (!row || row.status !== client_1.PaymentStatus.HELD)
                    return null;
                this.ensure((0, payment_policy_1.releaseDecision)('MARKET', this.ctx(row)));
                return this.releaseRow(tx, row, 'MARKET');
            });
            void this.agentNotify.flushForBooking(bookingId);
            return true;
        }
        catch (e) {
            logger.error(`PIN bilan yetkazilgach escrow chiqarilmadi (booking ${bookingId}): ${e.message}`);
            (0, log_1.logEvent)('payment', 'release_failed', { bookingId, error: e.message.slice(0, 160) }, 'error');
            return false;
        }
    }
    async releaseRow(tx, row, actor) {
        {
            if (row.advancePercent && !row.balancePaidAt)
                throw new common_1.ConflictException("Pre-Harvest: qolgan qism hali to'lanmagan. Avval qoldiq to'lovni amalga oshiring");
            const claimed = await tx.payment.updateMany({
                where: { id: row.id, status: client_1.PaymentStatus.HELD },
                data: { status: client_1.PaymentStatus.RELEASED, releasedAt: new Date() },
            });
            if (claimed.count === 0)
                throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
            await this.cashback.earnForPayment(tx, row.id);
            const cut = await this.settleAgent(tx, row, row.amount, false);
            const res = await this.callProvider("Mablag' fermerga o'tkazilmadi", () => this.provider.payout({ ...this.providerRequest(row, cut ? cut.farmerNetPayout : row.amount), ...(cut && this.destinationOf(row) && { destination: this.destinationOf(row) }) }));
            const drv = await this.payDriver(row, this.bookingOf(row).shipment?.driverId);
            await this.event(tx, row.id, client_1.PaymentStatus.RELEASED, actor, (cut ? `Mablag' dehqonga o'tkazildi: ${cut.farmerNetPayout.toFixed(2)}, agent komissiyasi ${cut.agentPayout.toFixed(2)} agent balansiga (${res.ref})` : `Mablag' fermerga o'tkazildi (${res.ref})`) + (drv ? `; haydovchiga ${row.deliveryFee.toFixed(2)} o'tkazildi (${drv.ref})` : ''));
            return row.id;
        }
    }
    async refund(user, bookingId, reason) {
        const actor = this.actorOf(user);
        const staged = await this.prisma.booking.findUnique({ where: { id: bookingId }, select: { stagedPayment: true } });
        if (staged?.stagedPayment) {
            const res = await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
                await this.load(tx, bookingId, user);
                return (0, deal_cancel_1.cancelStagedDeal)(tx, { bookingId, actor, actorId: user.id, reason });
            });
            if (!res.alreadyCancelled)
                this.notify.dealEvent(bookingId, 'DEAL_CANCELLED', { note: reason, refund: res.manualRefundAmount || undefined });
            return this.reload((await this.prisma.payment.findUniqueOrThrow({ where: { bookingId }, select: { id: true } })).id, user);
        }
        const id = await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            const row = await this.load(tx, bookingId, user);
            const decision = (0, payment_policy_1.refundDecision)(actor, this.ctx(row));
            if (!decision.allowed)
                throw new common_1.ConflictException(decision.reason);
            const bk = this.bookingOf(row);
            const wasHeld = row.status === client_1.PaymentStatus.HELD;
            const claimed = await tx.payment.updateMany({
                where: { id: row.id, status: row.status },
                data: { status: decision.target, ...(wasHeld && { refundedAt: new Date() }) },
            });
            if (claimed.count === 0)
                throw new common_1.ConflictException("To'lov holati o'zgargan. Sahifani yangilang");
            if (decision.effect === 'CANCEL_ORDER') {
                const cancellable = wasHeld && actor !== 'MARKET' ? [client_1.ShipmentStatus.OPEN, client_1.ShipmentStatus.LOADING] : [client_1.ShipmentStatus.OPEN];
                const shipment = bk.shipment;
                if (shipment) {
                    const cancelled = await tx.shipment.updateMany({
                        where: { id: shipment.id, status: { in: cancellable } },
                        data: { status: client_1.ShipmentStatus.CANCELLED },
                    });
                    if (cancelled.count === 0)
                        throw new common_1.ConflictException("Yuk holati o'zgargan (haydovchi biriktirilgan bo'lishi mumkin). Qayta urinib ko'ring");
                    await tx.shipmentEvent.create({ data: { shipmentId: shipment.id, status: client_1.ShipmentStatus.CANCELLED } });
                }
                const booking = await tx.booking.updateMany({
                    where: { id: bookingId, status: client_1.BookingStatus.APPROVED },
                    data: { status: client_1.BookingStatus.CANCELLED },
                });
                if (booking.count > 0)
                    await (0, stock_1.restoreStock)(tx, bk.productId, bk.quantityKg);
            }
            let note = reason?.trim() || (wasHeld ? 'Mablag\' xaridorga qaytarildi' : "To'lanmagan buyurtma bekor qilindi");
            if (wasHeld) {
                const res = await this.callProvider("Mablag' qaytarilmadi", () => this.provider.refund(this.providerRequest(row, (0, pre_harvest_1.paidSoFar)(this.total(row), row.advancePercent, !!row.balancePaidAt))));
                note += ` (${res.ref})`;
                if (row.cashbackUsed.gt(0)) {
                    const mk = await tx.booking.findUnique({ where: { id: bookingId }, select: { market: { select: { userId: true } } } });
                    if (mk)
                        await this.cashback.restore(tx, mk.market.userId, { type: 'BOOKING', id: bookingId });
                }
            }
            if (decision.effect === 'MONEY_ONLY')
                note += ". Buyurtma o'zgarmadi";
            await this.event(tx, row.id, decision.target, actor, note);
            return row.id;
        });
        return this.reload(id, user);
    }
    async payBalance(user, bookingId) {
        const actor = this.actorOf(user);
        const id = await (0, money_tx_1.moneyTx)(this.prisma, async (tx) => {
            const row = await this.load(tx, bookingId, user);
            if (actor !== 'MARKET' && actor !== 'ADMIN')
                throw new common_1.ConflictException("Qoldiq to'lovni faqat xaridor amalga oshiradi");
            if (!row.advancePercent)
                throw new common_1.ConflictException("Bu to'lov Pre-Harvest emas");
            if (row.status !== client_1.PaymentStatus.HELD)
                throw new common_1.ConflictException("Avans escrow'da emas");
            if (row.balancePaidAt)
                return row.id;
            const ship = this.bookingOf(row).shipment?.status;
            if (ship !== client_1.ShipmentStatus.LOADING && ship !== client_1.ShipmentStatus.IN_TRANSIT && ship !== client_1.ShipmentStatus.DELIVERED)
                throw new common_1.ConflictException("Hosil hali yuklanmagan: qoldiq to'lov yuk mashinaga yuklangach amalga oshiriladi");
            const claimed = await tx.payment.updateMany({ where: { id: row.id, balancePaidAt: null, status: client_1.PaymentStatus.HELD }, data: { balancePaidAt: new Date() } });
            if (claimed.count === 0)
                return row.id;
            const { balance } = (0, pre_harvest_1.splitAdvance)(this.total(row), row.advancePercent);
            const res = await this.callProvider("Qoldiq mablag' yechilmadi", () => this.provider.charge({ paymentId: `${row.id}:balance`, amount: balance.toFixed(2), currency: row.currency }));
            await this.event(tx, row.id, client_1.PaymentStatus.HELD, actor, `Pre-Harvest: qoldiq ${100 - row.advancePercent}% (${balance.toFixed(2)}) escrow'ga o'tkazildi (${res.ref})`);
            return row.id;
        });
        return this.reload(id, user);
    }
    async defaultPreHarvest(user, bookingId, forceMajeure, reason) {
        if (user.role !== 'ADMIN')
            throw new common_1.ForbiddenException('Faqat administrator Pre-Harvest bajarilmaganligini rasmiylashtira oladi');
        const row = await this.prisma.payment.findUnique({ where: { bookingId }, include: PAYMENT_INCLUDE });
        if (!row?.advancePercent)
            throw new common_1.ConflictException("Bu to'lov Pre-Harvest emas");
        const farmerUserId = this.bookingOf(row).product.farmer.userId;
        const res = await this.refund(user, bookingId, `Pre-Harvest bajarilmadi${forceMajeure ? ' (force-major)' : ''}${reason ? `: ${reason.trim()}` : ''}. Avans 100% qaytarildi`);
        if (!forceMajeure)
            await this.prisma.user.update({ where: { id: farmerUserId }, data: { penaltyPoints: { increment: pre_harvest_1.DEFAULT_PENALTY } } });
        return { ...res, penalised: !forceMajeure };
    }
    async list(user, query) {
        const actor = this.actorOf(user);
        const scope = actor === 'MARKET'
            ? { OR: [{ booking: { marketId: this.need(user.market, 'Market profili topilmadi').id } }, { warehouseOrder: { marketId: user.market.id } }] }
            : actor === 'FARMER'
                ? { OR: [{ booking: { product: { farmerId: this.need(user.farmer, 'Fermer profili topilmadi').id } } }, { warehouseOrder: { item: { farmerId: user.farmer.id } } }, { localOrder: { farmerId: user.farmer.id } }] }
                : {};
        const rows = await this.prisma.payment.findMany({
            where: { ...scope, ...(query.status && { status: query.status }) },
            orderBy: { updatedAt: 'desc' },
            take: actor === 'ADMIN' ? 200 : undefined,
            include: PAYMENT_INCLUDE,
        });
        return rows.map((r) => this.view(r, user));
    }
    async getByBooking(user, bookingId) {
        const row = await this.load(this.prisma, bookingId, user);
        return this.view(row, user);
    }
    actorOf(user) {
        if (user.role === client_1.Role.MARKET || user.role === client_1.Role.FARMER || user.role === client_1.Role.ADMIN)
            return user.role;
        throw new common_1.ForbiddenException("Bu rol uchun to'lovlar mavjud emas");
    }
    need(value, message) {
        if (!value)
            throw new common_1.ForbiddenException(message);
        return value;
    }
    async load(db, bookingId, user) {
        const row = await db.payment.findUnique({ where: { bookingId }, include: PAYMENT_INCLUDE });
        const actor = this.actorOf(user);
        const mine = !!row &&
            (actor === 'ADMIN' ||
                (actor === 'MARKET' && row.booking?.marketId === user.market?.id) ||
                (actor === 'FARMER' && row.booking?.product.farmerId === user.farmer?.id));
        if (!row || !mine)
            throw new common_1.NotFoundException("To'lov topilmadi");
        return row;
    }
    bookingOf(row) {
        if (!row.booking)
            throw new common_1.ConflictException("Bu to'lov ombor buyurtmasiga tegishli: uni buyurtma orqali boshqaring");
        return row.booking;
    }
    ctx(row) {
        const bk = this.bookingOf(row);
        return {
            paymentStatus: row.status,
            shipmentStatus: bk.shipment?.status ?? null,
            deliveredAt: bk.shipment?.deliveredAt ?? null,
            now: new Date(),
            graceHours: this.env.PAYMENT_RELEASE_GRACE_HOURS,
        };
    }
    ensure(decision) {
        if (!decision.allowed)
            throw new common_1.ConflictException(decision.reason);
    }
    async callProvider(what, fn) {
        try {
            return await fn();
        }
        catch (e) {
            logger.error(`${what}: ${e.message}`);
            (0, log_1.logEvent)('payment', 'side_effect_failed', { what, error: e.message.slice(0, 160) }, 'error');
            throw new common_1.BadGatewayException(`To'lov provayderi bilan bog'lanib bo'lmadi. ${what}, holat o'zgarmadi. Birozdan keyin qayta urinib ko'ring`);
        }
    }
    providerRequest(row, amount = this.total(row)) {
        return { paymentId: row.id, amount: amount.toFixed(2), currency: row.currency };
    }
    event(tx, paymentId, status, actor, note) {
        return tx.paymentEvent.create({ data: { paymentId, status, actor, note } });
    }
    async reload(id, user) {
        const row = await this.prisma.payment.findUniqueOrThrow({ where: { id }, include: PAYMENT_INCLUDE });
        return this.view(row, user);
    }
    parts(row) {
        const b = (0, pricing_1.paymentBreakdown)({ productPrice: row.amount, deliveryFee: row.deliveryFee, serviceFee: row.serviceFee, distanceKm: row.distanceKm, currency: row.currency, deliveryPayer: row.deliveryPayer });
        const hub = Number(row.hubFee);
        const totalPrice = b.totalPrice + hub;
        const cashbackUsed = Number(row.cashbackUsed);
        return { productPrice: b.productPrice, deliveryFee: b.deliveryFee, serviceFee: b.serviceFee, totalPrice, cashbackUsed, payableTotal: Math.round((totalPrice - cashbackUsed) * 100) / 100, distanceKm: b.distanceKm, ...(hub > 0 && { hubFee: hub }), breakdown: { ...b, ...(hub > 0 && { hubFee: hub, hubShare: hub }), totalPrice, warehouseFee: Number(row.feeAmount), farmerShare: b.productPrice - Number(row.feeAmount), driverShare: b.deliveryFee, platformShare: b.serviceFee + Number(row.feeAmount) } };
    }
    view(row, user) {
        const actor = this.actorOf(user);
        if (row.localOrder)
            return this.localView(row, row.localOrder, actor);
        if (row.warehouseOrder)
            return this.warehouseView(row, row.warehouseOrder, actor);
        const bk = this.bookingOf(row);
        const ctx = this.ctx(row);
        const open = row.status === client_1.PaymentStatus.PENDING || row.status === client_1.PaymentStatus.HELD || row.status === client_1.PaymentStatus.PAYMENT_REVIEW || row.status === client_1.PaymentStatus.PAYMENT_REJECTED;
        const pay = (0, payment_policy_1.payDecision)(actor, ctx);
        const release = (0, payment_policy_1.releaseDecision)(actor, ctx);
        const refund = (0, payment_policy_1.refundDecision)(actor, ctx);
        const farm = bk.product.farmer;
        const market = bk.market;
        return {
            id: row.id,
            source: 'BOOKING',
            bookingId: row.bookingId,
            shipmentId: bk.shipment?.id ?? null,
            feeAmount: row.feeAmount,
            amount: row.amount,
            ...this.parts(row),
            currency: row.currency,
            advancePercent: row.advancePercent,
            balancePaidAt: row.balancePaidAt,
            status: row.status,
            provider: row.provider,
            heldAt: row.heldAt,
            releasedAt: row.releasedAt,
            refundedAt: row.refundedAt,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            orderNo: row.orderNo,
            orderLabel: `#ARG-${row.orderNo}`,
            manualMode: this.env.PAYMENT_MODE === 'manual',
            proofSubmittedAt: row.proofSubmittedAt,
            rejectReason: row.status === client_1.PaymentStatus.PAYMENT_REJECTED ? row.rejectReason : null,
            payoutPaidAt: row.payoutPaidAt,
            payoutStatus: row.status === client_1.PaymentStatus.RELEASED ? (row.payoutPaidAt ? 'PAID_OUT' : 'AWAITING_PAYOUT') : null,
            events: row.events.map((e) => ({ status: e.status, actor: e.actor, note: e.note, createdAt: e.createdAt })),
            order: {
                productName: bk.product.name,
                category: bk.product.category,
                quantityKg: bk.quantityKg,
                pricePerKg: bk.pricePerKg,
                bookingStatus: bk.status,
            },
            shipmentStatus: bk.shipment?.status ?? null,
            deliveredAt: bk.shipment?.deliveredAt ?? null,
            farmer: actor !== 'FARMER' ? { name: farm.farmName, region: farm.region } : null,
            market: actor !== 'MARKET' ? { name: market.companyName, region: market.region } : null,
            actions: {
                canPay: pay.allowed,
                canRelease: release.allowed,
                canRefund: refund.allowed,
                refundEffect: refund.allowed ? refund.effect : null,
                releaseBlockedReason: !release.allowed && open && row.status === client_1.PaymentStatus.HELD ? release.reason : null,
                refundBlockedReason: !refund.allowed && open ? refund.reason : null,
            },
        };
    }
    localView(row, lo, actor) {
        return {
            id: row.id,
            source: 'LOCAL',
            bookingId: null,
            shipmentId: null,
            localOrderId: lo.id,
            amount: row.amount,
            ...this.parts(row),
            currency: row.currency,
            status: row.status,
            provider: row.provider,
            heldAt: row.heldAt,
            releasedAt: row.releasedAt,
            refundedAt: row.refundedAt,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            events: row.events.map((e) => ({ status: e.status, actor: e.actor, note: e.note, createdAt: e.createdAt })),
            splits: row.splits.map((x) => ({ party: x.party, amount: Number(x.amount), status: x.status })),
            order: { productName: lo.product.name, category: lo.product.category, quantityKg: lo.quantityKg, pricePerKg: lo.pricePerKg, bookingStatus: lo.status },
            shipmentStatus: lo.status,
            deliveredAt: lo.deliveredAt,
            farmer: actor !== 'FARMER' ? { name: lo.product.farmer.farmName, region: lo.product.farmer.region } : null,
            market: { name: `${lo.consumer.user.fullName} (xaridor)`, region: lo.hub.region },
            actions: { canPay: false, canRelease: false, canRefund: false, refundEffect: null, releaseBlockedReason: null, refundBlockedReason: null },
        };
    }
    warehouseView(row, wo, actor) {
        const farm = wo.item.farmer;
        return {
            id: row.id,
            source: 'WAREHOUSE',
            bookingId: null,
            shipmentId: wo.shipment?.id ?? null,
            warehouseOrderId: wo.id,
            amount: row.amount,
            ...this.parts(row),
            ...(actor === 'MARKET' ? {} : { feeAmount: row.feeAmount, farmerAmount: row.amount.sub(row.feeAmount) }),
            currency: row.currency,
            status: row.status,
            provider: row.provider,
            heldAt: row.heldAt,
            releasedAt: row.releasedAt,
            refundedAt: row.refundedAt,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
            events: row.events.map((e) => ({ status: e.status, actor: e.actor, note: e.note, createdAt: e.createdAt })),
            order: { productName: wo.item.name, category: wo.item.category, quantityKg: wo.quantityKg, pricePerKg: wo.pricePerKg, bookingStatus: wo.status },
            shipmentStatus: wo.shipment?.status ?? null,
            deliveredAt: wo.shipment?.deliveredAt ?? null,
            farmer: actor !== 'FARMER' ? { name: farm.farmName, region: farm.region } : null,
            market: actor !== 'MARKET' ? { name: wo.market.companyName, region: wo.market.region } : null,
            actions: { canPay: false, canRelease: false, canRefund: false, refundEffect: null, releaseBlockedReason: null, refundBlockedReason: null },
        };
    }
};
exports.PaymentService = PaymentService;
exports.PaymentService = PaymentService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(payment_provider_1.PAYMENT_PROVIDER)),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object, notification_service_1.NotificationService,
        pricing_service_1.PricingService,
        cashback_service_1.CashbackService,
        agent_notify_service_1.AgentNotifyService])
], PaymentService);
//# sourceMappingURL=payment.service.js.map