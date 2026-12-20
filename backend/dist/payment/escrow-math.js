"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AGENT_RATE_DEFAULT = exports.AGENT_RATE_MAX = exports.AGENT_RATE_MIN = exports.DRIVER_HOLD_RATE = void 0;
exports.damageRefund = damageRefund;
exports.packagingDeductions = packagingDeductions;
exports.partialSplit = partialSplit;
exports.percentSplit = percentSplit;
exports.agentSplit = agentSplit;
const client_1 = require("@prisma/client");
const D = (v) => new client_1.Prisma.Decimal(v);
const part = (v, num, den) => D(v).mul(num).div(den).toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
function damageRefund(i, damagedBoxes, totalBoxes, policy) {
    if (!Number.isInteger(damagedBoxes) || !Number.isInteger(totalBoxes) || damagedBoxes < 1 || totalBoxes < 2 || damagedBoxes >= totalBoxes) {
        throw new RangeError("Yaroqsiz qutilar soni 1 dan jami qutilar sonidan kam bo'lishi kerak");
    }
    const goods = part(i.amount, damagedBoxes, totalBoxes);
    const delivery = policy === 'PRORATE' && !i.isLocal ? part(i.deliveryFee, damagedBoxes, totalBoxes) : D(0);
    const service = !i.isLocal && D(i.cashbackUsed).lte(0) ? part(i.serviceFee, damagedBoxes, totalBoxes) : D(0);
    const fee = D(i.feeAmount).gt(0) ? part(i.feeAmount, damagedBoxes, totalBoxes) : D(0);
    return { goods, delivery, service, fee, refund: goods.add(delivery).add(service) };
}
function packagingDeductions(farmerShare, dues) {
    let room = D(farmerShare);
    const out = [];
    for (const d of dues) {
        if (room.lte(0))
            break;
        const take = client_1.Prisma.Decimal.min(room, D(d.due));
        if (take.gt(0)) {
            out.push({ id: d.id, take });
            room = room.sub(take);
        }
    }
    return { items: out, total: out.reduce((a, x) => a.add(x.take), D(0)) };
}
exports.DRIVER_HOLD_RATE = new client_1.Prisma.Decimal('0.15');
const half = (v) => v.toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
function driverSplit(deliveryFee, reason) {
    const fee = D(deliveryFee);
    const driverHold = reason === 'DAMAGED_IN_TRANSIT' ? half(fee.mul(exports.DRIVER_HOLD_RATE)) : D(0);
    return { driverHold, driverPayout: fee.sub(driverHold) };
}
function partialSplit(i) {
    const total = D(i.totalQuantity), accepted = D(i.acceptedQuantity), amount = D(i.totalProductAmount);
    if (!total.gt(0))
        throw new RangeError("Jami miqdor 0 dan katta bo'lishi kerak");
    if (accepted.lt(0) || accepted.gte(total))
        throw new RangeError("Qabul qilingan miqdor 0 dan jami miqdordan kam bo'lishi kerak");
    if (accepted.decimalPlaces() > 2)
        throw new RangeError("Miqdor ko'pi bilan 2 xonali kasr bo'lishi mumkin");
    const fermerPayout = half(amount.mul(accepted).div(total));
    return { rejectedQuantity: total.sub(accepted), fermerPayout, buyerRefund: amount.sub(fermerPayout), ...driverSplit(i.deliveryFee, i.reason) };
}
function percentSplit(totalProductAmount, farmerPercent, deliveryFee, reason) {
    if (!Number.isInteger(farmerPercent) || farmerPercent < 0 || farmerPercent > 100)
        throw new RangeError("Foiz 0 dan 100 gacha butun son bo'lishi kerak");
    const amount = D(totalProductAmount);
    const fermerPayout = half(amount.mul(farmerPercent).div(100));
    return { fermerPayout, buyerRefund: amount.sub(fermerPayout), ...driverSplit(deliveryFee, reason) };
}
exports.AGENT_RATE_MIN = 0.005;
exports.AGENT_RATE_MAX = 0.05;
exports.AGENT_RATE_DEFAULT = 0.02;
function agentSplit(fermerGrossPayout, rate) {
    const gross = D(fermerGrossPayout), r = D(rate);
    if (gross.lt(0))
        throw new RangeError("Fermer ulushi manfiy bo'lishi mumkin emas");
    if (r.lt(0) || r.gt(exports.AGENT_RATE_MAX))
        throw new RangeError('Komissiya ulushi 0 dan 5% gacha bo\'lishi kerak');
    const agentPayout = gross.mul(r).toDecimalPlaces(0, client_1.Prisma.Decimal.ROUND_HALF_UP);
    return { agentPayout, farmerNetPayout: gross.sub(agentPayout) };
}
//# sourceMappingURL=escrow-math.js.map