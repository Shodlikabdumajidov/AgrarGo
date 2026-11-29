"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.snapPoint = exports.roundCoord = exports.regionCenter = exports.normRegion = void 0;
exports.routeKm = routeKm;
exports.findRegionCenter = findRegionCenter;
exports.haversineKm = haversineKm;
exports.centersSqlCase = centersSqlCase;
exports.findRegionNames = findRegionNames;
const CENTERS = {
    'toshkent shahri': [41.31, 69.24], 'toshkent viloyati': [41.47, 69.58], andijon: [40.78, 72.34], buxoro: [39.77, 64.42],
    "farg'ona": [40.38, 71.78], jizzax: [40.12, 67.83], namangan: [41.0, 71.67], navoiy: [40.1, 65.37], qashqadaryo: [38.86, 65.79],
    "qoraqalpog'iston": [42.46, 59.61], samarqand: [39.65, 66.96], sirdaryo: [40.49, 68.78], surxondaryo: [37.22, 67.28], xorazm: [41.55, 60.63],
};
const normRegion = (r) => r.trim().toLowerCase().replace(/[‘’`ʻʼ]/g, "'");
exports.normRegion = normRegion;
const rad = (d) => (d * Math.PI) / 180;
function routeKm(from, to) {
    const a = CENTERS[(0, exports.normRegion)(from)], b = CENTERS[(0, exports.normRegion)(to)];
    if ((0, exports.normRegion)(from) === (0, exports.normRegion)(to))
        return 40;
    if (!a || !b)
        return 100;
    const dLat = rad(b[0] - a[0]), dLng = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
    return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * 1.25);
}
const regionCenter = (region) => CENTERS[(0, exports.normRegion)(region)] ?? null;
exports.regionCenter = regionCenter;
function findRegionCenter(...texts) {
    for (const t of texts) {
        if (!t)
            continue;
        const n = (0, exports.normRegion)(t);
        for (const [name, c] of Object.entries(CENTERS))
            if (n.includes(name.replace(/ shahri| viloyati/g, '')))
                return c;
    }
    return null;
}
const roundCoord = (v, step = 0.05) => Math.round(v / step) * step;
exports.roundCoord = roundCoord;
const snapPoint = (lat, lng, step = 0.05) => [Number((0, exports.roundCoord)(lat, step).toFixed(4)), Number((0, exports.roundCoord)(lng, step).toFixed(4))];
exports.snapPoint = snapPoint;
function haversineKm(aLat, aLng, bLat, bLng) {
    const dLat = rad(bLat - aLat), dLng = rad(bLng - aLng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
}
function centersSqlCase(col, idx) {
    const whens = Object.entries(CENTERS).map(([k, v]) => `WHEN lower(${col}) = '${k.replace(/'/g, "''")}' THEN ${v[idx]}`);
    return `CASE ${whens.join(' ')} END`;
}
function findRegionNames(text) {
    const n = (0, exports.normRegion)(text);
    const out = [];
    for (const name of Object.keys(CENTERS)) {
        const short = name.replace(/ shahri| viloyati/g, '');
        const at = n.indexOf(short);
        if (at === -1)
            continue;
        const full = name.endsWith('viloyati') ? n.includes('toshkent viloyat') : name.endsWith('shahri') ? !n.includes('toshkent viloyat') : true;
        if (full)
            out.push({ name, at });
    }
    return out.sort((a, b) => a.at - b.at).map((x) => x.name);
}
//# sourceMappingURL=geo.js.map