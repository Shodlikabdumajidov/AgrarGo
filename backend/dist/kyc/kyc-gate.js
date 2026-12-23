"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.KYC_MESSAGE = void 0;
exports.assertKycForPayment = assertKycForPayment;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const log_1 = require("../common/log");
exports.KYC_MESSAGE = "Birinchi to'lov yoki bitimni tasdiqlashdan oldin shaxsingizni tasdiqlang: Profil → Hujjatlar (KYC) bo'limiga hujjat yuklang";
async function assertKycForPayment(prisma, env, userId, step = 'payment') {
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { kycStatus: true, role: true } });
    if (!u || u.kycStatus === client_1.KycStatus.VERIFIED)
        return true;
    if (u.kycStatus === client_1.KycStatus.PENDING) {
        (0, log_1.logEvent)('payment', 'kyc_pending_bypass', { userId, role: u.role, step, mode: env.KYC_ENFORCE_MODE }, 'warn');
        return true;
    }
    (0, log_1.logEvent)('payment', 'kyc_missing', { userId, role: u.role, kycStatus: u.kycStatus, step, mode: env.KYC_ENFORCE_MODE }, 'warn');
    if (env.KYC_ENFORCE_MODE === 'strict')
        throw new common_1.ForbiddenException(exports.KYC_MESSAGE);
    return false;
}
//# sourceMappingURL=kyc-gate.js.map