"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.damageRefund = damageRefund;
exports.packagingDeductions = packagingDeductions;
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
//# sourceMappingURL=escrow-math.js.map