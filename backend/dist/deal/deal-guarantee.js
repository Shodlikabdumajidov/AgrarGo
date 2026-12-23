"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEPOSIT_GUARANTEED_STAGES = void 0;
exports.isDepositGuaranteed = isDepositGuaranteed;
const client_1 = require("@prisma/client");
exports.DEPOSIT_GUARANTEED_STAGES = [client_1.DealStage.DEPOSIT_PAID, client_1.DealStage.LOADED, client_1.DealStage.DELIVERED, client_1.DealStage.FINAL_PENDING, client_1.DealStage.COMPLETED];
function isDepositGuaranteed(b) {
    return !!b && !!b.stagedPayment && !!b.dealStage && exports.DEPOSIT_GUARANTEED_STAGES.includes(b.dealStage);
}
//# sourceMappingURL=deal-guarantee.js.map