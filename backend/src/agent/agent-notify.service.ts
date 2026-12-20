import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { SMS_PROVIDER, SmsProvider } from '../sms/sms-provider';
import { buildAgentSms, fmtMoney, normLang } from './agent-messages';

const SWEEP_MS = 5 * 60_000;

/** Dehqonga SMS xabarnomalar: har bir bitimdan keyin (tranzaksiya yakunlangach) bir martalik, xato bo'lsa qayta uriniladi */
@Injectable()
export class AgentNotifyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('AgentSms');
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService, @Inject(SMS_PROVIDER) private readonly sms: SmsProvider, @Inject(APP_ENV) private readonly env: AppEnv) {}

  onModuleInit() {
    if (this.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => { void this.flush({}); }, SWEEP_MS);
    this.timer.unref?.();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  /** To'lov (bron) bo'yicha hali yuborilmagan "sotildi" SMS larini yuboradi. Hech qachon istisno tashlamaydi. */
  async flushForBooking(bookingId: string): Promise<number> {
    const pay = await this.prisma.payment.findUnique({ where: { bookingId }, select: { id: true } });
    return pay ? this.flush({ paymentId: pay.id }) : 0;
  }

  async flush(where: object): Promise<number> {
    let sent = 0;
    try {
      const rows = await this.prisma.agentEarning.findMany({
        where: { smsSentAt: null, managedFarmerId: { not: null }, ...where },
        include: { agent: { select: { fullName: true } }, managedFarmer: { select: { phone: true, language: true } } },
        take: 50,
      });
      for (const r of rows) {
        if (!r.managedFarmer) continue;
        const claimed = await this.prisma.agentEarning.updateMany({ where: { id: r.id, smsSentAt: null }, data: { smsSentAt: new Date() } });
        if (claimed.count === 0) continue;
        try {
          const res = await this.sms.send(r.managedFarmer.phone, buildAgentSms(normLang(r.managedFarmer.language), { kind: 'SOLD', product: r.productName, amount: fmtMoney(r.farmerNet), agent: r.agent.fullName, partial: r.partial }));
          if (res && res.delivered === false) { this.logger.warn(`Agent SMS yetkazilmadi (${r.id}): ${r.managedFarmer.phone.slice(0, 7)}*** Telegram botni ulamagan`); continue; }
          sent++;
        } catch (e) {
          await this.prisma.agentEarning.update({ where: { id: r.id }, data: { smsSentAt: null } }).catch(() => undefined);
          this.logger.error(`SMS yuborilmadi (${r.id}): ${(e as Error).message}`);
        }
      }
    } catch (e) { this.logger.error(`SMS navbati: ${(e as Error).message}`); }
    return sent;
  }

  /** Xaridor qisman qabul so'rovini yubordi: agent orqali joylangan e'lon bo'lsa, dehqonga SMS */
  async partialProposed(shipmentId: string): Promise<boolean> {
    try {
      const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { booking: { select: { product: { select: { name: true, managedFarmer: { select: { phone: true, language: true } }, createdByAgent: { select: { fullName: true } } } } } } } });
      const p = s?.booking?.product;
      if (!p?.managedFarmer || !p.createdByAgent) return false;
      const res = await this.sms.send(p.managedFarmer.phone, buildAgentSms(normLang(p.managedFarmer.language), { kind: 'PARTIAL_PROPOSED', product: p.name, agent: p.createdByAgent.fullName }));
      if (res && res.delivered === false) { this.logger.warn(`Qisman qabul xabari yetkazilmadi: ${p.managedFarmer.phone.slice(0, 7)}*** Telegram botni ulamagan`); return false; }
      return true;
    } catch (e) { this.logger.error(`Qisman qabul SMS: ${(e as Error).message}`); return false; }
  }
}
