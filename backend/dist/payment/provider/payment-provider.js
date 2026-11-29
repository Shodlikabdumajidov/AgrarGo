"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SimulatedPaymentProvider = exports.PAYMENT_PROVIDER = void 0;
const crypto_1 = require("crypto");
exports.PAYMENT_PROVIDER = 'PAYMENT_PROVIDER_ADAPTER';
class SimulatedPaymentProvider {
    constructor() {
        this.name = 'simulated';
        this.ref = (kind) => `SIM-${kind}-${(0, crypto_1.randomBytes)(6).toString('hex')}`;
    }
    async charge() { return { ref: this.ref('CHG') }; }
    async payout() { return { ref: this.ref('OUT') }; }
    async refund() { return { ref: this.ref('REF') }; }
}
exports.SimulatedPaymentProvider = SimulatedPaymentProvider;
//# sourceMappingURL=payment-provider.js.map