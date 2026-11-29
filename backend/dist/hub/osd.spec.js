"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const osd_1 = require("./osd");
describe('Master QR / OS&D hisob-kitoblari', () => {
    it('kod formati va noyobligi', () => {
        const set = new Set();
        for (let i = 0; i < 500; i++) {
            const c = (0, osd_1.generateMasterQr)();
            expect(c).toMatch(/^MQ-[A-HJ-NP-Z2-9]{8}$/);
            expect(osd_1.MASTER_QR_PATTERN.test(c)).toBe(true);
            set.add(c);
        }
        expect(set.size).toBe(500);
        expect((0, osd_1.normalizeQr)('  mq-ab cd2345 ')).toBe('MQ-ABCD2345');
    });
    it("50 ta qutidan 5 tasi yaroqsiz: 10% kamayadi, yig'indi saqlanadi", () => {
        expect((0, osd_1.osdSplit)(1000, 50, 5)).toEqual({ goodBoxes: 45, receivedKg: 900, damagedKg: 100 });
        expect((0, osd_1.osdSplit)(1000, 50, 0)).toEqual({ goodBoxes: 50, receivedKg: 1000, damagedKg: 0 });
    });
    it('yaxlitlashda kg yo\'qolmaydi', () => {
        for (const [kg, n, d] of [[100, 3, 1], [333.33, 7, 2], [1, 3, 2], [999.99, 11, 4]]) {
            const r = (0, osd_1.osdSplit)(kg, n, d);
            expect(Math.round((r.receivedKg + r.damagedKg) * 100) / 100).toBe(kg);
            expect(r.receivedKg).toBeGreaterThan(0);
        }
    });
    it('qadoqlash narxi', () => { expect((0, osd_1.packagingFee)(200, 900)).toBe(180000); expect((0, osd_1.packagingFee)(150.5, 3)).toBe(451.5); });
});
//# sourceMappingURL=osd.spec.js.map