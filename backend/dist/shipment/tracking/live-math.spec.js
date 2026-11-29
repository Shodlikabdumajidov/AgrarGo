"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const tracking_math_1 = require("./tracking.math");
const T0 = new Date('2026-11-29T08:00:00Z');
const at = (s) => new Date(T0.getTime() + s * 1000);
const SAM = { lat: 39.6542, lng: 66.9597 }, TAS = { lat: 41.2995, lng: 69.2401 };
describe('routeMetrics: qolgan masofa va ETA', () => {
    it("yo'l koeffitsienti (×1.25) va tezlik bo'yicha ETA", () => {
        const m = (0, tracking_math_1.routeMetrics)(SAM, TAS, 60, T0);
        expect(m.remainingKm).toBeGreaterThan(310);
        expect(m.remainingKm).toBeLessThan(350);
        expect(m.assumedSpeedKmh).toBe(60);
        expect(m.etaMinutes).toBe(Math.round((m.remainingKm / 60) * 60));
        expect(new Date(m.etaAt).getTime()).toBe(T0.getTime() + m.etaMinutes * 60_000);
    });
    it("tezlik noma'lum yoki juda past bo'lsa 50 km/soat; juda yuqori bo'lsa 90 bilan cheklanadi", () => {
        expect((0, tracking_math_1.routeMetrics)(SAM, TAS, null, T0).assumedSpeedKmh).toBe(50);
        expect((0, tracking_math_1.routeMetrics)(SAM, TAS, 3, T0).assumedSpeedKmh).toBe(50);
        expect((0, tracking_math_1.routeMetrics)(SAM, TAS, 150, T0).assumedSpeedKmh).toBe(90);
    });
    it('manzilga yetib kelganda 0 km / 0 daqiqa', () => {
        const m = (0, tracking_math_1.routeMetrics)(TAS, TAS, 60, T0);
        expect(m).toMatchObject({ remainingKm: 0, etaMinutes: 0 });
    });
});
describe('speedFromPoints: Telegram tezlik bermaydi — nuqtalardan hisoblanadi', () => {
    const p0 = { lat: 40.0, lng: 67.0, at: T0 };
    it("1 km / 60 soniya ≈ 60 km/soat", () => {
        const v = (0, tracking_math_1.speedFromPoints)(p0, { lat: 40.0 + 1 / 111.195, lng: 67.0, at: at(60) });
        expect(v).not.toBeNull();
        expect(v).toBeGreaterThan(59);
        expect(v).toBeLessThan(61);
    });
    it("oldingi nuqta yo'q, juda yaqin vaqt (<2 s), eski (>5 daqiqa) yoki mumkin bo'lmagan sakrash — null", () => {
        expect((0, tracking_math_1.speedFromPoints)(null, { ...p0, at: at(10) })).toBeNull();
        expect((0, tracking_math_1.speedFromPoints)(p0, { lat: 40.001, lng: 67, at: at(1) })).toBeNull();
        expect((0, tracking_math_1.speedFromPoints)(p0, { lat: 40.5, lng: 67, at: at(301) })).toBeNull();
        expect((0, tracking_math_1.speedFromPoints)(p0, { lat: 45, lng: 67, at: at(30) })).toBeNull();
    });
    it("GPS shovqini (<2 km/soat) — 0, ya'ni turibdi", () => {
        expect((0, tracking_math_1.speedFromPoints)(p0, { lat: 40.00001, lng: 67, at: at(60) })).toBe(0);
    });
});
describe('isSignalLost: 15 daqiqa qoidasi', () => {
    it('aynan limitda va undan keyin true, oldin false', () => {
        expect((0, tracking_math_1.isSignalLost)(T0, at(14 * 60 + 59), 15)).toBe(false);
        expect((0, tracking_math_1.isSignalLost)(T0, at(15 * 60), 15)).toBe(true);
        expect((0, tracking_math_1.isSignalLost)(T0, at(3600), 15)).toBe(true);
        expect((0, tracking_math_1.isSignalLost)(T0, at(3 * 60), 5)).toBe(false);
    });
});
//# sourceMappingURL=live-math.spec.js.map