"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicUser = publicUser;
const offer_1 = require("../offer/offer");
function publicUser(user) {
    const { passwordHash, telegramChatId, telegramAuthToken, telegramAuthTokenExpiresAt, telegramLinkedAt, ...safe } = user;
    return { ...safe, telegramLinked: !!telegramChatId, offerRequired: !(0, offer_1.hasAcceptedCurrentOffer)(user) };
}
//# sourceMappingURL=public-user.js.map