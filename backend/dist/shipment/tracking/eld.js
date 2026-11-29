"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tashkentDate = exports.TASHKENT_OFFSET_MS = exports.DAILY_DRIVING_LIMIT_MIN = exports.STOP_MIN_MS = exports.MOVING_KMH = exports.GAP_MS = void 0;
exports.summarizeDays = summarizeDays;
const geo_1 = require("./geo");
exports.GAP_MS = 5 * 60_000;
exports.MOVING_KMH = 5;
exports.STOP_MIN_MS = 3 * 60_000;
exports.DAILY_DRIVING_LIMIT_MIN = 9 * 60;
exports.TASHKENT_OFFSET_MS = 5 * 3600_000;
const tashkentDate = (d) => new Date(d.getTime() + exports.TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
exports.tashkentDate = tashkentDate;
function summarizeDays(points) {
    const byShipment = new Map();
    for (const p of points) {
        const list = byShipment.get(p.shipmentId) ?? [];
        list.push(p);
        byShipment.set(p.shipmentId, list);
    }
    const days = new Map();
    const dayOf = (key, at) => {
        let d = days.get(key);
        if (!d) {
            d = {
                date: key, drivingMin: 0, stoppedMin: 0, distanceKm: 0, maxSpeedKmh: 0, avgMovingSpeedKmh: 0,
                firstPingAt: null, lastPingAt: null, stops: [], overLimit: false, movingKmSum: 0, movingMsSum: 0,
            };
            days.set(key, d);
        }
        if (!d.firstPingAt || at < d.firstPingAt)
            d.firstPingAt = at;
        if (!d.lastPingAt || at > d.lastPingAt)
            d.lastPingAt = at;
        return d;
    };
    const drivingMs = new Map();
    const stoppedMs = new Map();
    for (const list of byShipment.values()) {
        list.sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
        let stopStart = null;
        let stopEnd = null;
        const closeStop = () => {
            if (stopStart && stopEnd) {
                const ms = stopEnd.recordedAt.getTime() - stopStart.recordedAt.getTime();
                if (ms >= exports.STOP_MIN_MS) {
                    dayOf((0, exports.tashkentDate)(stopStart.recordedAt), stopStart.recordedAt).stops.push({
                        shipmentId: stopStart.shipmentId, startedAt: stopStart.recordedAt, endedAt: stopEnd.recordedAt,
                        durationMin: Math.round(ms / 60_000), lat: stopStart.lat, lng: stopStart.lng,
                    });
                }
            }
            stopStart = null;
            stopEnd = null;
        };
        if (list.length)
            dayOf((0, exports.tashkentDate)(list[0].recordedAt), list[0].recordedAt);
        for (let i = 1; i < list.length; i++) {
            const a = list[i - 1];
            const b = list[i];
            const ms = b.recordedAt.getTime() - a.recordedAt.getTime();
            const key = (0, exports.tashkentDate)(a.recordedAt);
            const day = dayOf(key, a.recordedAt);
            dayOf((0, exports.tashkentDate)(b.recordedAt), b.recordedAt);
            if (ms <= 0 || ms > exports.GAP_MS) {
                closeStop();
                continue;
            }
            const km = (0, geo_1.haversineKm)(a, b);
            const kmh = km / (ms / 3_600_000);
            day.distanceKm += km;
            if (kmh >= exports.MOVING_KMH) {
                closeStop();
                drivingMs.set(key, (drivingMs.get(key) ?? 0) + ms);
                day.movingKmSum += km;
                day.movingMsSum += ms;
                day.maxSpeedKmh = Math.max(day.maxSpeedKmh, kmh);
            }
            else {
                stoppedMs.set(key, (stoppedMs.get(key) ?? 0) + ms);
                if (!stopStart)
                    stopStart = a;
                stopEnd = b;
            }
        }
        closeStop();
    }
    return [...days.values()]
        .map(({ movingKmSum, movingMsSum, ...d }) => {
        const dm = Math.round((drivingMs.get(d.date) ?? 0) / 60_000);
        return {
            ...d,
            drivingMin: dm,
            stoppedMin: Math.round((stoppedMs.get(d.date) ?? 0) / 60_000),
            distanceKm: Math.round(d.distanceKm * 10) / 10,
            maxSpeedKmh: Math.round(d.maxSpeedKmh),
            avgMovingSpeedKmh: movingMsSum ? Math.round(movingKmSum / (movingMsSum / 3_600_000)) : 0,
            stops: d.stops.sort((x, y) => x.startedAt.getTime() - y.startedAt.getTime()),
            overLimit: dm > exports.DAILY_DRIVING_LIMIT_MIN,
        };
    })
        .sort((a, b) => (a.date < b.date ? 1 : -1));
}
//# sourceMappingURL=eld.js.map