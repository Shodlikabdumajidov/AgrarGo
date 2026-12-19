"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const escrow_math_1 = require("./escrow-math");
const D = (v) => new client_1.Prisma.Decimal(v);
describe('partialSplit: zero-leakage (fermerPayout + buyerRefund === totalProductAmount)', () => {
    it("5000 kg dan 4600 kg qabul: 4600/5000 fermerga, 400/5000 xaridorga; yig'indi aynan teng", () => {
        const r = (0, escrow_math_1.partialSplit)({ totalProductAmount: '15000000', totalQuantity: 5000, acceptedQuantity: 4600, deliveryFee: '800000', reason: 'LOW_QUALITY' });
        expect(r.fermerPayout.toString()).toBe('13800000');
        expect(r.buyerRefund.toString()).toBe('1200000');
        expect(r.rejectedQuantity.toString()).toBe('400');
        expect(r.fermerPayout.add(r.buyerRefund).eq('15000000')).toBe(true);
        expect(r.driverPayout.toString()).toBe('800000');
        expect(r.driverHold.toString()).toBe('0');
    });
    it("tiyingacha yaxlitlashda ham 1 tiyin yo'qolmaydi: 1000 ta tasodifiy holat", () => {
        let seed = 12345;
        const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        for (let n = 0; n < 1000; n++) {
            const total = Math.round((1 + rnd() * 30000) * 100) / 100, accepted = Math.floor(rnd() * total * 100) / 100, amount = Math.round(rnd() * 5e9) / 100;
            const r = (0, escrow_math_1.partialSplit)({ totalProductAmount: D(amount), totalQuantity: D(total), acceptedQuantity: D(accepted), deliveryFee: D(Math.round(rnd() * 1e8) / 100), reason: 'SHORTAGE' });
            expect(r.fermerPayout.add(r.buyerRefund).eq(amount)).toBe(true);
            expect(r.fermerPayout.gte(0) && r.buyerRefund.gte(0)).toBe(true);
            expect(r.fermerPayout.decimalPlaces()).toBeLessThanOrEqual(2);
        }
    });
    it("yarim tiyin yuqoriga yaxlitlanadi (HALF_UP): 100.01 * 1/3", () => {
        const r = (0, escrow_math_1.partialSplit)({ totalProductAmount: '100.01', totalQuantity: 3, acceptedQuantity: 1, deliveryFee: 0, reason: 'SHORTAGE' });
        expect(r.fermerPayout.toString()).toBe('33.34');
        expect(r.buyerRefund.toString()).toBe('66.67');
    });
    it("to'liq rad etish (0 kg qabul): fermerga 0, hammasi xaridorga", () => {
        const r = (0, escrow_math_1.partialSplit)({ totalProductAmount: '1000.50', totalQuantity: 10, acceptedQuantity: 0, deliveryFee: 0, reason: 'LOW_QUALITY' });
        expect(r.fermerPayout.toString()).toBe('0');
        expect(r.buyerRefund.toString()).toBe('1000.5');
    });
    it("haydovchi: DAMAGED_IN_TRANSIT bo'lsa 15% ushlanma, qolgani darhol; boshqa sabablarda 100%", () => {
        const base = { totalProductAmount: '1000000', totalQuantity: 100, acceptedQuantity: 90, deliveryFee: '333333.33' };
        const d = (0, escrow_math_1.partialSplit)({ ...base, reason: 'DAMAGED_IN_TRANSIT' });
        expect(escrow_math_1.DRIVER_HOLD_RATE.toString()).toBe('0.15');
        expect(d.driverHold.toString()).toBe('50000');
        expect(d.driverPayout.toString()).toBe('283333.33');
        expect(d.driverHold.add(d.driverPayout).eq('333333.33')).toBe(true);
        for (const reason of ['LOW_QUALITY', 'SHORTAGE']) {
            const x = (0, escrow_math_1.partialSplit)({ ...base, reason });
            expect(x.driverHold.toString()).toBe('0');
            expect(x.driverPayout.toString()).toBe('333333.33');
        }
    });
    it("noto'g'ri kirishlar rad etiladi", () => {
        const b = { totalProductAmount: 1000, totalQuantity: 10, deliveryFee: 0, reason: 'SHORTAGE' };
        expect(() => (0, escrow_math_1.partialSplit)({ ...b, acceptedQuantity: 10 })).toThrow(RangeError);
        expect(() => (0, escrow_math_1.partialSplit)({ ...b, acceptedQuantity: 11 })).toThrow(RangeError);
        expect(() => (0, escrow_math_1.partialSplit)({ ...b, acceptedQuantity: -1 })).toThrow(RangeError);
        expect(() => (0, escrow_math_1.partialSplit)({ ...b, acceptedQuantity: '1.005' })).toThrow(RangeError);
        expect(() => (0, escrow_math_1.partialSplit)({ ...b, totalQuantity: 0, acceptedQuantity: 0 })).toThrow(RangeError);
    });
});
describe('percentSplit: moderator qarori', () => {
    it("foiz bo'yicha fermer/xaridor, yig'indi aynan teng; DAMAGED_IN_TRANSIT'da ushlanma", () => {
        for (const p of [0, 1, 33, 50, 99, 100]) {
            const r = (0, escrow_math_1.percentSplit)('12345678.91', p, '500000', 'DAMAGED_IN_TRANSIT');
            expect(r.fermerPayout.add(r.buyerRefund).eq('12345678.91')).toBe(true);
            expect(r.driverHold.toString()).toBe('75000');
            expect(r.driverPayout.toString()).toBe('425000');
        }
        expect((0, escrow_math_1.percentSplit)(1000, 70, 0, 'LOW_QUALITY').fermerPayout.toString()).toBe('700');
    });
    it("foiz 0..100 butun son bo'lishi shart", () => {
        for (const p of [-1, 101, 50.5, NaN])
            expect(() => (0, escrow_math_1.percentSplit)(1000, p, 0, 'SHORTAGE')).toThrow(RangeError);
    });
});
//# sourceMappingURL=partial-escrow.spec.js.map