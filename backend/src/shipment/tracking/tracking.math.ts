import { haversineKm, LatLng } from './geo';
import { RouteMetrics } from './tracking.types';

/** To'g'ri chiziqdan haqiqiy yo'lga o'tish koeffitsienti (O'zbekiston yo'llari uchun taxminiy) */
export const ROAD_FACTOR = 1.25;
export const MIN_ETA_SPEED = 20;
export const MAX_ETA_SPEED = 90;
export const DEFAULT_TRUCK_SPEED = 50;
export const MAX_SPEED_KMH = 200;

/** Qolgan masofa va yetib borish vaqti. Tezlik juda past/noma'lum bo'lsa me'yoriy 50 km/soat ishlatiladi. */
export function routeMetrics(from: LatLng, to: LatLng, speedKmh: number | null | undefined, now = new Date()): RouteMetrics {
  const remainingKm = Math.round(haversineKm(from, to) * ROAD_FACTOR * 10) / 10;
  const assumed = speedKmh !== null && speedKmh !== undefined && speedKmh >= 15
    ? Math.min(Math.max(speedKmh, MIN_ETA_SPEED), MAX_ETA_SPEED)
    : DEFAULT_TRUCK_SPEED;
  const etaMinutes = Math.round((remainingKm / assumed) * 60);
  return { remainingKm, etaMinutes, etaAt: new Date(now.getTime() + etaMinutes * 60_000).toISOString(), assumedSpeedKmh: assumed };
}

/**
 * Qurilma tezlik bermasa (Telegram Live Location tezlikni yubormaydi) ketma-ket ikki nuqtadan hisoblanadi.
 * dt juda kichik (<2 s, shovqin) yoki katta (>5 daqiqa, ma'nosiz) bo'lsa yoki natija mumkin bo'lmasa — null.
 */
export function speedFromPoints(prev: { lat: number; lng: number; at: Date } | null, cur: { lat: number; lng: number; at: Date }): number | null {
  if (!prev) return null;
  const dt = (cur.at.getTime() - prev.at.getTime()) / 1000;
  if (dt < 2 || dt > 300) return null;
  const v = (haversineKm(prev, cur) / dt) * 3600;
  if (!Number.isFinite(v) || v > MAX_SPEED_KMH) return null;
  // GPS shovqini: 2 km/soatdan kam — turibdi
  return v < 2 ? 0 : Math.round(v * 10) / 10;
}

/** Signal yo'qolganmi: oxirgi nuqta limitdan eskimi */
export const isSignalLost = (updatedAt: Date, now: Date, minutes: number) => now.getTime() - updatedAt.getTime() >= minutes * 60_000;
