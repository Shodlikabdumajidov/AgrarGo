"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertKycForPayment = assertKycForPayment;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
async function assertKycForPayment(prisma, env, userId) {
    if (!env.KYC_REQUIRED_FOR_PAYMENT)
        return;
    const u = await prisma.user.findUnique({ where: { id: userId }, select: { kycStatus: true } });
    if (u && (u.kycStatus === client_1.KycStatus.VERIFIED || u.kycStatus === client_1.KycStatus.PENDING))
        return;
    throw new common_1.ForbiddenException("Birinchi to'lov yoki bitimni tasdiqlashdan oldin shaxsingizni tasdiqlang: Profil → Hujjatlar (KYC) bo'limiga hujjat yuklang");
}
//# sourceMappingURL=kyc-gate.js.map