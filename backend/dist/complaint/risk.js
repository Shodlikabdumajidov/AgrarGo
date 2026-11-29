"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RISK_MESSAGE = exports.BAN_POINTS = exports.RISK_WARNING_POINTS = void 0;
exports.assertRiskAcknowledged = assertRiskAcknowledged;
const common_1 = require("@nestjs/common");
exports.RISK_WARNING_POINTS = 2;
exports.BAN_POINTS = 5;
const RISK_MESSAGE = (points) => `DQQ OGOHLANTIRISHI: Ushbu hamkor shartnoma majburiyatlarini buzganligi va asossiz bekor qilishlar sababli platforma xavfsizlik tizimi tomonidan red-flag (${points}/${exports.BAN_POINTS} qizil daraja) olgan. Ushbu hamkor bilan ishlash yuqori moliyaviy va logistik xavf tug'dirishi mumkin. Ishlashni tasdiqlaysizmi?`;
exports.RISK_MESSAGE = RISK_MESSAGE;
function assertRiskAcknowledged(partnerPoints, acknowledged) {
    const p = partnerPoints ?? 0;
    if (p >= exports.RISK_WARNING_POINTS && !acknowledged) {
        throw new common_1.ConflictException({ statusCode: 409, error: 'Conflict', code: 'RISK_WARNING', penaltyPoints: p, message: (0, exports.RISK_MESSAGE)(p) });
    }
}
//# sourceMappingURL=risk.js.map