"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const deal_rules_1 = require("./deal.rules");
describe('splitDeposit (Decimal, float xatosiz)', () => {
    it("bo'nak + qoldiq = jami aniq tenglik, ROUND_HALF_UP", () => {
        for (const [total, pct] of [['1005', 15], ['12345.67', 15], ['0.1', 10], ['999999999999.99', 20], ['1003.33', 15]]) {
            const r = (0, deal_rules_1.splitDeposit)(total, pct);
            expect(r.depositAmount.add(r.remainingAmount).equals(new client_1.Prisma.Decimal(total))).toBe(true);
            expect(r.depositAmount.decimalPlaces()).toBe(0);
        }
        expect((0, deal_rules_1.splitDeposit)('1005', 15).depositAmount.toString()).toBe('151');
        expect((0, deal_rules_1.splitDeposit)('1010', 15).depositAmount.toString()).toBe('152');
    });
});
//# sourceMappingURL=split-deposit.spec.js.map