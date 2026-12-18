"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const env_validation_1 = require("./env.validation");
const STRONG = 'Zk8!vQ2#mL9$xT4@pR7&wN1^cB5*dF3%hJ6';
const base = {
    DATABASE_URL: 'postgresql://u:p@db:5432/agrargo',
    JWT_SECRET: STRONG,
};
const prod = { ...base, NODE_ENV: 'production', CORS_ORIGINS: 'https://agrargo.uz', PAYMENT_ALLOW_SIMULATION: 'true', SMS_ALLOW_SIMULATION: 'true' };
describe('validateEnv', () => {
    it('development uchun standart qiymatlarni beradi', () => {
        const env = (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123' });
        expect(env).toMatchObject({ NODE_ENV: 'development', PORT: 3000, JWT_EXPIRES_IN: '7d', TRUST_PROXY: 0 });
        expect(env.CORS_ORIGINS).toEqual([]);
        expect(env.THROTTLE_LOGIN_PHONE_LIMIT).toBe(5);
    });
    it("DATABASE_URL va JWT_SECRET majburiy, barcha xatolar birdan ko'rsatiladi", () => {
        expect(() => (0, env_validation_1.validateEnv)({})).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET/);
    });
    it("noto'g'ri NODE_ENV, PORT va JWT_EXPIRES_IN ni rad etadi", () => {
        expect(() => (0, env_validation_1.validateEnv)({ ...base, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
        expect(() => (0, env_validation_1.validateEnv)({ ...base, PORT: '99999' })).toThrow(/PORT/);
        expect(() => (0, env_validation_1.validateEnv)({ ...base, PORT: 'abc' })).toThrow(/PORT/);
        expect(() => (0, env_validation_1.validateEnv)({ ...base, JWT_EXPIRES_IN: 'forever' })).toThrow(/JWT_EXPIRES_IN/);
    });
    describe('production', () => {
        it('LOCATION_ALLOW_SIMULATION: development\'da yoqiq, productionda sukut bo\'yicha o\'chiq, noto\'g\'ri qiymat rad etiladi', () => {
            expect((0, env_validation_1.validateEnv)({ ...base }).LOCATION_ALLOW_SIMULATION).toBe(true);
            expect((0, env_validation_1.validateEnv)({ ...prod }).LOCATION_ALLOW_SIMULATION).toBe(false);
            expect((0, env_validation_1.validateEnv)({ ...prod, LOCATION_ALLOW_SIMULATION: 'true' }).LOCATION_ALLOW_SIMULATION).toBe(true);
            expect(() => (0, env_validation_1.validateEnv)({ ...base, LOCATION_ALLOW_SIMULATION: 'ha' })).toThrow(/LOCATION_ALLOW_SIMULATION/);
        });
        it("to'g'ri sozlamani qabul qiladi", () => {
            const env = (0, env_validation_1.validateEnv)({ ...prod, TRUST_PROXY: '1' });
            expect(env.CORS_ORIGINS).toEqual(['https://agrargo.uz']);
            expect(env.TRUST_PROXY).toBe(1);
        });
        it.each([
            ['qisqa kalit', 'short-secret'],
            ['namuna kalit', 'uzun-tasodifiy-sir-almashtiring'],
            ['bir xil belgilar', 'a'.repeat(40)],
        ])('zaif JWT_SECRET ni rad etadi: %s', (_name, secret) => {
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, JWT_SECRET: secret })).toThrow(/JWT_SECRET/);
        });
        it('CORS_ORIGINS majburiy', () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, CORS_ORIGINS: '' })).toThrow(/CORS_ORIGINS majburiy/);
        });
        it("http:// (localhost bo'lmagan) manzilni rad etadi", () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, CORS_ORIGINS: 'http://agrargo.uz' })).toThrow(/https/);
        });
    });
    describe('CORS_ORIGINS', () => {
        it("'*' ni har doim rad etadi", () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123', CORS_ORIGINS: '*' })).toThrow(/'\*'/);
        });
        it("yo'li bor yoki noto'g'ri manzilni rad etadi", () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, CORS_ORIGINS: 'https://agrargo.uz/app' })).toThrow(/noto'g'ri manzil/);
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, CORS_ORIGINS: 'agrargo.uz' })).toThrow(/noto'g'ri manzil/);
        });
        it("bir nechta manzil va oxiridagi '/' ni normallashtiradi", () => {
            expect((0, env_validation_1.parseOrigins)(' https://a.uz/ , https://b.uz ,')).toEqual(['https://a.uz', 'https://b.uz']);
        });
    });
    describe("to'lov sozlamalari", () => {
        it("standart qiymatlar: simulyatsiya, 72 soat, development'da ruxsat", () => {
            const env = (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123' });
            expect(env).toMatchObject({ PAYMENT_PROVIDER: 'simulated', PAYMENT_ALLOW_SIMULATION: false, PAYMENT_RELEASE_GRACE_HOURS: 72, THROTTLE_PAYMENT_LIMIT: 20 });
        });
        it("production'da simulyatsiya ochiq ruxsatsiz rad etiladi", () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, PAYMENT_ALLOW_SIMULATION: undefined })).toThrow(/simulyatsiya/);
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, PAYMENT_ALLOW_SIMULATION: 'false' })).toThrow(/PAYMENT_ALLOW_SIMULATION=true/);
            expect((0, env_validation_1.validateEnv)(prod).PAYMENT_ALLOW_SIMULATION).toBe(true);
        });
        it("noma'lum provayder, noto'g'ri bayroq va muddatni rad etadi", () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123', PAYMENT_PROVIDER: 'payme' })).toThrow(/PAYMENT_PROVIDER/);
            expect(() => (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123', PAYMENT_ALLOW_SIMULATION: 'maybe' })).toThrow(/PAYMENT_ALLOW_SIMULATION/);
            expect(() => (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123', PAYMENT_RELEASE_GRACE_HOURS: '-1' })).toThrow(/PAYMENT_RELEASE_GRACE_HOURS/);
            expect((0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123', PAYMENT_RELEASE_GRACE_HOURS: '0' }).PAYMENT_RELEASE_GRACE_HOURS).toBe(0);
        });
    });
    describe('SMS va parolni tiklash sozlamalari', () => {
        const dev = { ...base, JWT_SECRET: 'dev-secret-123' };
        it('standart qiymatlar', () => {
            expect((0, env_validation_1.validateEnv)(dev)).toMatchObject({
                SMS_PROVIDER: 'simulated', SMS_ALLOW_SIMULATION: false, OTP_TTL_SECONDS: 300, OTP_MAX_ATTEMPTS: 5,
                OTP_RESEND_COOLDOWN_SECONDS: 60, RESET_TOKEN_TTL_SECONDS: 600,
                THROTTLE_FORGOT_IP_LIMIT: 5, THROTTLE_FORGOT_PHONE_LIMIT: 3, THROTTLE_VERIFY_PHONE_LIMIT: 10, THROTTLE_CHANGE_PASSWORD_LIMIT: 5,
            });
        });
        it("SMS_PROVIDER=telegram: token majburiy; token bo'lsa standart ham telegram; OTP uzunligi 6", () => {
            const tok = '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12';
            expect(() => (0, env_validation_1.validateEnv)({ ...dev, SMS_PROVIDER: 'telegram' })).toThrow(/TELEGRAM_BOT_TOKEN/);
            expect((0, env_validation_1.validateEnv)({ ...dev, SMS_PROVIDER: 'telegram', TELEGRAM_BOT_TOKEN: tok })).toMatchObject({ SMS_PROVIDER: 'telegram', OTP_LENGTH: 6 });
            expect((0, env_validation_1.validateEnv)({ ...dev, TELEGRAM_BOT_TOKEN: tok }).SMS_PROVIDER).toBe('telegram');
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, SMS_ALLOW_SIMULATION: undefined, SMS_PROVIDER: 'telegram', TELEGRAM_BOT_TOKEN: tok })).not.toThrow();
        });
        it("production'da simulyatsiya qilingan SMS ochiq ruxsatsiz rad etiladi", () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, SMS_ALLOW_SIMULATION: undefined })).toThrow(/simulyatsiya qilingan SMS/);
            expect(() => (0, env_validation_1.validateEnv)({ ...prod, SMS_ALLOW_SIMULATION: 'false' })).toThrow(/SMS_ALLOW_SIMULATION=true/);
            expect((0, env_validation_1.validateEnv)(prod).SMS_ALLOW_SIMULATION).toBe(true);
        });
        it("noto'g'ri qiymatlarni rad etadi (OTP muddati, urinishlar soni, noma'lum provayder)", () => {
            expect(() => (0, env_validation_1.validateEnv)({ ...dev, SMS_PROVIDER: 'eskiz' })).toThrow(/SMS_PROVIDER/);
            expect(() => (0, env_validation_1.validateEnv)({ ...dev, OTP_TTL_SECONDS: '10' })).toThrow(/OTP_TTL_SECONDS/);
            expect(() => (0, env_validation_1.validateEnv)({ ...dev, OTP_TTL_SECONDS: '3600' })).toThrow(/OTP_TTL_SECONDS/);
            expect(() => (0, env_validation_1.validateEnv)({ ...dev, OTP_MAX_ATTEMPTS: '0' })).toThrow(/OTP_MAX_ATTEMPTS/);
            expect(() => (0, env_validation_1.validateEnv)({ ...dev, OTP_MAX_ATTEMPTS: '100' })).toThrow(/OTP_MAX_ATTEMPTS/);
            expect(() => (0, env_validation_1.validateEnv)({ ...dev, THROTTLE_FORGOT_PHONE_LIMIT: '0' })).toThrow(/THROTTLE_FORGOT_PHONE_LIMIT/);
        });
    });
    it("throttle chegaralarini sozlash mumkin va noto'g'ri qiymat rad etiladi", () => {
        expect((0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123', THROTTLE_LOGIN_PHONE_LIMIT: '3' }).THROTTLE_LOGIN_PHONE_LIMIT).toBe(3);
        expect(() => (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'dev-secret-123', THROTTLE_LOGIN_PHONE_LIMIT: '0' })).toThrow(/THROTTLE_LOGIN_PHONE_LIMIT/);
    });
});
describe('envWarnings', () => {
    it('namuna kalit va bo‘sh CORS uchun development’da ogohlantiradi', () => {
        const env = (0, env_validation_1.validateEnv)({ ...base, JWT_SECRET: 'uzun-tasodifiy-sir-almashtiring' });
        expect((0, env_validation_1.envWarnings)(env)).toHaveLength(5);
    });
    it("production'da faqat to'lov va SMS simulyatsiyasi haqida ogohlantiradi", () => {
        const warnings = (0, env_validation_1.envWarnings)((0, env_validation_1.validateEnv)(prod));
        expect(warnings).toHaveLength(3);
        expect(warnings.join(' ')).toMatch(/Kodlar simulyatsiya[\s\S]*Telegram[\s\S]*To'lovlar simulyatsiya/);
    });
});
describe('Telegram sozlamalari', () => {
    const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db', JWT_SECRET: 'dev-secret-12345' };
    it("token bo'sh bo'lsa bot o'chiq; to'g'ri format qabul qilinadi", () => {
        expect((0, env_validation_1.validateEnv)(base).TELEGRAM_BOT_TOKEN).toBe('');
        const ok = (0, env_validation_1.validateEnv)({ ...base, TELEGRAM_BOT_TOKEN: '1234567890:AAFakeTokenFakeTokenFakeTokenFake_12', TELEGRAM_BOT_USERNAME: '@AgrarGoBot' });
        expect(ok.TELEGRAM_BOT_USERNAME).toBe('AgrarGoBot');
        expect(ok.TELEGRAM_POLLING).toBe(true);
    });
    it("noto'g'ri token xato beradi, lekin qiymatning o'zi xabarda ko'rinmaydi", () => {
        const secret = 'not-a-valid-token-SECRETVALUE';
        let msg = '';
        try {
            (0, env_validation_1.validateEnv)({ ...base, TELEGRAM_BOT_TOKEN: secret });
        }
        catch (e) {
            msg = e.message;
        }
        expect(msg).toContain('TELEGRAM_BOT_TOKEN');
        expect(msg).not.toContain('SECRETVALUE');
    });
    it('username, polling va TTL tekshiriladi', () => {
        expect(() => (0, env_validation_1.validateEnv)({ ...base, TELEGRAM_BOT_USERNAME: 'a b' })).toThrow(/TELEGRAM_BOT_USERNAME/);
        expect(() => (0, env_validation_1.validateEnv)({ ...base, TELEGRAM_POLLING: 'maybe' })).toThrow(/TELEGRAM_POLLING/);
        expect(() => (0, env_validation_1.validateEnv)({ ...base, TELEGRAM_LINK_TTL_SECONDS: '5' })).toThrow(/TELEGRAM_LINK_TTL_SECONDS/);
    });
});
//# sourceMappingURL=env.validation.spec.js.map