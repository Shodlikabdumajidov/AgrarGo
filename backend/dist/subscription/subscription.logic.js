"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trialEndsFromNow = exports.addDays = exports.ALLOWED_MONTHS = exports.MONTHLY_PRICE_UZS = exports.EXPIRING_SOON_DAYS = exports.PERIOD_DAYS = exports.TRIAL_DAYS = void 0;
exports.computeSubscription = computeSubscription;
const client_1 = require("@prisma/client");
exports.TRIAL_DAYS = 30;
exports.PERIOD_DAYS = 30;
exports.EXPIRING_SOON_DAYS = 7;
exports.MONTHLY_PRICE_UZS = {
    [client_1.Role.FARMER]: 49_000,
    [client_1.Role.DRIVER]: 79_000,
    [client_1.Role.MARKET]: 149_000,
};
exports.ALLOWED_MONTHS = [1, 3, 6, 12];
const DAY_MS = 24 * 60 * 60 * 1000;
const addDays = (d, days) => new Date(d.getTime() + days * DAY_MS);
exports.addDays = addDays;
const trialEndsFromNow = (from = new Date()) => (0, exports.addDays)(from, exports.TRIAL_DAYS);
exports.trialEndsFromNow = trialEndsFromNow;
function computeSubscription(user, now = new Date()) {
    const priceUzs = exports.MONTHLY_PRICE_UZS[user.role] ?? null;
    const trialEndsAt = user.trialEndsAt ?? null;
    const subscriptionEndsAt = user.subscriptionEndsAt ?? null;
    if (priceUzs === null) {
        return { state: 'EXEMPT', hasAccess: true, role: user.role, priceUzs, trialEndsAt, subscriptionEndsAt, accessEndsAt: null, daysLeft: 0, expiringSoon: false };
    }
    const ends = [trialEndsAt, subscriptionEndsAt].filter((d) => !!d);
    const accessEndsAt = ends.length ? new Date(Math.max(...ends.map((d) => d.getTime()))) : null;
    const hasAccess = !!accessEndsAt && accessEndsAt.getTime() > now.getTime();
    const paidActive = !!subscriptionEndsAt && subscriptionEndsAt.getTime() > now.getTime();
    const state = !hasAccess ? 'EXPIRED' : paidActive ? 'ACTIVE' : 'TRIAL';
    const daysLeft = hasAccess ? Math.ceil((accessEndsAt.getTime() - now.getTime()) / DAY_MS) : 0;
    return { state, hasAccess, role: user.role, priceUzs, trialEndsAt, subscriptionEndsAt, accessEndsAt, daysLeft, expiringSoon: hasAccess && daysLeft <= exports.EXPIRING_SOON_DAYS };
}
//# sourceMappingURL=subscription.logic.js.map