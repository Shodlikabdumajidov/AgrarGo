import { Controller, Get, Header, MessageEvent, Param, ParseUUIDPipe, Sse, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { SkipThrottle } from '@nestjs/throttler';
import { Observable } from 'rxjs';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { RolesGuard } from '../../common/roles.guard';
import { TrackingHub } from './tracking.hub';
import { TrackingService } from './tracking.service';
import { TrackingEvent } from './tracking.types';

const HEARTBEAT_MS = 25_000;

/** Jonli kuzatuv: snapshot (REST) va real vaqt oqimi (SSE). Faqat yuk ishtirokchilari (haydovchi, fermer, market) va admin. */
@Controller('tracking')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.DRIVER, Role.FARMER, Role.MARKET, Role.ADMIN)
export class TrackingController {
  constructor(private readonly tracking: TrackingService, private readonly hub: TrackingHub) {}

  /** Hozir yo'ldagi yuklarim */
  @Get('active')
  @Header('Cache-Control', 'no-store')
  active(@CurrentUser() user: any) { return this.tracking.activeFor(user); }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  snapshot(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) { return this.tracking.snapshot(user, id); }

  /**
   * Server-Sent Events: `event: location|status|ping`, `data: <TrackingEvent JSON>`.
   * Mijoz Authorization sarlavhali fetch-stream (yoki polling) ishlatadi; ulanish yopilganda obuna avtomatik bekor bo'ladi.
   */
  @Sse(':id/stream')
  @SkipThrottle()
  @Header('Cache-Control', 'no-store')
  @Header('X-Accel-Buffering', 'no')
  async stream(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string): Promise<Observable<MessageEvent>> {
    await this.tracking.assertAccess(user, id);
    return new Observable<MessageEvent>((sub) => {
      const send = (e: TrackingEvent) => sub.next({ type: e.type, data: e });
      const off = this.hub.subscribe(id, send);
      const beat = setInterval(() => sub.next({ type: 'ping', data: { t: Date.now() } }), HEARTBEAT_MS);
      sub.next({ type: 'ping', data: { t: Date.now() } }); // sarlavhalarni darhol yuboradi
      return () => { off(); clearInterval(beat); };
    });
  }
}
