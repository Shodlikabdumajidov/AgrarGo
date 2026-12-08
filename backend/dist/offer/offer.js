"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OFFER_EFFECTIVE_FROM = exports.CURRENT_OFFER_VERSION = void 0;
exports.hasAcceptedCurrentOffer = hasAcceptedCurrentOffer;
exports.offerAcceptData = offerAcceptData;
exports.CURRENT_OFFER_VERSION = 'v1.0-2026';
exports.OFFER_EFFECTIVE_FROM = '2026-12-10';
function hasAcceptedCurrentOffer(u) {
    return !!u.offerAccepted && u.offerVersion === exports.CURRENT_OFFER_VERSION;
}
function offerAcceptData(ip, now = new Date()) {
    return { offerAccepted: true, offerVersion: exports.CURRENT_OFFER_VERSION, offerAcceptedAt: now, offerAcceptedIp: ip ? ip.slice(0, 64) : null };
}
//# sourceMappingURL=offer.js.map