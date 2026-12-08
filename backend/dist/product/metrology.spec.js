"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const metrology_1 = require("./metrology");
const QR = require('../../../js/qr-code.js');
describe('Raqamli Metrologiya va Standartlashtirish Pasporti (smoke)', () => {
    it('Netto = Brutto - yashiklar soni x tara (GOST 17812-72 / 21133-87), to\'kma yukda tara 0', () => {
        expect((0, metrology_1.computeNet)({ packagingType: 'PLASTIC_CRATE_STD', crateCount: 20, grossWeightKg: 1000 }).netWeightKg).toBe(972);
        expect((0, metrology_1.computeNet)({ packagingType: 'WOOD_CRATE_STD', crateCount: 20, grossWeightKg: 1000 }).netWeightKg).toBe(944);
        expect((0, metrology_1.computeNet)({ packagingType: 'PALLET_BOX_STD', crateCount: 5, grossWeightKg: 1000 }).netWeightKg).toBe(910);
        expect((0, metrology_1.computeNet)({ packagingType: 'BULK_NO_TARE', crateCount: 7, grossWeightKg: 1000 })).toMatchObject({ netWeightKg: 1000, tareKg: 0, crateCount: 0 });
        expect(metrology_1.PACKAGING.PLASTIC_CRATE_STD).toMatchObject({ tareKg: 1.4, standard: 'GOST 17812-72' });
        expect(metrology_1.PACKAGING.PALLET_BOX_STD).toMatchObject({ tareKg: 18, standard: 'GOST 21133-87' });
        expect(() => (0, metrology_1.computeNet)({ packagingType: 'PLASTIC_CRATE_STD', crateCount: 0, grossWeightKg: 100 })).toThrow(metrology_1.MetrologyError);
        expect(() => (0, metrology_1.computeNet)({ packagingType: 'PLASTIC_CRATE_STD', crateCount: 1.5, grossWeightKg: 100 })).toThrow(metrology_1.MetrologyError);
        expect(() => (0, metrology_1.computeNet)({ packagingType: 'PALLET_BOX_STD', crateCount: 10, grossWeightKg: 150 })).toThrow(/Netto/);
    });
    it("e'lon narxi faqat Netto bo'yicha: sotiladigan miqdor (quantityKg) Netto ga tenglashtiriladi", () => {
        const d = (0, metrology_1.metrologyData)({ quantityKg: 1000, packagingType: 'PLASTIC_CRATE_STD', crateCount: 20, grossWeightKg: 1000 });
        expect(d).toMatchObject({ quantityKg: 972, netWeightKg: 972, grossWeightKg: 1000, crateCount: 20, unitTareKg: 1.4 });
        expect(Number(d.quantityKg) * 3000).toBe(2_916_000);
    });
    it("GOST 8.417 (SI): faqat kg / tonna va mm; 'qop', 'chelak' rad etiladi", () => {
        expect((0, metrology_1.weightUnitFactor)('kg')).toBe(1);
        expect((0, metrology_1.weightUnitFactor)('t')).toBe(1000);
        expect((0, metrology_1.weightUnitFactor)(undefined)).toBe(1);
        for (const bad of ['qop', 'chelak', 'pud', 'funt'])
            expect(() => (0, metrology_1.weightUnitFactor)(bad)).toThrow(metrology_1.MetrologyError);
        expect(() => (0, metrology_1.assertCaliberUnit)('sm')).toThrow(metrology_1.MetrologyError);
        expect(() => (0, metrology_1.assertCaliberUnit)('mm')).not.toThrow();
        expect((0, metrology_1.metrologyData)({ weightUnit: 't', quantityKg: 2.5 }).quantityKg).toBe(2500);
        expect(() => (0, metrology_1.metrologyData)({ weightUnit: 'qop', quantityKg: 10 })).toThrow(/GOST 8.417/);
    });
    it("O'z DSt 8.003:2005: sertifikat bor — qiyoslangan (0.5%), yo'q — ±2.0%", () => {
        expect((0, metrology_1.verifyScale)('uz-nim-2026-4812')).toEqual({ scaleCertNumber: 'UZ-NIM-2026-4812', isMetrologicallyVerified: true, tolerancePercent: 0.5 });
        expect((0, metrology_1.verifyScale)('')).toEqual({ scaleCertNumber: null, isMetrologicallyVerified: false, tolerancePercent: 2.0 });
        expect((0, metrology_1.verifyScale)(undefined).tolerancePercent).toBe(2.0);
        expect(() => (0, metrology_1.verifyScale)('??')).toThrow(metrology_1.MetrologyError);
        expect((0, metrology_1.metrologyData)({ scaleCertNumber: 'UZ-NIM-2026-4812' })).toMatchObject({ isMetrologicallyVerified: true, tolerancePercent: 0.5 });
    });
    it("navdorlik: Oliy >=75 mm / nuqson 0%, 1-nav 60-74 mm / <=5%, 2-nav 45-59 mm / <=10%", () => {
        expect(() => (0, metrology_1.checkGrade)('PREMIUM', 75, 0)).not.toThrow();
        expect(() => (0, metrology_1.checkGrade)('PREMIUM', 74, 0)).toThrow();
        expect(() => (0, metrology_1.checkGrade)('PREMIUM', 80, 0.5)).toThrow();
        expect(() => (0, metrology_1.checkGrade)('FIRST', 60, 5)).not.toThrow();
        expect(() => (0, metrology_1.checkGrade)('FIRST', 75, 1)).toThrow();
        expect(() => (0, metrology_1.checkGrade)('FIRST', 65, 5.1)).toThrow();
        expect(() => (0, metrology_1.checkGrade)('SECOND', 45, 10)).not.toThrow();
        expect(() => (0, metrology_1.checkGrade)('SECOND', 44, 1)).toThrow();
        expect(() => (0, metrology_1.checkGrade)('SECOND', 50, 10.5)).toThrow();
        expect((0, metrology_1.metrologyData)({ qualityGrade: 'FIRST', caliberMm: 65 })).toMatchObject({ qualityGrade: 'FIRST', caliberMm: 65, recommendedTempC: metrology_1.DEFAULT_TEMP_C });
    });
    it('GS1 uslubidagi passportCode: AGR-STD-YYYY-XXXX, unikal harf-raqamlar; ochiq ko\'rinishda shaxsiy ma\'lumot yo\'q', () => {
        const code = (0, metrology_1.genPassportCode)(new Date('2026-12-08T00:00:00Z'), () => 0);
        expect(code).toBe('AGR-STD-2026-AAAA');
        expect(metrology_1.PASSPORT_RE.test(code)).toBe(true);
        const seen = new Set(Array.from({ length: 300 }, () => (0, metrology_1.genPassportCode)()));
        expect(seen.size).toBeGreaterThan(290);
        [...seen].forEach((c) => expect(metrology_1.PASSPORT_RE.test(c)).toBe(true));
        const v = (0, metrology_1.passportView)({ passportCode: code, name: 'Olma', category: 'Meva', qualityGrade: 'PREMIUM', caliberMm: 78, netWeightKg: '972', grossWeightKg: '1000', packagingType: 'PLASTIC_CRATE_STD', crateCount: 20, unitTareKg: '1.4',
            recommendedTempC: null, isMetrologicallyVerified: true, tolerancePercent: '0.5', scaleCertNumber: 'UZ-NIM-2026-4812', quantityKg: '972', ownerId: 'abcdef12-3456-7890-abcd-ef1234567890', viaAgent: true, createdAt: new Date() });
        expect(v.owner).toEqual({ kind: 'AGENT', ref: 'A-ABCDEF' });
        expect(v.recommendedTempC).toBe(metrology_1.DEFAULT_TEMP_C);
        expect(v.packaging).toMatchObject({ standard: 'GOST 17812-72' });
        expect(JSON.stringify(v)).not.toMatch(/abcdef12-3456/);
    });
    it('QR-kod: format bitlari (BCH) va Reed-Solomon sindromlari to\'g\'ri, matn qayta o\'qiladi', () => {
        const text = 'https://agrargo.uz/#passport/AGR-STD-2026-AB23';
        const q = QR.matrix(text);
        expect(q.size).toBe(17 + 4 * q.version);
        expect(q.version).toBeGreaterThanOrEqual(3);
        expect(q.version).toBeLessThanOrEqual(6);
        const m = q.modules, N = q.size;
        for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) {
            for (let d = -3; d <= 3; d++)
                for (let e = -3; e <= 3; e++) {
                    const ring = Math.max(Math.abs(d), Math.abs(e));
                    expect(m[cy + e][cx + d]).toBe(ring !== 2);
                }
        }
        let bits = 0;
        const pos = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
        pos.forEach(([x, y], i) => { if (m[y][x])
            bits |= 1 << i; });
        const f = bits ^ 0x5412;
        let rem = f;
        for (let i = 14; i >= 10; i--)
            if ((rem >>> i) & 1)
                rem ^= 0x537 << (i - 10);
        expect(rem & 0x3ff).toBe(0);
        expect(f >>> 13).toBe(0);
        expect((f >>> 10) & 7).toBe(q.mask);
        const fn = Array.from({ length: N }, () => new Array(N).fill(false));
        const mark = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++)
            for (let x = x0; x < x0 + w; x++)
                if (y >= 0 && x >= 0 && y < N && x < N)
                    fn[y][x] = true; };
        mark(0, 0, 9, 9);
        mark(N - 8, 0, 8, 9);
        mark(0, N - 8, 9, 8);
        for (let i = 0; i < N; i++) {
            fn[6][i] = true;
            fn[i][6] = true;
        }
        const AL = { 2: [18], 3: [22], 4: [26], 5: [30], 6: [34] };
        (AL[q.version] || []).forEach((c) => mark(c - 2, c - 2, 5, 5));
        fn[N - 8][8] = true;
        const MASK = [(x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0][q.mask];
        const out = [];
        let cur = 0, nb = 0;
        for (let right = N - 1; right >= 1; right -= 2) {
            if (right === 6)
                right = 5;
            for (let vert = 0; vert < N; vert++)
                for (let j = 0; j < 2; j++) {
                    const x = right - j, y = ((right + 1) & 2) === 0 ? N - 1 - vert : vert;
                    if (!fn[y][x]) {
                        cur = (cur << 1) | ((m[y][x] !== MASK(x, y)) ? 1 : 0);
                        if (++nb === 8) {
                            out.push(cur);
                            cur = 0;
                            nb = 0;
                        }
                    }
                }
        }
        const VER = { 3: [70, 26, 1], 4: [100, 18, 2], 5: [134, 24, 2], 6: [172, 16, 4] };
        const [total, ec, blocks] = VER[q.version];
        const cw = out.slice(0, total);
        const per = (total - ec * blocks) / blocks;
        const gfMul = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) {
            r = (r << 1) ^ ((r >>> 7) * 0x11d);
            r ^= ((b >>> i) & 1) * a;
        } return r & 255; };
        const gfPow = (n) => { let r = 1; for (let i = 0; i < n; i++)
            r = gfMul(r, 2); return r; };
        const data = Array.from({ length: blocks }, () => []), ecw = Array.from({ length: blocks }, () => []);
        for (let i = 0; i < per; i++)
            for (let b = 0; b < blocks; b++)
                data[b].push(cw[i * blocks + b]);
        for (let i = 0; i < ec; i++)
            for (let b = 0; b < blocks; b++)
                ecw[b].push(cw[per * blocks + i * blocks + b]);
        for (let b = 0; b < blocks; b++) {
            const word = [...data[b], ...ecw[b]];
            for (let s = 0; s < ec; s++) {
                let acc = 0;
                for (const c of word)
                    acc = gfMul(acc, gfPow(s)) ^ c;
                expect(acc).toBe(0);
            }
        }
        const flat = data.flat();
        expect(flat[0] >>> 4).toBe(4);
        const len = ((flat[0] & 15) << 4) | (flat[1] >>> 4);
        const txt = Array.from({ length: len }, (_, i) => String.fromCharCode(((flat[1 + i] & 15) << 4) | (flat[2 + i] >>> 4))).join('');
        expect(txt).toBe(text);
    });
});
//# sourceMappingURL=metrology.spec.js.map