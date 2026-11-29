"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const leaderboard_service_1 = require("./leaderboard.service");
describe('oylik reyting davri (Toshkent vaqti, UTC+5)', () => {
    it("oy kaliti Toshkent vaqti bo'yicha: 31-sana 19:00 UTC allaqachon keyingi oy", () => {
        expect((0, leaderboard_service_1.monthKey)(new Date('2026-10-31T18:59:59Z'))).toBe('2026-10');
        expect((0, leaderboard_service_1.monthKey)(new Date('2026-10-31T19:00:00Z'))).toBe('2026-11');
        expect((0, leaderboard_service_1.monthKey)(new Date('2026-12-31T19:00:00Z'))).toBe('2027-01');
    });
    it("keyingi almashuv — keyingi oy 1-sanasi 00:00 Toshkent (= oldingi kun 19:00 UTC)", () => {
        expect((0, leaderboard_service_1.nextRollover)(new Date('2026-10-15T10:00:00Z')).toISOString()).toBe('2026-10-31T19:00:00.000Z');
        expect((0, leaderboard_service_1.nextRollover)(new Date('2026-12-31T20:00:00Z')).toISOString()).toBe('2027-01-31T19:00:00.000Z');
        expect((0, leaderboard_service_1.nextRollover)(new Date('2026-02-10T00:00:00Z')).toISOString()).toBe('2026-02-28T19:00:00.000Z');
    });
});
//# sourceMappingURL=leaderboard.spec.js.map