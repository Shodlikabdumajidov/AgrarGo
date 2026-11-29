/** Jonli kuzatuv turlari (frontend: js/types/tracking.d.ts bilan bir xil) */
export type TrackingStatusName = 'LIVE' | 'SIGNAL_LOST' | 'ENDED';
export type TrackingSource = 'telegram' | 'app';

export interface RouteMetrics {
  /** Qolgan yo'l (km): to'g'ri chiziq × yo'l koeffitsienti */
  remainingKm: number;
  etaMinutes: number;
  etaAt: string;
  /** ETA hisoblashda ishlatilgan o'rtacha tezlik (km/soat) */
  assumedSpeedKmh: number;
}

/** SSE / hub hodisasi: `location` — yangi nuqta, `status` — holat o'zgardi (SIGNAL_LOST, LIVE qaytdi, ENDED) */
export interface TrackingEvent {
  type: 'location' | 'status';
  shipmentId: string;
  status: TrackingStatusName;
  lat?: number;
  lng?: number;
  speedKmh?: number | null;
  heading?: number | null;
  recordedAt?: string;
  source?: TrackingSource;
  remainingKm?: number;
  etaMinutes?: number;
  etaAt?: string;
  message?: string;
}

export interface LivePoint { lat: number; lng: number }

export interface TrackingSnapshotLive {
  status: TrackingStatusName | 'NONE';
  signalLost: boolean;
  message: string | null;
  heading: number | null;
  source: TrackingSource | null;
  updatedAt: string | null;
  metrics: RouteMetrics | null;
}

export const SIGNAL_LOST_MESSAGE = "Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi";
