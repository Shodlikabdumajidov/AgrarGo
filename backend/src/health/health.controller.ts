import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { logEvent } from '../common/log';
import { PrismaService } from '../prisma/prisma.service';

// Balancer/deploy tekshiruvi uchun: hech qanday ma'lumot oshkor qilmaydi
@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch (e) {
      logEvent('health', 'db_down', { error: String((e as Error)?.message ?? e).slice(0, 120) }, 'error');
      throw new ServiceUnavailableException({ status: 'error', db: 'down' });
    }
    return { status: 'ok', db: 'up' };
  }
}
