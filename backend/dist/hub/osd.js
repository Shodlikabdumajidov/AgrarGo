"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.packagingFee = exports.normalizeQr = exports.MASTER_QR_PATTERN = void 0;
exports.generateMasterQr = generateMasterQr;
exports.osdSplit = osdSplit;
const crypto_1 = require("crypto");
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
exports.MASTER_QR_PATTERN = /^[A-Z0-9][A-Z0-9._-]{5,39}$/;
function generateMasterQr() {
    let s = '';
    for (let i = 0; i < 8; i++)
        s += ALPHABET[(0, crypto_1.randomInt)(ALPHABET.length)];
    return `MQ-${s}`;
}
const normalizeQr = (raw) => raw.trim().replace(/\s+/g, '').toUpperCase();
exports.normalizeQr = normalizeQr;
const round2 = (n) => Math.round(n * 100) / 100;
function osdSplit(declaredKg, boxCount, damagedBoxes) {
    const goodBoxes = boxCount - damagedBoxes;
    const receivedKg = round2((declaredKg * goodBoxes) / boxCount);
    return { goodBoxes, receivedKg, damagedKg: round2(declaredKg - receivedKg) };
}
const packagingFee = (ratePerKg, kg) => round2(ratePerKg * kg);
exports.packagingFee = packagingFee;
//# sourceMappingURL=osd.js.map