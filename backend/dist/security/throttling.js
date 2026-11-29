"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.userTracker = exports.phoneTracker = void 0;
exports.buildThrottlers = buildThrottlers;
const jwt = __importStar(require("jsonwebtoken"));
const throttle_profile_1 = require("./throttle-profile");
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const profileOf = (ctx) => Reflect.getMetadata(throttle_profile_1.THROTTLE_PROFILE_KEY, ctx.getHandler());
const onlyFor = (name) => (ctx) => profileOf(ctx) !== name;
const phoneTracker = (req) => {
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.replace(/\s/g, '').slice(0, 20) : '';
    return phone ? `phone:${phone}` : `ip:${req.ip}`;
};
exports.phoneTracker = phoneTracker;
const sharedKey = (_ctx, tracker, name) => `${name}:${tracker}`;
const userTracker = (jwtSecret) => (req) => {
    const match = /^Bearer (.+)$/i.exec(String(req.headers?.authorization ?? ''));
    if (match) {
        try {
            const payload = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
            if (typeof payload.sub === 'string')
                return `user:${payload.sub}`;
        }
        catch {
        }
    }
    return `ip:${req.ip}`;
};
exports.userTracker = userTracker;
function buildThrottlers(env) {
    return [
        { name: 'default', ttl: MINUTE, limit: env.THROTTLE_DEFAULT_LIMIT },
        { name: 'login-ip', ttl: 15 * MINUTE, limit: env.THROTTLE_LOGIN_IP_LIMIT, blockDuration: 15 * MINUTE, skipIf: onlyFor('login') },
        { name: 'login-phone', ttl: 15 * MINUTE, limit: env.THROTTLE_LOGIN_PHONE_LIMIT, blockDuration: 30 * MINUTE, getTracker: exports.phoneTracker, skipIf: onlyFor('login') },
        { name: 'register', ttl: HOUR, limit: env.THROTTLE_REGISTER_LIMIT, generateKey: sharedKey, skipIf: onlyFor('register') },
        { name: 'upload', ttl: MINUTE, limit: env.THROTTLE_UPLOAD_LIMIT, skipIf: onlyFor('upload') },
        { name: 'booking', ttl: MINUTE, limit: env.THROTTLE_BOOKING_LIMIT, skipIf: onlyFor('booking') },
        { name: 'payment', ttl: MINUTE, limit: env.THROTTLE_PAYMENT_LIMIT, generateKey: sharedKey, skipIf: onlyFor('payment') },
        { name: 'forgot-ip', ttl: HOUR, limit: env.THROTTLE_FORGOT_IP_LIMIT, skipIf: onlyFor('forgot') },
        { name: 'forgot-phone', ttl: HOUR, limit: env.THROTTLE_FORGOT_PHONE_LIMIT, getTracker: exports.phoneTracker, skipIf: onlyFor('forgot') },
        { name: 'forgot-cooldown', ttl: env.OTP_RESEND_COOLDOWN_SECONDS * 1000, limit: 1, getTracker: exports.phoneTracker, skipIf: onlyFor('forgot') },
        { name: 'verify-ip', ttl: 15 * MINUTE, limit: env.THROTTLE_VERIFY_IP_LIMIT, blockDuration: 15 * MINUTE, skipIf: onlyFor('verify') },
        { name: 'verify-phone', ttl: 15 * MINUTE, limit: env.THROTTLE_VERIFY_PHONE_LIMIT, blockDuration: 30 * MINUTE, getTracker: exports.phoneTracker, skipIf: onlyFor('verify') },
        { name: 'reset-ip', ttl: 15 * MINUTE, limit: env.THROTTLE_RESET_LIMIT, blockDuration: 15 * MINUTE, skipIf: onlyFor('reset') },
        { name: 'location', ttl: MINUTE, limit: env.THROTTLE_LOCATION_LIMIT, getTracker: (0, exports.userTracker)(env.JWT_SECRET), skipIf: onlyFor('location') },
        { name: 'telegram', ttl: HOUR, limit: env.THROTTLE_TELEGRAM_LIMIT, getTracker: (0, exports.userTracker)(env.JWT_SECRET), skipIf: onlyFor('telegram') },
        { name: 'review', ttl: HOUR, limit: env.THROTTLE_REVIEW_LIMIT, getTracker: (0, exports.userTracker)(env.JWT_SECRET), skipIf: onlyFor('review') },
        { name: 'review-read', ttl: MINUTE, limit: env.THROTTLE_REVIEW_READ_LIMIT, skipIf: onlyFor('reviewRead') },
        { name: 'pwchange', ttl: 15 * MINUTE, limit: env.THROTTLE_CHANGE_PASSWORD_LIMIT, blockDuration: 30 * MINUTE, getTracker: (0, exports.userTracker)(env.JWT_SECRET), skipIf: onlyFor('pwchange') },
    ];
}
//# sourceMappingURL=throttling.js.map