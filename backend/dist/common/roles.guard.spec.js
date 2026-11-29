"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const roles_guard_1 = require("./roles.guard");
const ctx = (user) => ({
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
});
const guardFor = (required) => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(required) };
    return new roles_guard_1.RolesGuard(reflector);
};
describe('RolesGuard', () => {
    it("rol talab qilinmasa o'tkazadi", () => {
        expect(guardFor(undefined).canActivate(ctx({ role: client_1.Role.DRIVER }))).toBe(true);
        expect(guardFor([]).canActivate(ctx(undefined))).toBe(true);
    });
    it("mos rolni o'tkazadi", () => {
        expect(guardFor([client_1.Role.FARMER]).canActivate(ctx({ role: client_1.Role.FARMER }))).toBe(true);
        expect(guardFor([client_1.Role.DRIVER, client_1.Role.FARMER]).canActivate(ctx({ role: client_1.Role.FARMER }))).toBe(true);
    });
    it("boshqa rolni 403 bilan rad etadi", () => {
        expect(() => guardFor([client_1.Role.FARMER]).canActivate(ctx({ role: client_1.Role.MARKET }))).toThrow(common_1.ForbiddenException);
    });
    it("foydalanuvchi yo'q bo'lsa rad etadi", () => {
        expect(() => guardFor([client_1.Role.FARMER]).canActivate(ctx(undefined))).toThrow(common_1.ForbiddenException);
    });
});
//# sourceMappingURL=roles.guard.spec.js.map