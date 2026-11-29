"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const escrow_math_1 = require("./escrow-math");
const D = (v) => new client_1.Prisma.Decimal(v);
const base = { amount: 1_000_000, deliveryFee: 50_000, serviceFee: 20_000, feeAmount: 0, cashbackUsed: 0, isLocal: false };
describe('Escrow qayta hisoblash matematikasi', () => {
    it("50 ta qutidan 5 tasi: xaridorga 10% qaytadi, fermerga 90% qoladi", () => {
        const r = (0, escrow_math_1.damageRefund)(base, 5, 50, 'KEEP');
        expect(r.goods.toString()).toBe('100000');
        expect(D(base.amount).sub(r.goods).toString()).toBe('900000');
        expect(r.delivery.toString()).toBe('0');
        expect(r.service.toString()).toBe('2000');
        expect(r.refund.toString()).toBe('102000');
    });
    it("yo'l haqi PRORATE: tashilmagan yuk uchun nisbatan qirqiladi", () => {
        expect((0, escrow_math_1.damageRefund)(base, 5, 50, 'PRORATE').delivery.toString()).toBe('5000');
    });
    it('chakana buyurtmada faqat mahsulot qaytadi; keshbek ishlatilgan bo\'lsa komissiya o\'zgarmaydi', () => {
        expect((0, escrow_math_1.damageRefund)({ ...base, isLocal: true }, 5, 50, 'PRORATE')).toMatchObject({ delivery: D(0), service: D(0) });
        expect((0, escrow_math_1.damageRefund)({ ...base, cashbackUsed: 1000 }, 5, 50, 'KEEP').service.toString()).toBe('0');
    });
    it("yaxlitlashda summa yo'qolmaydi: qaytarilgan + qolgan = asl", () => {
        for (const [amt, d, t] of [[100, 1, 3], [333.33, 2, 7], [999999.99, 13, 17]]) {
            const r = (0, escrow_math_1.damageRefund)({ ...base, amount: amt }, d, t, 'KEEP');
            expect(r.goods.add(D(amt).sub(r.goods)).toString()).toBe(D(amt).toString());
            expect(r.goods.lte(amt)).toBe(true);
        }
    });
    it("noto'g'ri qiymatlar rad etiladi", () => {
        for (const [d, t] of [[0, 10], [10, 10], [11, 10], [1, 1], [1.5, 10]])
            expect(() => (0, escrow_math_1.damageRefund)(base, d, t, 'KEEP')).toThrow(RangeError);
    });
    it('qadoqlash haqi: navbat bilan, fermer ulushidan oshmaydi', () => {
        const dues = [{ id: 'a', due: 30_000 }, { id: 'b', due: 50_000 }];
        expect((0, escrow_math_1.packagingDeductions)(100_000, dues).total.toString()).toBe('80000');
        const part = (0, escrow_math_1.packagingDeductions)(40_000, dues);
        expect(part.items.map((x) => [x.id, x.take.toString()])).toEqual([['a', '30000'], ['b', '10000']]);
        expect((0, escrow_math_1.packagingDeductions)(0, dues).items).toHaveLength(0);
        expect((0, escrow_math_1.packagingDeductions)(1000, []).total.toString()).toBe('0');
    });
});
//# sourceMappingURL=escrow-math.spec.js.map