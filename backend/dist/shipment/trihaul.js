"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findRegionNames = exports.hasDirectReturn = exports.HOMEWARD_RATIO = exports.NEAR_KM = void 0;
exports.near = near;
exports.evaluate = evaluate;
exports.triOptions = triOptions;
const geo_1 = require("../trust/geo");
Object.defineProperty(exports, "findRegionNames", { enumerable: true, get: function () { return geo_1.findRegionNames; } });
exports.NEAR_KM = 80;
exports.HOMEWARD_RATIO = 0.7;
function near(a, b) {
    if ((0, geo_1.normRegion)(a) === (0, geo_1.normRegion)(b))
        return true;
    const ca = (0, geo_1.regionCenter)(a), cb = (0, geo_1.regionCenter)(b);
    return !!ca && !!cb && (0, geo_1.haversineKm)(ca[0], ca[1], cb[0], cb[1]) <= exports.NEAR_KM;
}
const round1 = (n) => Math.round(n * 10) / 10;
function evaluate(l1, l2) {
    if (l1.id === l2.id || !(l1.fee > 0) || !(l2.fee > 0))
        return null;
    const A = l1.originRegion, B = l1.destRegion, B2 = l2.originRegion, C = l2.destRegion;
    if (!near(B, B2))
        return null;
    if ((0, geo_1.normRegion)(C) === (0, geo_1.normRegion)(A) || (0, geo_1.normRegion)(C) === (0, geo_1.normRegion)(B))
        return null;
    const back = (0, geo_1.routeKm)(C, A), direct = (0, geo_1.routeKm)(B, A);
    if (!(back < direct * exports.HOMEWARD_RATIO))
        return null;
    const km1 = (0, geo_1.routeKm)(A, B), empty1 = (0, geo_1.normRegion)(B) === (0, geo_1.normRegion)(B2) ? 0 : (0, geo_1.routeKm)(B, B2), km2 = (0, geo_1.routeKm)(B2, C);
    const legs = [{ from: A, to: B, km: km1, kind: 'LOADED', fee: l1.fee }];
    if (empty1 > 0)
        legs.push({ from: B, to: B2, km: empty1, kind: 'EMPTY', fee: 0 });
    legs.push({ from: B2, to: C, km: km2, kind: 'LOADED', fee: l2.fee }, { from: C, to: A, km: back, kind: 'EMPTY', fee: 0 });
    const loadedKm = km1 + km2, emptyKm = empty1 + back, totalKm = loadedKm + emptyKm, totalFee = l1.fee + l2.fee;
    return {
        loadId: l2.id, via: C, legs, loadedKm, emptyKm, totalKm, totalFee,
        boostPercent: Math.round((l2.fee / l1.fee) * 100),
        perKm: round1(totalFee / totalKm),
        directPerKm: round1(l1.fee / (km1 + direct)),
        load: { id: l2.id, cargoName: l2.cargoName ?? null, weightKg: l2.weightKg, originRegion: l2.originRegion, destRegion: l2.destRegion, fee: l2.fee },
    };
}
const hasDirectReturn = (l1, pool) => pool.some((o) => o.id !== l1.id && near(l1.destRegion, o.originRegion) && (0, geo_1.normRegion)(o.destRegion) === (0, geo_1.normRegion)(l1.originRegion));
exports.hasDirectReturn = hasDirectReturn;
function triOptions(l1, pool, capacityKg, limit = 3) {
    if ((0, exports.hasDirectReturn)(l1, pool))
        return { directReturn: true, options: [] };
    const options = pool
        .filter((o) => o.weightKg <= capacityKg)
        .map((o) => evaluate(l1, o))
        .filter((o) => !!o)
        .sort((a, b) => b.perKm - a.perKm || b.totalFee - a.totalFee)
        .slice(0, limit);
    return { directReturn: false, options };
}
//# sourceMappingURL=trihaul.js.map