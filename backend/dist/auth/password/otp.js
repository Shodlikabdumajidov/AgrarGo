"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RESET_TOKEN_REGEX = exports.hashResetToken = exports.generateResetToken = exports.safeEqualHex = exports.hashOtp = exports.generateOtp = void 0;
const crypto_1 = require("crypto");
const generateOtp = (length = 6) => String((0, crypto_1.randomInt)(0, 10 ** length)).padStart(length, '0');
exports.generateOtp = generateOtp;
const hashOtp = (secret, phone, code) => (0, crypto_1.createHmac)('sha256', (0, crypto_1.createHmac)('sha256', secret).update('agrargo:otp').digest())
    .update(`${phone}:${code}`)
    .digest('hex');
exports.hashOtp = hashOtp;
const safeEqualHex = (a, b) => {
    const x = Buffer.from(a, 'hex');
    const y = Buffer.from(b, 'hex');
    return x.length === y.length && x.length > 0 && (0, crypto_1.timingSafeEqual)(x, y);
};
exports.safeEqualHex = safeEqualHex;
const generateResetToken = () => (0, crypto_1.randomBytes)(32).toString('base64url');
exports.generateResetToken = generateResetToken;
const hashResetToken = (token) => (0, crypto_1.createHash)('sha256').update(token).digest('hex');
exports.hashResetToken = hashResetToken;
exports.RESET_TOKEN_REGEX = /^[A-Za-z0-9_-]{43}$/;
//# sourceMappingURL=otp.js.map