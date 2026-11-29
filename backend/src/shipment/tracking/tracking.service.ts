import { ForbiddenException, Inject, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { LocationSource, Prisma, Role, ShipmentStatus, TrackingStatus } from '@prisma/client';
import { APP_ENV } from '../../config/app-env.module';
import { AppEnv } from '../../config/env.validation';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationService } from '../../telegram/notification.service';
import { haversineKm, regionCenter } from './geo';
import { LocationService } from './location.service';
import { TrackingHub } from './tracking.hub';
import { isSignalLost, routeMetrics, speedFromPoints } from './tracking.math';
import { SIGNAL_LOST_MESSAGE, TrackingSnapshotLive, TrackingSource } from './tracking.types';

export interface TelegramPoint { latitude: number; longitude: number; heading?: number; horizontal_accuracy?: number; live_period?: number }
export interface IngestResult {
  /** Nuqta saqlangan yuklar */
  shipmentIds: string[];
  /** Yo'ldagi yuk yo'q yoki barcha nuqtalar rad etilgan */
  reason?: 'no_active_shipment' | 'rejected';
  rejected: number;
}

const SWEEP_INTERVAL_MS = 60_000;

@Injectable()
export class TrackingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Tracking');
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly locations: LocationService,
    private readonly hub: TrackingHub,
    private readonly notify: NotificationService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  onModuleInit() {
    if (this.env.NODE_ENV === 'test') return; // testlarda sweep() qo'lda chaqiriladi
    this.timer = setInterval(() => { void this.sweep().catch((e) => this.logger.warn(`sweep: ${e.message}`)); }, SWEEP_INTERVAL_MS);
    this.timer.unref?.();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  // ---------- Telegram Live Location → saqlash ----------

  /**
   * Haydovchining Telegram'dan kelgan koordinatasi: uning barcha yo'ldagi (IN_TRANSIT) yuklariga yoziladi
   * (LocationLog tarixi + ShipmentTracking oxirgi nuqta + real vaqt hodisasi). Tezlik Telegram bermaydi: oldingi nuqtadan hisoblanadi.
   */
  async ingestTelegram(driverId: string, p: TelegramPoint, at: Date): Promise<IngestResult> {
    const shipments = await this.prisma.shipment.findMany({ where: { driverId, status: ShipmentStatus.IN_TRANSIT }, select: { id: true, lastLat: true, lastLng: true, lastLocationAt: true } });
    if (!shipments.length) return { shipmentIds: [], reason: 'no_active_shipment', rejected: 0 };
    const ids: string[] = []; let rejected = 0;
    for (const s of shipments) {
      const speed = speedFromPoints(s.lastLat !== null && s.lastLng !== null && s.lastLocationAt ? { lat: s.lastLat, lng: s.lastLng, at: s.lastLocationAt } : null, { lat: p.latitude, lng: p.longitude, at });
      try {
        const r = await this.locations.record(driverId, s.id, {
          lat: p.latitude, lng: p.longitude, timestamp: at.toISOString(), speedKmh: speed ?? undefined, accuracyM: p.horizontal_accuracy, source: LocationSource.GPS,
        }, { heading: p.heading ?? null, livePeriod: p.live_period ?? null, via: 'telegram' });
        if (r.accepted) ids.push(s.id); else if ((r as any).reason !== 'duplicate') rejected++;
      } catch { rejected++; }
    }
    return { shipmentIds: ids, rejected, ...(ids.length ? {} : { reason: 'rejected' as const }) };
  }

  // ---------- Snapshot ----------

  private liveBlock(row: { status: TrackingStatus; heading: number | null; source: string; updatedAt: Date; lat: number; lng: number; speedKmh: number | null } | null, destRegion: string, now: Date): TrackingSnapshotLive {
    if (!row) return { status: 'NONE', signalLost: false, message: null, heading: null, source: null, updatedAt: null, metrics: null };
    // Sweeper hali ulgurmagan bo'lsa ham mijozga to'g'ri holat ko'rsatiladi
    const lost = row.status === TrackingStatus.SIGNAL_LOST || (row.status === TrackingStatus.LIVE && isSignalLost(row.updatedAt, now, this.env.TRACKING_SIGNAL_LOST_MINUTES));
    const dest = regionCenter(destRegion);
    return {
      status: lost ? 'SIGNAL_LOST' : row.status, signalLost: lost, message: lost ? SIGNAL_LOST_MESSAGE : null,
      heading: row.heading, source: row.source === 'telegram' ? 'telegram' : 'app', updatedAt: row.updatedAt.toISOString(),
      metrics: dest && row.status !== TrackingStatus.ENDED ? routeMetrics({ lat: row.lat, lng: row.lng }, dest, row.speedKmh, now) : null,
    };
  }

  /** To'liq holat: LocationService.current (huquq tekshiruvi bilan) + jonli blok (ETA, qolgan km, signal holati) + A/B nuqtalar */
  async snapshot(user: any, shipmentId: string) {
    const base = await this.locations.current(user, shipmentId);
    const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { originLat: true, originLng: true, destRegion: true, cargoName: true, weightKg: true, tracking: true } });
    if (!s) throw new NotFoundException('Yuk topilmadi');
    const now = new Date();
    const originPoint = s.originLat !== null && s.originLng !== null ? { lat: s.originLat, lng: s.originLng } : base.route.origin.center;
    return {
      ...base,
      cargo: { name: s.cargoName, weightKg: Number(s.weightKg) },
      route: { ...base.route, originPoint, destinationPoint: base.route.destination.center },
      live: this.liveBlock(s.tracking, s.destRegion, now),
    };
  }

  /** Foydalanuvchining hozir yo'ldagi yuklari (Mini App 3-tab va faol buyurtma kartochkasi) */
  async activeFor(user: any) {
    const where: Prisma.ShipmentWhereInput = { status: ShipmentStatus.IN_TRANSIT };
    if (user.role === Role.DRIVER && user.driver) where.driverId = user.driver.id;
    else if (user.role === Role.FARMER && user.farmer) where.farmerId = user.farmer.id;
    else if (user.role === Role.MARKET && user.market) where.marketId = user.market.id;
    else if (user.role !== Role.ADMIN) throw new ForbiddenException("Bu rol uchun kuzatuv mavjud emas");
    const rows = await this.prisma.shipment.findMany({
      where, orderBy: { updatedAt: 'desc' }, take: 20,
      select: {
        id: true, cargoName: true, weightKg: true, originRegion: true, originDistrict: true, destRegion: true, destDistrict: true, status: true,
        deliveryPin: true, pickupPin: true, bookingId: true, agreedDeliveryFee: true, tracking: true,
        driver: { select: { plateNumber: true, user: { select: { fullName: true } } } },
      },
    });
    const now = new Date();
    return rows.map((r) => ({
      id: r.id, cargoName: r.cargoName, weightKg: Number(r.weightKg), status: r.status,
      origin: { region: r.originRegion, district: r.originDistrict }, destination: { region: r.destRegion, district: r.destDistrict },
      driver: r.driver ? { name: r.driver.user.fullName, plate: r.driver.plateNumber } : null,
      // Qabul PIN-kodi faqat market (yetib kelganda haydovchiga aytadi) ga ko'rsatiladi; haydovchiga/fermerga — hech qachon
      ...(user.role === Role.MARKET && r.deliveryPin ? { deliveryPin: r.deliveryPin } : {}),
      live: this.liveBlock(r.tracking, r.destRegion, now),
    }));
  }

  /** SSE uchun: foydalanuvchi shu yukni ko'ra oladimi (aks holda 404 — begona yukning mavjudligi bildirilmaydi) */
  async assertAccess(user: any, shipmentId: string) {
    const own: Prisma.ShipmentWhereInput = user.role === Role.ADMIN ? {}
      : user.role === Role.DRIVER && user.driver ? { driverId: user.driver.id }
      : user.role === Role.FARMER && user.farmer ? { farmerId: user.farmer.id }
      : user.role === Role.MARKET && user.market ? { marketId: user.market.id }
      : null as any;
    if (!own) throw new ForbiddenException('Bu rol uchun kuzatuv mavjud emas');
    const ok = await this.prisma.shipment.findFirst({ where: { id: shipmentId, ...own }, select: { id: true } });
    if (!ok) throw new NotFoundException('Yuk topilmadi');
  }

  // ---------- Signal yo'qolishi ----------

  /**
   * Har daqiqada: 1) TRACKING_SIGNAL_LOST_MINUTES (15) daqiqa yangilanmagan LIVE → SIGNAL_LOST (oxirgi nuqta saqlanadi, hamma xabardor qilinadi);
   * 2) yo'lda bo'lmagan (yetkazilgan/bekor) yuklarning kuzatuvi → ENDED.
   */
  async sweep(now = new Date()): Promise<{ lost: string[]; ended: string[] }> {
    const limit = new Date(now.getTime() - this.env.TRACKING_SIGNAL_LOST_MINUTES * 60_000);
    const stale = await this.prisma.shipmentTracking.findMany({
      where: { status: TrackingStatus.LIVE, updatedAt: { lte: limit }, shipment: { status: ShipmentStatus.IN_TRANSIT } }, select: { shipmentId: true, lat: true, lng: true },
    });
    const lost: string[] = [];
    for (const r of stale) {
      // Atomik: parallel nusxa yoki yangi nuqta kelgan bo'lsa tegmaydi
      const c = await this.prisma.shipmentTracking.updateMany({ where: { shipmentId: r.shipmentId, status: TrackingStatus.LIVE, updatedAt: { lte: limit } }, data: { status: TrackingStatus.SIGNAL_LOST, lostAt: now } });
      if (c.count !== 1) continue;
      lost.push(r.shipmentId);
      this.hub.publish({ type: 'status', shipmentId: r.shipmentId, status: 'SIGNAL_LOST', lat: r.lat, lng: r.lng, message: SIGNAL_LOST_MESSAGE });
      this.notify.signalLost(r.shipmentId);
    }
    const done = await this.prisma.shipmentTracking.findMany({ where: { status: { not: TrackingStatus.ENDED }, shipment: { status: { not: ShipmentStatus.IN_TRANSIT } } }, select: { shipmentId: true } });
    const ended: string[] = [];
    for (const r of done) {
      const c = await this.prisma.shipmentTracking.updateMany({ where: { shipmentId: r.shipmentId, status: { not: TrackingStatus.ENDED } }, data: { status: TrackingStatus.ENDED } });
      if (c.count === 1) { ended.push(r.shipmentId); this.hub.publish({ type: 'status', shipmentId: r.shipmentId, status: 'ENDED', message: 'Yuk yetkazildi' }); }
    }
    return { lost, ended };
  }

  /** Qolgan masofa (km) — testlar va xabarlar uchun */
  distanceToDestKm(lat: number, lng: number, destRegion: string): number | null {
    const d = regionCenter(destRegion);
    return d ? Math.round(haversineKm({ lat, lng }, d) * 10) / 10 : null;
  }
}
export type { TrackingSource };
