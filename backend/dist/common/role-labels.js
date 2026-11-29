"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.roleTakenMessage = exports.ROLE_LABEL = void 0;
exports.ROLE_LABEL = {
    FARMER: 'Fermer',
    DRIVER: 'Haydovchi',
    MARKET: 'Market',
    ADMIN: 'Admin',
    DISPATCHER: 'Dispetcher',
    CONSUMER: 'Xaridor',
    AGRO_SUPPLIER: 'Agro-Store sotuvchisi',
};
const roleTakenMessage = (role) => `Ushbu raqam allaqachon ${exports.ROLE_LABEL[role]} sifatida ro'yxatdan o'tgan`;
exports.roleTakenMessage = roleTakenMessage;
//# sourceMappingURL=role-labels.js.map