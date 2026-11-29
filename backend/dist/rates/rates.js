"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.routeKey = exports.ROUTE_MIN_SAMPLES = exports.RATE_BAND_PERCENT = void 0;
exports.verdictOf = verdictOf;
exports.compareRate = compareRate;
exports.aggregateRoutes = aggregateRoutes;
const geo_1 = require("../trust/geo");
exports.RATE_BAND_PERCENT = 3;
exports.ROUTE_MIN_SAMPLES = 3;
const routeKey = (a, b) => [(0, geo_1.normRegion)(a), (0, geo_1.normRegion)(b)].sort().join('|');
exports.routeKey = routeKey;
function verdictOf(diffPercent) {
    return diffPercent >= exports.RATE_BAND_PERCENT ? 'HOT' : diffPercent <= -exports.RATE_BAND_PERCENT ? 'LOW' : 'FAIR';
}
function compareRate(idx, ratePerKm, origin, dest) {
    if (!(ratePerKm > 0))
        return null;
    let avg = 0, samples = 0;
    const scope = 'route';
    const r = origin && dest ? idx.routes.find((x) => (0, exports.routeKey)(x.origin, x.dest) === (0, exports.routeKey)(origin, dest)) : undefined;
    if (r && r.samples >= exports.ROUTE_MIN_SAMPLES) {
        avg = r.ratePerKm;
        samples = r.samples;
    }
    else
        return null;
    if (!(avg > 0))
        return null;
    const diffPercent = Math.round(((ratePerKm - avg) / avg) * 1000) / 10;
    return { ratePerKm: Math.round(ratePerKm), avgRatePerKm: Math.round(avg), diffPercent, verdict: verdictOf(diffPercent), scope, samples, days: idx.days };
}
function aggregateRoutes(rows) {
    const m = new Map();
    let fee = 0, km = 0, n = 0;
    for (const r of rows) {
        fee += r.fee;
        km += r.km;
        n += r.n;
        const k = (0, exports.routeKey)(r.origin, r.dest);
        const cur = m.get(k);
        if (cur) {
            cur.fee += r.fee;
            cur.km += r.km;
            cur.n += r.n;
        }
        else
            m.set(k, { ...r });
    }
    const routes = [...m.values()].filter((x) => x.km > 0).map((x) => ({ origin: x.origin, dest: x.dest, ratePerKm: Math.round(x.fee / x.km), samples: x.n })).sort((a, b) => b.samples - a.samples);
    return { routes, global: km > 0 ? { ratePerKm: Math.round(fee / km), samples: n } : null };
}
//# sourceMappingURL=rates.js.map