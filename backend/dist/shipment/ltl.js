"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.reserveLtl = reserveLtl;
exports.restoreLtl = restoreLtl;
const common_1 = require("@nestjs/common");
const geo_1 = require("../trust/geo");
async function reserveLtl(tx, driverId, shipment) {
    const posts = await tx.driverPost.findMany({
        where: { driverId, isActive: true, loadMode: 'LTL' },
        select: { id: true, routes: true, availableCapacityKg: true },
    });
    if (!posts.length)
        return null;
    const kg = Math.ceil(Number(shipment.weightKg));
    const regions = [(0, geo_1.normRegion)(shipment.originRegion), (0, geo_1.normRegion)(shipment.destRegion)];
    const routeScore = (routes) => routes.some((r) => regions.some((g) => (0, geo_1.normRegion)(r).includes(g))) ? 1 : 0;
    const ordered = [...posts].sort((a, b) => routeScore(b.routes) - routeScore(a.routes) || b.availableCapacityKg - a.availableCapacityKg);
    for (const p of ordered) {
        if (p.availableCapacityKg < kg)
            continue;
        const n = await tx.$executeRaw `UPDATE "DriverPost" SET "availableCapacityKg" = "availableCapacityKg" - ${kg} WHERE id = ${p.id} AND "availableCapacityKg" >= ${kg}`;
        if (n === 1) {
            await tx.shipment.update({ where: { id: shipment.id }, data: { ltlPostId: p.id, ltlKg: kg } });
            return { postId: p.id, kg };
        }
    }
    const best = Math.max(...posts.map((p) => p.availableCapacityKg));
    throw new common_1.ConflictException(`Mashinadagi bo'sh joy yetarli emas: ${best} kg bor, yuk ${kg} kg`);
}
async function restoreLtl(tx, shipmentId) {
    const rows = await tx.$queryRaw `
    WITH old AS (SELECT "ltlPostId", "ltlKg" FROM "Shipment" WHERE id = ${shipmentId} AND "ltlKg" IS NOT NULL FOR UPDATE)
    UPDATE "Shipment" s SET "ltlKg" = NULL FROM old WHERE s.id = ${shipmentId} RETURNING old."ltlPostId", old."ltlKg"`;
    const r = rows[0];
    if (!r || !r.ltlPostId)
        return;
    await tx.$executeRaw `UPDATE "DriverPost" SET "availableCapacityKg" = LEAST("maxCapacityKg", "availableCapacityKg" + ${r.ltlKg}) WHERE id = ${r.ltlPostId}`;
}
//# sourceMappingURL=ltl.js.map