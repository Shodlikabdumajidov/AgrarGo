"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.maskPhone = exports.hashPickupCode = exports.generatePickupCode = void 0;
exports.pickupCodeMatches = pickupCodeMatches;
exports.contractFingerprint = contractFingerprint;
const crypto_1 = require("crypto");
const generatePickupCode = () => String((0, crypto_1.randomInt)(0, 10_000)).padStart(4, '0');
exports.generatePickupCode = generatePickupCode;
const hashPickupCode = (secret, kind, id, code) => (0, crypto_1.createHmac)('sha256', secret).update(`ebol:${kind}:${id}:${code}`).digest('hex');
exports.hashPickupCode = hashPickupCode;
function pickupCodeMatches(secret, kind, id, code, storedHash) {
    const a = Buffer.from((0, exports.hashPickupCode)(secret, kind, id, code), 'hex');
    const b = Buffer.from(storedHash, 'hex');
    return a.length === b.length && (0, crypto_1.timingSafeEqual)(a, b);
}
function contractFingerprint(p) {
    const canonical = JSON.stringify({ v: 1, kind: p.kind, refId: p.refId, driverId: p.driverId, farmerId: p.farmerId, signedAt: p.signedAt.toISOString() });
    return (0, crypto_1.createHash)('sha256').update(canonical).digest('hex');
}
const maskPhone = (phone) => (phone.length > 8 ? `${phone.slice(0, 7)}***${phone.slice(-2)}` : '***');
exports.maskPhone = maskPhone;
//# sourceMappingURL=ebol-otp.js.map