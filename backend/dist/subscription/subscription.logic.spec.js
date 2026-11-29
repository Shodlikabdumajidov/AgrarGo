"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const subscription_logic_1 = require("./subscription.logic");
describe('computeSubscription', () => {
    const now = new Date('2026-10-19T10:00:00Z');
    it('sinov davri', () => {
        const i = (0, subscription_logic_1.computeSubscription)({ role: client_1.Role.FARMER, trialEndsAt: (0, subscription_logic_1.addDays)(now, 10) }, now);
        expect(i).toMatchObject({ state: 'TRIAL', hasAccess: true, daysLeft: 10, priceUzs: 49000, expiringSoon: false });
    });
    it('7 kun qolganda tugayapti', () => {
        expect((0, subscription_logic_1.computeSubscription)({ role: client_1.Role.DRIVER, trialEndsAt: (0, subscription_logic_1.addDays)(now, 3) }, now).expiringSoon).toBe(true);
    });
    it('tugagan va hech narsa yo\'q', () => {
        expect((0, subscription_logic_1.computeSubscription)({ role: client_1.Role.MARKET, trialEndsAt: (0, subscription_logic_1.addDays)(now, -1) }, now)).toMatchObject({ state: 'EXPIRED', hasAccess: false, daysLeft: 0, priceUzs: 149000 });
        expect((0, subscription_logic_1.computeSubscription)({ role: client_1.Role.MARKET }, now).hasAccess).toBe(false);
    });
    it('kechroq sana hisobga olinadi', () => {
        const i = (0, subscription_logic_1.computeSubscription)({ role: client_1.Role.FARMER, trialEndsAt: (0, subscription_logic_1.addDays)(now, 5), subscriptionEndsAt: (0, subscription_logic_1.addDays)(now, 40) }, now);
        expect(i).toMatchObject({ state: 'ACTIVE', daysLeft: 40 });
    });
    it('admin/dispetcher ozod', () => {
        expect((0, subscription_logic_1.computeSubscription)({ role: client_1.Role.ADMIN }, now)).toMatchObject({ state: 'EXEMPT', hasAccess: true });
        expect((0, subscription_logic_1.computeSubscription)({ role: client_1.Role.DISPATCHER }, now).hasAccess).toBe(true);
    });
});
//# sourceMappingURL=subscription.logic.spec.js.map