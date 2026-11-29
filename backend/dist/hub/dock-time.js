"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.overlaps = exports.hhmm = exports.isDateStr = void 0;
exports.localDayStart = localDayStart;
exports.localDate = localDate;
exports.minuteOfDay = minuteOfDay;
exports.slotLabel = slotLabel;
exports.daySlots = daySlots;
exports.isOnGrid = isOnGrid;
exports.parseHHMM = parseHHMM;
const DAY_MIN = 1440;
const MIN_MS = 60_000;
const isDateStr = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s))
        return false;
    const t = Date.parse(`${s}T00:00:00Z`);
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
};
exports.isDateStr = isDateStr;
function localDayStart(date, offsetMin) {
    return new Date(Date.parse(`${date}T00:00:00Z`) - offsetMin * MIN_MS);
}
function localDate(d, offsetMin) {
    return new Date(d.getTime() + offsetMin * MIN_MS).toISOString().slice(0, 10);
}
function minuteOfDay(d, offsetMin) {
    return (((Math.floor(d.getTime() / MIN_MS) + offsetMin) % DAY_MIN) + DAY_MIN) % DAY_MIN;
}
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
exports.hhmm = hhmm;
function slotLabel(startsAt, endsAt, offsetMin) {
    const s = minuteOfDay(startsAt, offsetMin);
    const e = s + Math.round((endsAt.getTime() - startsAt.getTime()) / MIN_MS);
    return `${(0, exports.hhmm)(s)}-${(0, exports.hhmm)(e)}`;
}
function daySlots(date, h, offsetMin) {
    const base = localDayStart(date, offsetMin).getTime();
    const out = [];
    for (let m = h.dockOpenMin; m + h.slotMinutes <= h.dockCloseMin; m += h.slotMinutes) {
        out.push({ startsAt: new Date(base + m * MIN_MS), endsAt: new Date(base + (m + h.slotMinutes) * MIN_MS) });
    }
    return out;
}
function isOnGrid(startsAt, h, offsetMin) {
    if (startsAt.getTime() % MIN_MS !== 0)
        return false;
    const m = minuteOfDay(startsAt, offsetMin);
    return m >= h.dockOpenMin && m + h.slotMinutes <= h.dockCloseMin && (m - h.dockOpenMin) % h.slotMinutes === 0;
}
const overlaps = (a1, a2, b1, b2) => a1 < b2 && b1 < a2;
exports.overlaps = overlaps;
function parseHHMM(s) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(s);
    if (!m)
        return null;
    const h = +m[1], mi = +m[2];
    return h <= 24 && mi < 60 && h * 60 + mi <= DAY_MIN ? h * 60 + mi : null;
}
//# sourceMappingURL=dock-time.js.map