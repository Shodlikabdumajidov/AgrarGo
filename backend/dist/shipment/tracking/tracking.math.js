"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isSignalLost = exports.MAX_SPEED_KMH = exports.DEFAULT_TRUCK_SPEED = exports.MAX_ETA_SPEED = exports.MIN_ETA_SPEED = exports.ROAD_FACTOR = void 0;
exports.routeMetrics = routeMetrics;
exports.speedFromPoints = speedFromPoints;
const geo_1 = require("./geo");
exports.ROAD_FACTOR = 1.25;
exports.MIN_ETA_SPEED = 20;
exports.MAX_ETA_SPEED = 90;
exports.DEFAULT_TRUCK_SPEED = 50;
exports.MAX_SPEED_KMH = 200;
function routeMetrics(from, to, speedKmh, now = new Date()) {
    const remainingKm = Math.round((0, geo_1.haversineKm)(from, to) * exports.ROAD_FACTOR * 10) / 10;
    const assumed = speedKmh !== null && speedKmh !== undefined && speedKmh >= 15
        ? Math.min(Math.max(speedKmh, exports.MIN_ETA_SPEED), exports.MAX_ETA_SPEED)
        : exports.DEFAULT_TRUCK_SPEED;
    const etaMinutes = Math.round((remainingKm / assumed) * 60);
    return { remainingKm, etaMinutes, etaAt: new Date(now.getTime() + etaMinutes * 60_000).toISOString(), assumedSpeedKmh: assumed };
}
function speedFromPoints(prev, cur) {
    if (!prev)
        return null;
    const dt = (cur.at.getTime() - prev.at.getTime()) / 1000;
    if (dt < 2 || dt > 300)
        return null;
    const v = ((0, geo_1.haversineKm)(prev, cur) / dt) * 3600;
    if (!Number.isFinite(v) || v > exports.MAX_SPEED_KMH)
        return null;
    return v < 2 ? 0 : Math.round(v * 10) / 10;
}
const isSignalLost = (updatedAt, now, minutes) => now.getTime() - updatedAt.getTime() >= minutes * 60_000;
exports.isSignalLost = isSignalLost;
//# sourceMappingURL=tracking.math.js.map