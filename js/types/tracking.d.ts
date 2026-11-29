/** Jonli kuzatuv: backend (src/shipment/tracking/tracking.types.ts) bilan bir xil turlar va LiveTrackingMap komponenti API'si */

export type TrackingStatusName = 'LIVE' | 'SIGNAL_LOST' | 'ENDED';
export type TrackingSource = 'telegram' | 'app';

export interface RouteMetrics {
  remainingKm: number;
  etaMinutes: number;
  etaAt: string;
  assumedSpeedKmh: number;
}

export interface LatLngPoint { lat: number; lng: number }

/** SSE (`GET /tracking/:id/stream`) hodisasi */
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

export interface TrackingSnapshotLive {
  status: TrackingStatusName | 'NONE';
  signalLost: boolean;
  message: string | null;
  heading: number | null;
  source: TrackingSource | null;
  updatedAt: string | null;
  metrics: RouteMetrics | null;
}

export interface RoutePlace { region: string; district: string; center: LatLngPoint | null }

/** `GET /tracking/:id` */
export interface TrackingSnapshot {
  shipmentId: string;
  status: 'OPEN' | 'LOADING' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
  tracking: boolean;
  cargo: { name: string; weightKg: number };
  route: { origin: RoutePlace; destination: RoutePlace; originPoint: LatLngPoint | null; destinationPoint: LatLngPoint | null; approximate: boolean };
  location: { lat: number; lng: number; speedKmh: number | null; recordedAt: string; source: 'GPS' | 'SIMULATED' } | null;
  trail: { lat: number; lng: number; recordedAt: string }[];
  live: TrackingSnapshotLive;
  serverTime: string;
  simulationAllowed?: boolean;
}

/** `GET /tracking/active` elementi */
export interface ActiveShipment {
  id: string;
  cargoName: string;
  weightKg: number;
  status: 'IN_TRANSIT';
  origin: { region: string; district: string };
  destination: { region: string; district: string };
  driver: { name: string; plate: string } | null;
  /** Faqat MARKET ga ko'rsatiladi */
  deliveryPin?: string;
  live: TrackingSnapshotLive;
}

export interface LiveTrackingMapOptions {
  shipmentId: string;
  /** Backend manzili, masalan https://agrargo-backend.onrender.com */
  apiBase: string;
  /** Joriy JWT (har so'rovda qayta o'qiladi) */
  getToken: () => string | null;
  /** Tarjima funksiyasi (standart: window.T). Andoza: T('Qolgan: {0} km', 12) */
  t?: (key: string, ...args: unknown[]) => string;
  /** Har bir snapshot kelganda */
  onData?: (snapshot: TrackingSnapshot) => void;
  /** Holat o'zgarganda (LIVE / SIGNAL_LOST / ENDED) */
  onStatus?: (status: TrackingStatusName | 'NONE', message: string | null) => void;
  /** A nuqta belgisi turi */
  originKind?: 'farm' | 'warehouse';
  /** Xarita balandligi (px), standart 280 */
  height?: number;
  /** SSE ishlamasa polling oralig'i (ms), standart 10000 */
  pollMs?: number;
}

export declare class LiveTrackingMap {
  constructor(root: HTMLElement, options: LiveTrackingMapOptions);
  start(): void;
  stop(): void;
  refresh(): Promise<void>;
  /** Leaflet xaritasi va barcha tinglovchilarni bo'shatadi */
  destroy(): void;
  readonly root: HTMLElement;
}

declare global {
  interface Window { LiveTrackingMap: typeof LiveTrackingMap }
}
