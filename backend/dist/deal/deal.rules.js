"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.disputeDeadlineOf = exports.canTransition = exports.LOADING_PHOTO_FIELDS = exports.REQUIRED_LOADING_PHOTOS = exports.DISPUTE_WINDOW_MS = exports.DEPOSIT_MAX = exports.DEPOSIT_MIN = void 0;
exports.allowedSpoilagePercent = allowedSpoilagePercent;
exports.splitDeposit = splitDeposit;
exports.disputeVerdict = disputeVerdict;
const client_1 = require("@prisma/client");
function allowedSpoilagePercent(category, name) {
    const t = `${category ?? ''} ${name ?? ''}`.toLowerCase();
    if (/pomidor|tomat|помидор|томат/.test(t))
        return 12;
    if (/kartoshk|картош|картоф|potato/.test(t))
        return 3;
    return 5;
}
exports.DEPOSIT_MIN = 10;
exports.DEPOSIT_MAX = 20;
exports.DISPUTE_WINDOW_MS = 2 * 3_600_000;
exports.REQUIRED_LOADING_PHOTOS = 3;
exports.LOADING_PHOTO_FIELDS = ['overview', 'closeup', 'scale'];
const NEXT = {
    DEPOSIT_PENDING: ['DEPOSIT_PAID', 'CANCELLED'],
    DEPOSIT_PAID: ['LOADED', 'CANCELLED'],
    LOADED: ['DELIVERED', 'CANCELLED'],
    DELIVERED: ['FINAL_PENDING', 'COMPLETED', 'CANCELLED'],
    FINAL_PENDING: ['COMPLETED', 'CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
};
const canTransition = (from, to) => NEXT[from].includes(to);
exports.canTransition = canTransition;
function splitDeposit(total, percent) {
    const t = new client_1.Prisma.Decimal(total);
    const depositAmount = t.mul(percent).div(100).toDecimalPlaces(0, client_1.Prisma.Decimal.ROUND_HALF_UP);
    return { depositAmount, remainingAmount: t.sub(depositAmount) };
}
const disputeDeadlineOf = (deliveredAt) => new Date(deliveredAt.getTime() + exports.DISPUTE_WINDOW_MS);
exports.disputeDeadlineOf = disputeDeadlineOf;
function disputeVerdict(o) {
    if (!o.deadline)
        return { ok: false, reason: 'NOT_DELIVERED' };
    if (o.receiptAcceptedAt)
        return { ok: false, reason: 'CLOSED_ACCEPTED' };
    if (o.now.getTime() > o.deadline.getTime())
        return { ok: false, reason: 'CLOSED_DEADLINE' };
    if (o.spoilagePercent <= o.allowedPercent)
        return { ok: false, reason: 'WITHIN_ALLOWED' };
    return { ok: true };
}
//# sourceMappingURL=deal.rules.js.map