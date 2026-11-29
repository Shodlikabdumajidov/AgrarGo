"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PASSWORD_MAX_BYTES = exports.PASSWORD_MIN = void 0;
exports.passwordProblems = passwordProblems;
exports.IsStrongPassword = IsStrongPassword;
const class_validator_1 = require("class-validator");
exports.PASSWORD_MIN = 8;
exports.PASSWORD_MAX_BYTES = 72;
const COMMON = new Set([
    'password1', 'password12', 'password123', 'password1234', 'qwerty123', 'qwerty1234', 'qwerty12345',
    'abcd1234', 'abc12345', 'a1234567', 'a12345678', 'q1w2e3r4', 'iloveyou1', 'welcome1', 'admin123', 'admin1234',
    'agrargo1', 'agrargo123',
]);
function passwordProblems(password) {
    if (typeof password !== 'string')
        return ["Parol matn bo'lishi kerak"];
    const problems = [];
    if ([...password].length < exports.PASSWORD_MIN)
        problems.push(`Parol kamida ${exports.PASSWORD_MIN} ta belgidan iborat bo'lishi kerak`);
    if (Buffer.byteLength(password, 'utf8') > exports.PASSWORD_MAX_BYTES)
        problems.push("Parol juda uzun (ko'pi bilan 72 bayt)");
    if (!/\p{L}/u.test(password))
        problems.push("Parolda kamida bitta harf bo'lishi kerak");
    if (!/\d/.test(password))
        problems.push("Parolda kamida bitta raqam bo'lishi kerak");
    if (COMMON.has(password.toLowerCase()))
        problems.push("Bu parol juda oddiy va ko'p ishlatiladi. Boshqasini tanlang");
    if (password.length >= exports.PASSWORD_MIN && new Set(password).size < 4)
        problems.push("Parolda juda kam xil belgi bor");
    return problems;
}
function IsStrongPassword(options) {
    return (target, propertyName) => (0, class_validator_1.registerDecorator)({
        name: 'isStrongPassword',
        target: target.constructor,
        propertyName,
        options,
        validator: {
            validate: (value) => passwordProblems(value).length === 0,
            defaultMessage: (args) => passwordProblems(args?.value)[0] ?? "Parol talabga javob bermaydi",
        },
    });
}
//# sourceMappingURL=password-policy.js.map