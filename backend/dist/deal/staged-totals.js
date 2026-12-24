"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stagedTurnover = stagedTurnover;
const client_1 = require("@prisma/client");
async function stagedTurnover(prisma, o = {}) {
    const conds = [client_1.Prisma.sql `dp."status" = 'APPROVED'`, client_1.Prisma.sql `b."stagedPayment" = true`, client_1.Prisma.sql `b."dealStage" IS DISTINCT FROM 'CANCELLED'`];
    if (o.from)
        conds.push(client_1.Prisma.sql `dp."verifiedAt" >= ${o.from}`);
    if (o.to)
        conds.push(o.toExclusive ? client_1.Prisma.sql `dp."verifiedAt" < ${o.to}` : client_1.Prisma.sql `dp."verifiedAt" <= ${o.to}`);
    if (o.marketId)
        conds.push(client_1.Prisma.sql `b."marketId" = ${o.marketId}`);
    if (o.farmerId)
        conds.push(client_1.Prisma.sql `pr."farmerId" = ${o.farmerId}`);
    const share = (col) => client_1.Prisma.sql `dp."amount" * p.${client_1.Prisma.raw(`"${col}"`)} / NULLIF(p."amount" + p."deliveryFee" + p."serviceFee" + p."hubFee", 0)`;
    const rows = await prisma.$queryRaw(client_1.Prisma.sql `
    SELECT dp."paymentStage"::text AS stage,
      COALESCE(sum(${share('amount')}), 0) AS product, COALESCE(sum(${share('deliveryFee')}), 0) AS delivery,
      COALESCE(sum(${share('serviceFee')}), 0) AS service, COALESCE(sum(${share('hubFee')}), 0) AS hub,
      COALESCE(sum(dp."amount"), 0) AS gross, count(DISTINCT b.id) AS deals
    FROM "DealPayment" dp JOIN "Booking" b ON b.id = dp."dealId" JOIN "Payment" p ON p."bookingId" = b.id JOIN "Product" pr ON pr.id = b."productId"
    WHERE ${client_1.Prisma.join(conds, ' AND ')} GROUP BY 1`);
    const D = (v) => new client_1.Prisma.Decimal(v ?? 0);
    const at = (st) => rows.find((r) => r.stage === st);
    const all = (k) => rows.reduce((a, r) => a.add(D(r[k])), D(0));
    const dealIds = await prisma.$queryRaw(client_1.Prisma.sql `
    SELECT count(DISTINCT b.id) AS c FROM "DealPayment" dp JOIN "Booking" b ON b.id = dp."dealId" JOIN "Product" pr ON pr.id = b."productId" WHERE ${client_1.Prisma.join(conds, ' AND ')}`);
    const r2 = (d) => d.toDecimalPlaces(2, client_1.Prisma.Decimal.ROUND_HALF_UP);
    return {
        deposit: r2(D(at('DEPOSIT')?.product)), final: r2(D(at('FINAL')?.product)), total: r2(all('product')),
        deliveryTotal: r2(all('delivery')), serviceFeeTotal: r2(all('service')), hubFeeTotal: r2(all('hub')), grossPaid: r2(all('gross')), deals: Number(dealIds[0]?.c ?? 0),
    };
}
//# sourceMappingURL=staged-totals.js.map