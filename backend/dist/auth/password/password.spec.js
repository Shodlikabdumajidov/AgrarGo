"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
const password_policy_1 = require("./password-policy");
const otp_1 = require("./otp");
const class_validator_1 = require("class-validator");
describe('passwordProblems', () => {
    it("yaxshi parollarni qabul qiladi (parol1234 ham, uzun va unicode ham)", () => {
        for (const ok of ['parol1234', 'Abcdefg1', 'qwerty!7Zx', 'Yangi-parol-2026', "O'zbekiston2026", 'пароль12345']) {
            expect((0, password_policy_1.passwordProblems)(ok)).toEqual([]);
        }
    });
    it.each([
        ['qisqa', 'abc123', /kamida 8/],
        ['raqamsiz', 'abcdefghij', /raqam/],
        ['harfsiz', '1234567890', /harf/],
        ['ommabop', 'Password123', /oddiy/],
        ['ommabop 2', 'qwerty123', /oddiy/],
        ['kam xil belgi', 'aaaaaaa1', /kam xil/],
    ])('%s parolni rad etadi', (_n, pw, msg) => {
        expect((0, password_policy_1.passwordProblems)(pw).join(' ')).toMatch(msg);
    });
    it("72 baytdan uzun (bcrypt kesib tashlaydi) va matn bo'lmagan qiymatni rad etadi", () => {
        expect((0, password_policy_1.passwordProblems)('a1'.repeat(37)).join(' ')).toMatch(/72 bayt/);
        expect((0, password_policy_1.passwordProblems)('я1'.repeat(30)).join(' ')).toMatch(/72 bayt/);
        expect((0, password_policy_1.passwordProblems)('абвгдежзиклмнопрстуфхцчш0123456789abcdefghijklmn')).toEqual([]);
        expect((0, password_policy_1.passwordProblems)(undefined)).not.toEqual([]);
        expect((0, password_policy_1.passwordProblems)(12345678)).not.toEqual([]);
        expect((0, password_policy_1.passwordProblems)({ $ne: '' })).not.toEqual([]);
    });
    it("dekorator birinchi muammoni xabar qilib qaytaradi", async () => {
        class Dto {
        }
        __decorate([
            (0, password_policy_1.IsStrongPassword)(),
            __metadata("design:type", String)
        ], Dto.prototype, "password", void 0);
        const bad = Object.assign(new Dto(), { password: 'short' });
        const errors = await (0, class_validator_1.validate)(bad);
        expect(Object.values(errors[0].constraints)[0]).toMatch(/kamida 8/);
        expect(await (0, class_validator_1.validate)(Object.assign(new Dto(), { password: 'parol1234' }))).toHaveLength(0);
    });
});
describe('OTP', () => {
    it('kod 6 xonali raqam; boshidagi nollar saqlanadi; taqsimot ko‘p xil', () => {
        const seen = new Set();
        for (let i = 0; i < 400; i++) {
            const c = (0, otp_1.generateOtp)();
            expect(c).toMatch(/^\d{6}$/);
            seen.add(c);
        }
        expect(seen.size).toBeGreaterThan(380);
    });
    it("xesh kalitga va raqamga bog'liq: boshqa raqam/kalit bilan mos kelmaydi", () => {
        const h = (0, otp_1.hashOtp)('secret-a', '+998901234567', '123456');
        expect(h).toMatch(/^[0-9a-f]{64}$/);
        expect((0, otp_1.safeEqualHex)(h, (0, otp_1.hashOtp)('secret-a', '+998901234567', '123456'))).toBe(true);
        expect((0, otp_1.safeEqualHex)(h, (0, otp_1.hashOtp)('secret-a', '+998901234567', '123457'))).toBe(false);
        expect((0, otp_1.safeEqualHex)(h, (0, otp_1.hashOtp)('secret-a', '+998907654321', '123456'))).toBe(false);
        expect((0, otp_1.safeEqualHex)(h, (0, otp_1.hashOtp)('secret-b', '+998901234567', '123456'))).toBe(false);
        expect(h).not.toContain('123456');
    });
    it("safeEqualHex bo'sh yoki turli uzunlikdagi qiymatda xato bermaydi", () => {
        expect((0, otp_1.safeEqualHex)('', '')).toBe(false);
        expect((0, otp_1.safeEqualHex)('ab', 'abcd')).toBe(false);
        expect((0, otp_1.safeEqualHex)('zz', 'zz')).toBe(false);
    });
    it('tiklash tokeni: 43 belgi, takrorlanmaydi, xeshi tokenning o‘zini oshkor qilmaydi', () => {
        const a = (0, otp_1.generateResetToken)();
        const b = (0, otp_1.generateResetToken)();
        expect(a).toMatch(otp_1.RESET_TOKEN_REGEX);
        expect(a).not.toBe(b);
        expect((0, otp_1.hashResetToken)(a)).toMatch(/^[0-9a-f]{64}$/);
        expect((0, otp_1.hashResetToken)(a)).not.toContain(a);
        expect((0, otp_1.hashResetToken)(a)).toBe((0, otp_1.hashResetToken)(a));
    });
});
//# sourceMappingURL=password.spec.js.map