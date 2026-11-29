"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const cashback_math_1 = require("./cashback.math");
const sum = (a) => a.reduce((x, y) => x.add(y), new client_1.Prisma.Decimal(0));
describe('cashback.math', () => {
    it('cashbackAmount: foiz, tiyingacha pastga', () => {
        expect((0, cashback_math_1.cashbackAmount)(90000, 1).toFixed(2)).toBe('900.00');
        expect((0, cashback_math_1.cashbackAmount)('12345.67', 1).toFixed(2)).toBe('123.45');
        expect((0, cashback_math_1.cashbackAmount)(1000, 0).toFixed(2)).toBe('0.00');
        expect((0, cashback_math_1.cashbackAmount)(0, 5).toFixed(2)).toBe('0.00');
    });
    it("maxSpendable: balans va xizmat haqi chegarasi", () => {
        expect((0, cashback_math_1.maxSpendable)(5000, 2700, 100).toFixed(2)).toBe('2700.00');
        expect((0, cashback_math_1.maxSpendable)(1000, 2700, 100).toFixed(2)).toBe('1000.00');
        expect((0, cashback_math_1.maxSpendable)(5000, 2700, 50).toFixed(2)).toBe('1350.00');
        expect((0, cashback_math_1.maxSpendable)(0, 2700, 100).toFixed(2)).toBe('0.00');
        expect((0, cashback_math_1.maxSpendable)(5000, 2700, 0).toFixed(2)).toBe('0.00');
    });
    it("allocateCashback: yig'indi aniq, hech biri sig'imdan oshmaydi", () => {
        const caps = [2700, 1300, 500];
        for (const total of [0, 1, 999.99, 2000, 4500, 9999]) {
            const parts = (0, cashback_math_1.allocateCashback)(total, caps);
            expect(sum(parts).toFixed(2)).toBe(client_1.Prisma.Decimal.min(total, 4500).toFixed(2));
            parts.forEach((p, i) => expect(p.lte(caps[i])).toBe(true));
        }
        expect((0, cashback_math_1.allocateCashback)(100, [0, 0]).every((p) => p.eq(0))).toBe(true);
    });
});
//# sourceMappingURL=cashback.math.spec.js.map