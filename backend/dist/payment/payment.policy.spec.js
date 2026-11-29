"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const client_2 = require("@prisma/client");
const payment_factory_1 = require("./payment.factory");
const payment_policy_1 = require("./payment.policy");
const NOW = new Date('2026-10-20T12:00:00Z');
const hoursAgo = (h) => new Date(NOW.getTime() - h * 3_600_000);
const ctx = (over = {}) => ({
    paymentStatus: client_1.PaymentStatus.HELD, shipmentStatus: client_1.ShipmentStatus.OPEN, deliveredAt: null, now: NOW, graceHours: 72, ...over,
});
const delivered = (hours, over = {}) => ctx({ shipmentStatus: client_1.ShipmentStatus.DELIVERED, deliveredAt: hoursAgo(hours), ...over });
describe('computeAmount', () => {
    it('miqdor x narx, 2 xonagacha yaxlitlanadi', () => {
        expect((0, payment_factory_1.computeAmount)(150.5, 4500).toFixed(2)).toBe('677250.00');
        expect((0, payment_factory_1.computeAmount)('0.01', '0.01').toFixed(2)).toBe('0.00');
        expect((0, payment_factory_1.computeAmount)('0.03', '0.05').toFixed(2)).toBe('0.00');
        expect((0, payment_factory_1.computeAmount)('1.15', '0.50').toFixed(2)).toBe('0.58');
    });
    it("katta qiymatlarda aniqlikni yo'qotmaydi (float emas)", () => {
        expect((0, payment_factory_1.computeAmount)('9999999999.99', '9999999999.99').toFixed(2)).toBe('99999999999800000000.00');
        expect((0, payment_factory_1.computeAmount)(new client_2.Prisma.Decimal('0.1'), '0.2').toFixed(2)).toBe('0.02');
    });
});
describe("payDecision", () => {
    it("faqat xaridor, faqat kutilayotgan to'lov", () => {
        expect((0, payment_policy_1.payDecision)('MARKET', ctx({ paymentStatus: client_1.PaymentStatus.PENDING })).allowed).toBe(true);
        expect((0, payment_policy_1.payDecision)('FARMER', ctx({ paymentStatus: client_1.PaymentStatus.PENDING })).allowed).toBe(false);
        expect((0, payment_policy_1.payDecision)('ADMIN', ctx({ paymentStatus: client_1.PaymentStatus.PENDING })).allowed).toBe(false);
        for (const status of [client_1.PaymentStatus.HELD, client_1.PaymentStatus.RELEASED, client_1.PaymentStatus.REFUNDED, client_1.PaymentStatus.CANCELLED]) {
            expect((0, payment_policy_1.payDecision)('MARKET', ctx({ paymentStatus: status })).allowed).toBe(false);
        }
    });
});
describe('releaseDecision', () => {
    it("escrow'da bo'lmagan to'lovni hech kim chiqara olmaydi (admin ham)", () => {
        for (const status of [client_1.PaymentStatus.PENDING, client_1.PaymentStatus.RELEASED, client_1.PaymentStatus.REFUNDED, client_1.PaymentStatus.CANCELLED]) {
            for (const actor of ['MARKET', 'FARMER', 'ADMIN']) {
                expect((0, payment_policy_1.releaseDecision)(actor, delivered(1000, { paymentStatus: status })).allowed).toBe(false);
            }
        }
    });
    it('yuk yetkazilmaguncha xaridor va fermer chiqara olmaydi, admin mumkin', () => {
        for (const shipmentStatus of [client_1.ShipmentStatus.OPEN, client_1.ShipmentStatus.LOADING, client_1.ShipmentStatus.IN_TRANSIT, null]) {
            expect((0, payment_policy_1.releaseDecision)('MARKET', ctx({ shipmentStatus })).allowed).toBe(false);
            expect((0, payment_policy_1.releaseDecision)('FARMER', ctx({ shipmentStatus })).allowed).toBe(false);
            expect((0, payment_policy_1.releaseDecision)('ADMIN', ctx({ shipmentStatus })).allowed).toBe(true);
        }
    });
    it("xaridor yetkazilgach darhol tasdiqlay oladi", () => {
        expect((0, payment_policy_1.releaseDecision)('MARKET', delivered(0)).allowed).toBe(true);
    });
    it("fermer faqat himoya muddati (72 soat) o'tgach oladi", () => {
        const early = (0, payment_policy_1.releaseDecision)('FARMER', delivered(10));
        expect(early.allowed).toBe(false);
        expect(early).toMatchObject({ reason: expect.stringMatching(/72 soat kutiladi.*62 soat/) });
        expect((0, payment_policy_1.releaseDecision)('FARMER', delivered(71.9)).allowed).toBe(false);
        expect((0, payment_policy_1.releaseDecision)('FARMER', delivered(72)).allowed).toBe(true);
        expect((0, payment_policy_1.releaseDecision)('FARMER', delivered(500)).allowed).toBe(true);
    });
    it("himoya muddati 0 bo'lsa fermer darhol oladi; yetkazilgan vaqt yo'q bo'lsa rad etiladi", () => {
        expect((0, payment_policy_1.releaseDecision)('FARMER', delivered(0, { graceHours: 0 })).allowed).toBe(true);
        expect((0, payment_policy_1.releaseDecision)('FARMER', ctx({ shipmentStatus: client_1.ShipmentStatus.DELIVERED, deliveredAt: null })).allowed).toBe(false);
    });
});
describe('refundDecision', () => {
    describe("to'lanmagan (PENDING)", () => {
        it('xaridor, fermer va admin pul harakatisiz bekor qila oladi (CANCELLED)', () => {
            for (const actor of ['MARKET', 'FARMER', 'ADMIN']) {
                expect((0, payment_policy_1.refundDecision)(actor, ctx({ paymentStatus: client_1.PaymentStatus.PENDING }))).toEqual({ allowed: true, effect: 'CANCEL_ORDER', target: client_1.PaymentStatus.CANCELLED });
            }
        });
    });
    describe("escrow'da (HELD)", () => {
        it("xaridor faqat haydovchi biriktirilmagan (OPEN) yukni bekor qila oladi", () => {
            expect((0, payment_policy_1.refundDecision)('MARKET', ctx({ shipmentStatus: client_1.ShipmentStatus.OPEN }))).toEqual({ allowed: true, effect: 'CANCEL_ORDER', target: client_1.PaymentStatus.REFUNDED });
            for (const s of [client_1.ShipmentStatus.LOADING, client_1.ShipmentStatus.IN_TRANSIT, client_1.ShipmentStatus.DELIVERED]) {
                expect((0, payment_policy_1.refundDecision)('MARKET', ctx({ shipmentStatus: s })).allowed).toBe(false);
            }
        });
        it("fermer yo'lga chiqmaguncha (OPEN, LOADING) qaytara oladi, keyin faqat admin", () => {
            expect((0, payment_policy_1.refundDecision)('FARMER', ctx({ shipmentStatus: client_1.ShipmentStatus.OPEN })).allowed).toBe(true);
            expect((0, payment_policy_1.refundDecision)('FARMER', ctx({ shipmentStatus: client_1.ShipmentStatus.LOADING })).allowed).toBe(true);
            expect((0, payment_policy_1.refundDecision)('FARMER', ctx({ shipmentStatus: client_1.ShipmentStatus.IN_TRANSIT })).allowed).toBe(false);
            expect((0, payment_policy_1.refundDecision)('FARMER', ctx({ shipmentStatus: client_1.ShipmentStatus.DELIVERED })).allowed).toBe(false);
        });
        it("admin istalgan paytda qaytaradi; yo'lda/yetkazilgan yukda buyurtmaga tegmaydi (MONEY_ONLY)", () => {
            expect((0, payment_policy_1.refundDecision)('ADMIN', ctx({ shipmentStatus: client_1.ShipmentStatus.OPEN }))).toMatchObject({ allowed: true, effect: 'CANCEL_ORDER' });
            expect((0, payment_policy_1.refundDecision)('ADMIN', ctx({ shipmentStatus: client_1.ShipmentStatus.LOADING }))).toMatchObject({ allowed: true, effect: 'CANCEL_ORDER' });
            expect((0, payment_policy_1.refundDecision)('ADMIN', ctx({ shipmentStatus: client_1.ShipmentStatus.IN_TRANSIT }))).toMatchObject({ allowed: true, effect: 'MONEY_ONLY' });
            expect((0, payment_policy_1.refundDecision)('ADMIN', delivered(1))).toMatchObject({ allowed: true, effect: 'MONEY_ONLY', target: client_1.PaymentStatus.REFUNDED });
        });
    });
    it("yopilgan to'lovlar (RELEASED, REFUNDED, CANCELLED) qayta qaytarilmaydi", () => {
        for (const status of [client_1.PaymentStatus.RELEASED, client_1.PaymentStatus.REFUNDED, client_1.PaymentStatus.CANCELLED]) {
            for (const actor of ['MARKET', 'FARMER', 'ADMIN']) {
                expect((0, payment_policy_1.refundDecision)(actor, ctx({ paymentStatus: status })).allowed).toBe(false);
            }
        }
    });
});
//# sourceMappingURL=payment.policy.spec.js.map