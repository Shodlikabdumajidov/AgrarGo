"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CODE_ALPHABET = exports.canMove = exports.READING_STALE_MS = exports.DEFAULT_CLIMATE = exports.WAREHOUSE_CATEGORIES = void 0;
exports.recommendStorage = recommendStorage;
exports.isStorageAcceptable = isStorageAcceptable;
exports.shelfLifeDays = shelfLifeDays;
exports.climateStatus = climateStatus;
exports.formatCode = formatCode;
const client_1 = require("@prisma/client");
exports.WAREHOUSE_CATEGORIES = ['Sabzavot', 'Meva', 'Poliz', 'Don', "Urug'lik", 'Qadoqlangan', 'Boshqa'];
const VENTILATED_KEYWORDS = ['kartoshka', 'картошка', 'piyoz', 'sabzi', 'lavlagi', 'sarimsoq', 'turp', 'qovoq'];
function recommendStorage(category, name) {
    const n = name.toLowerCase();
    if (VENTILATED_KEYWORDS.some((k) => n.includes(k)))
        return client_1.StorageType.VENTILATED;
    switch (category) {
        case 'Poliz': return client_1.StorageType.VENTILATED;
        case 'Meva':
        case 'Sabzavot': return client_1.StorageType.COLD;
        default: return client_1.StorageType.DRY;
    }
}
function isStorageAcceptable(required, unitType) {
    if (required === unitType)
        return true;
    if (required === client_1.StorageType.VENTILATED)
        return unitType === client_1.StorageType.COLD;
    if (required === client_1.StorageType.DRY)
        return true;
    return false;
}
exports.DEFAULT_CLIMATE = {
    DRY: { tempMinC: 5, tempMaxC: 25, humidityMin: 40, humidityMax: 65 },
    COLD: { tempMinC: 0, tempMaxC: 8, humidityMin: 85, humidityMax: 95 },
    VENTILATED: { tempMinC: 2, tempMaxC: 10, humidityMin: 80, humidityMax: 90 },
};
const SHELF_LIFE_DAYS = {
    Meva: { DRY: 4, COLD: 30, VENTILATED: 12 },
    Sabzavot: { DRY: 5, COLD: 21, VENTILATED: 14 },
    Poliz: { DRY: 30, COLD: 90, VENTILATED: 120 },
    Don: { DRY: 365, COLD: 365, VENTILATED: 300 },
    "Urug'lik": { DRY: 365, COLD: 540, VENTILATED: 300 },
    Qadoqlangan: { DRY: 180, COLD: 270, VENTILATED: 180 },
    Boshqa: { DRY: 30, COLD: 60, VENTILATED: 45 },
};
function shelfLifeDays(category, unitType) {
    return (SHELF_LIFE_DAYS[category] ?? SHELF_LIFE_DAYS.Boshqa)[unitType];
}
exports.READING_STALE_MS = 30 * 60_000;
const TEMP_MARGIN = 2;
const HUMIDITY_MARGIN = 5;
function climateStatus(c, reading, now = Date.now()) {
    if (reading.tempC === null || reading.humidity === null || !reading.at)
        return 'NO_DATA';
    if (now - reading.at.getTime() > exports.READING_STALE_MS)
        return 'NO_DATA';
    const tDev = Math.max(c.tempMinC - reading.tempC, reading.tempC - c.tempMaxC, 0);
    const hDev = Math.max(c.humidityMin - reading.humidity, reading.humidity - c.humidityMax, 0);
    if (tDev > TEMP_MARGIN || hDev > HUMIDITY_MARGIN)
        return 'ALARM';
    if (tDev > 0 || hDev > 0)
        return 'WARN';
    return 'OK';
}
const TRANSITIONS = {
    INBOUND: ['STORAGE', 'SORTING'],
    STORAGE: ['SORTING', 'OUTBOUND'],
    SORTING: ['STORAGE', 'OUTBOUND'],
    OUTBOUND: ['STORAGE', 'SORTING'],
};
const canMove = (from, to) => TRANSITIONS[from].includes(to);
exports.canMove = canMove;
exports.CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function formatCode(date, random8) {
    const y = String(date.getUTCFullYear()).slice(2);
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `AG-${y}${m}${d}-${random8}`;
}
//# sourceMappingURL=warehouse.policy.js.map