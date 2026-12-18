"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.publicUser = publicUser;
function publicUser(user) {
    const { passwordHash, telegramChatId, telegramAuthToken, telegramAuthTokenExpiresAt, telegramLinkedAt, ...safe } = user;
    return { ...safe, telegramLinked: !!telegramChatId };
}
//# sourceMappingURL=public-user.js.map