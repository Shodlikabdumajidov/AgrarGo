"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ebol_otp_1 = require("./ebol-otp");
describe('e-BOL OTP yordamchilari', () => {
    it('kod har doim 4 xonali raqam', () => {
        for (let i = 0; i < 200; i++)
            expect((0, ebol_otp_1.generatePickupCode)()).toMatch(/^\d{4}$/);
    });
    it("hash kodga, turga, id va kalitga bog'liq; faqat to'g'ri kod mos keladi", () => {
        const h = (0, ebol_otp_1.hashPickupCode)('secret', 'SHIPMENT', 'id-1', '4821');
        expect(h).toMatch(/^[0-9a-f]{64}$/);
        expect((0, ebol_otp_1.pickupCodeMatches)('secret', 'SHIPMENT', 'id-1', '4821', h)).toBe(true);
        expect((0, ebol_otp_1.pickupCodeMatches)('secret', 'SHIPMENT', 'id-1', '4822', h)).toBe(false);
        expect((0, ebol_otp_1.pickupCodeMatches)('secret', 'SHIPMENT', 'id-2', '4821', h)).toBe(false);
        expect((0, ebol_otp_1.pickupCodeMatches)('secret', 'LOCAL', 'id-1', '4821', h)).toBe(false);
        expect((0, ebol_otp_1.pickupCodeMatches)('other', 'SHIPMENT', 'id-1', '4821', h)).toBe(false);
        expect((0, ebol_otp_1.pickupCodeMatches)('secret', 'SHIPMENT', 'id-1', '4821', 'zz')).toBe(false);
    });
    it('shartnoma izi barqaror va har bir maydonga sezgir', () => {
        const p = { kind: 'SHIPMENT', refId: 'a', driverId: 'd', farmerId: 'f', signedAt: new Date('2026-01-01T00:00:00Z') };
        expect((0, ebol_otp_1.contractFingerprint)(p)).toBe((0, ebol_otp_1.contractFingerprint)({ ...p }));
        expect((0, ebol_otp_1.contractFingerprint)(p)).not.toBe((0, ebol_otp_1.contractFingerprint)({ ...p, farmerId: 'x' }));
        expect((0, ebol_otp_1.contractFingerprint)(p)).not.toBe((0, ebol_otp_1.contractFingerprint)({ ...p, signedAt: new Date('2026-01-01T00:00:01Z') }));
    });
    it('telefon maskalanadi', () => expect((0, ebol_otp_1.maskPhone)('+998901234567')).toBe('+998901***67'));
});
//# sourceMappingURL=ebol-otp.spec.js.map