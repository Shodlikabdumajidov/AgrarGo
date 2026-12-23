import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { BookingStatus, DealStage, DealPaymentStatus } from '@prisma/client';
import { logEvent } from '../common/log';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../telegram/notification.service';
import { cancelStagedDeal } from './deal-cancel';

const SWEEP_MS = 15 * 60_000;

/**
 * Muddati o'tgan bron: fermer tasdiqlagan (APPROVED), lekin xaridor DEAL_DEPOSIT_TTL_HOURS ichida bo'nak chekini yubormagan
 * (yoki barcha cheklari rad etilgan) bosqichli bitim avtomatik bekor qilinadi: yuk CANCELLED, miqdor e'longa qaytadi.
 * Tekshiruvdagi (PENDING) chek yoki tasdiqlangan bo'nak bo'lsa — tegilmaydi (pul bor: faqat odam hal qiladi).
 */
@Injectable()
export class DealExpiryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('DealExpiry');
  private timer?: NodeJS.Timeout;
  constructor(private readonly prisma: PrismaService, private readonly notify: NotificationService, @Inject(APP_ENV) private readonly env: AppEnv) {}

  onModuleInit() {
    if (this.env.NODE_ENV === 'test' || !this.env.DEAL_DEPOSIT_TTL_HOURS) return; // testlarda sweep() qo'lda chaqiriladi
    this.timer = setInterval(() => { void this.sweep().catch((e) => this.logger.warn(`sweep: ${e.message}`)); }, SWEEP_MS);
    this.timer.unref?.();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** @returns bekor qilingan bitimlar soni */
  async sweep(now = new Date()): Promise<number> {
    const hours = this.env.DEAL_DEPOSIT_TTL_HOURS;
    if (!hours) return 0;
    const cutoff = new Date(now.getTime() - hours * 3_600_000);
    const rows = await this.prisma.booking.findMany({
      where: { stagedPayment: true, dealStage: DealStage.DEPOSIT_PENDING, status: BookingStatus.APPROVED, decidedAt: { lt: cutoff },
        dealPayments: { none: { status: { in: [DealPaymentStatus.PENDING, DealPaymentStatus.APPROVED] } } } },
      select: { id: true }, take: 200, orderBy: { decidedAt: 'asc' },
    });
    let n = 0;
    for (const r of rows) {
      try {
        const res = await this.prisma.$transaction((tx) => cancelStagedDeal(tx, { bookingId: r.id, actor: 'SYSTEM', reason: `Bo'nak ${hours} soat ichida to'lanmadi (muddati o'tdi)` }), { timeout: 15000 });
        if (!res.alreadyCancelled) { n++; logEvent('deal', 'deposit_expired', { dealId: r.id, hours }); this.notify.dealEvent(r.id, 'DEAL_CANCELLED', { note: `Bo'nak ${hours} soat ichida to'lanmadi` }); }
      } catch (e) { this.logger.warn(`deal ${r.id}: ${(e as Error).message}`); }
    }
    return n;
  }
}
