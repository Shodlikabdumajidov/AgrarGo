"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const warehouse_policy_1 = require("./warehouse.policy");
describe('warehouse policy', () => {
    it("saqlash turi tavsiyasi: kartoshka/piyoz/sabzi ventilyatsiyali, meva-sabzavot sovitkichli, don quruq", () => {
        expect((0, warehouse_policy_1.recommendStorage)('Sabzavot', 'Kartoshka (Sante)')).toBe('VENTILATED');
        expect((0, warehouse_policy_1.recommendStorage)('Sabzavot', 'Qizil piyoz')).toBe('VENTILATED');
        expect((0, warehouse_policy_1.recommendStorage)('Sabzavot', 'Sabzi')).toBe('VENTILATED');
        expect((0, warehouse_policy_1.recommendStorage)('Sabzavot', 'Pomidor')).toBe('COLD');
        expect((0, warehouse_policy_1.recommendStorage)('Meva', 'Olma')).toBe('COLD');
        expect((0, warehouse_policy_1.recommendStorage)('Poliz', 'Qovun')).toBe('VENTILATED');
        expect((0, warehouse_policy_1.recommendStorage)('Don', 'Bug\'doy')).toBe('DRY');
        expect((0, warehouse_policy_1.recommendStorage)("Urug'lik", 'Paxta chigiti')).toBe('DRY');
    });
    it("sovuq talab qiladigan mahsulotni quruq omborga qo'yib bo'lmaydi; ventilyatsiyalini sovitkichga mumkin", () => {
        expect((0, warehouse_policy_1.isStorageAcceptable)('COLD', 'DRY')).toBe(false);
        expect((0, warehouse_policy_1.isStorageAcceptable)('COLD', 'VENTILATED')).toBe(false);
        expect((0, warehouse_policy_1.isStorageAcceptable)('COLD', 'COLD')).toBe(true);
        expect((0, warehouse_policy_1.isStorageAcceptable)('VENTILATED', 'COLD')).toBe(true);
        expect((0, warehouse_policy_1.isStorageAcceptable)('VENTILATED', 'DRY')).toBe(false);
        expect((0, warehouse_policy_1.isStorageAcceptable)('DRY', 'COLD')).toBe(true);
    });
    it("sovitkich saqlash muddatini uzaytiradi", () => {
        expect((0, warehouse_policy_1.shelfLifeDays)('Meva', 'COLD')).toBeGreaterThan((0, warehouse_policy_1.shelfLifeDays)('Meva', 'DRY') * 5);
        expect((0, warehouse_policy_1.shelfLifeDays)('Noma\'lum', 'DRY')).toBe((0, warehouse_policy_1.shelfLifeDays)('Boshqa', 'DRY'));
    });
    describe('climateStatus', () => {
        const now = Date.parse('2026-06-10T10:00:00Z');
        const c = warehouse_policy_1.DEFAULT_CLIMATE.COLD;
        const at = new Date(now - 60_000);
        it('me\'yorda', () => expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 4, humidity: 90, at }, now)).toBe('OK'));
        it('chegara qiymatlari me\'yorda', () => {
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 8, humidity: 95, at }, now)).toBe('OK');
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 0, humidity: 85, at }, now)).toBe('OK');
        });
        it('chegaradan biroz chiqsa ogohlantirish', () => {
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 9.5, humidity: 90, at }, now)).toBe('WARN');
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 4, humidity: 82, at }, now)).toBe('WARN');
        });
        it('sezilarli chiqsa avariya', () => {
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 12, humidity: 90, at }, now)).toBe('ALARM');
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: -3, humidity: 90, at }, now)).toBe('ALARM');
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 4, humidity: 60, at }, now)).toBe('ALARM');
        });
        it("ko'rsatkich yo'q yoki eskirgan bo'lsa NO_DATA", () => {
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: null, humidity: null, at: null }, now)).toBe('NO_DATA');
            expect((0, warehouse_policy_1.climateStatus)(c, { tempC: 4, humidity: 90, at: new Date(now - 31 * 60_000) }, now)).toBe('NO_DATA');
        });
    });
    it("zonalar orasidagi o'tishlar: qabul qilishdan to'g'ridan-to'g'ri jo'natishga o'tib bo'lmaydi", () => {
        expect((0, warehouse_policy_1.canMove)('INBOUND', 'STORAGE')).toBe(true);
        expect((0, warehouse_policy_1.canMove)('INBOUND', 'OUTBOUND')).toBe(false);
        expect((0, warehouse_policy_1.canMove)('STORAGE', 'OUTBOUND')).toBe(true);
        expect((0, warehouse_policy_1.canMove)('OUTBOUND', 'INBOUND')).toBe(false);
        expect((0, warehouse_policy_1.canMove)('STORAGE', 'STORAGE')).toBe(false);
    });
    it('shtrix-kod formati', () => {
        expect((0, warehouse_policy_1.formatCode)(new Date(Date.UTC(2026, 5, 9)), 'AB23CD45')).toBe('AG-260609-AB23CD45');
    });
});
//# sourceMappingURL=warehouse.policy.spec.js.map