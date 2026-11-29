import { Injectable } from '@nestjs/common';
import { TrackingStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { regionCenter } from './geo';
import { routeMetrics } from './tracking.math';
import { TrackingHub } from './tracking.hub';
import { TrackingSource } from './tracking.types';

export interface PointInput {
  shipmentId: string; driverId: string; destRegion: string;
  lat: number; lng: number; speedKmh?: number | null; heading?: number | null; accuracyM?: number | null; livePeriod?: number | null;
  source: TrackingSource; recordedAt: Date;
}

/** ShipmentTracking (oxirgi jonli nuqta) ni yozadi va real vaqt hodisasini tarqatadi. LocationService va TrackingService shu orqali ishlaydi. */
@Injectable()
export class TrackingStore {
  constructor(private readonly prisma: PrismaService, private readonly hub: TrackingHub) {}

  /** Yangiroq nuqta bo'lsagina yozadi; SIGNAL_LOST bo'lgan yuk qayta LIVE ga o'tadi */
  async upsertPoint(p: PointInput): Promise<{ wasLost: boolean }> {
    const prev = await this.prisma.shipmentTracking.findUnique({ where: { shipmentId: p.shipmentId }, select: { status: true, updatedAt: true } });
    if (prev && prev.updatedAt > p.recordedAt) return { wasLost: false }; // eskirgan nuqta
    const data = {
      driverId: p.driverId, lat: p.lat, lng: p.lng, speedKmh: p.speedKmh ?? null, heading: p.heading ?? null, accuracyM: p.accuracyM ?? null,
      livePeriod: p.livePeriod ?? null, source: p.source, status: TrackingStatus.LIVE, updatedAt: p.recordedAt, lostAt: null,
    };
    await this.prisma.shipmentTracking.upsert({ where: { shipmentId: p.shipmentId }, create: { shipmentId: p.shipmentId, ...data }, update: data });
    const dest = regionCenter(p.destRegion);
    const m = dest ? routeMetrics({ lat: p.lat, lng: p.lng }, dest, p.speedKmh, p.recordedAt) : null;
    const wasLost = prev?.status === TrackingStatus.SIGNAL_LOST;
    this.hub.publish({
      type: 'location', shipmentId: p.shipmentId, status: 'LIVE', lat: p.lat, lng: p.lng, speedKmh: p.speedKmh ?? null, heading: p.heading ?? null,
      recordedAt: p.recordedAt.toISOString(), source: p.source, ...(m && { remainingKm: m.remainingKm, etaMinutes: m.etaMinutes, etaAt: m.etaAt }),
    });
    return { wasLost };
  }
}
