import { HttpException, HttpStatus } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { logEvent } from '../common/log';

const DAY_MS = 24 * 3_600_000;

/**
 * Bir telefon raqamga sutkasiga ko'pi bilan `limit` ta SMS kod (ro'yxatdan o'tish + kirish + parolni tiklash birgalikda).
 * Raqam ro'yxatdan o'tgan yoki o'tmaganidan qat'i nazar sanaladi: javob akkaunt mavjudligini oshkor qilmaydi.
 * 60 soniyalik kutish alohida: throttler `forgot-cooldown` (OTP_RESEND_COOLDOWN_SECONDS).
 */
export async function consumeDailyOtpQuota(prisma: Pick<PrismaClient, 'otpSend'>, phone: string, limit: number): Promise<void> {
  const since = new Date(Date.now() - DAY_MS);
  const used = await prisma.otpSend.count({ where: { phone, createdAt: { gte: since } } });
  if (used >= limit) {
    logEvent('sms', 'daily_limit', { phone: `${phone.slice(0, 7)}***`, limit });
    throw new HttpException(`Bugungi SMS kodlar limiti tugadi (kuniga ${limit} ta). Ertaga qayta urinib ko'ring`, HttpStatus.TOO_MANY_REQUESTS);
  }
  await prisma.otpSend.create({ data: { phone } });
  if (Math.random() < 0.02) await prisma.otpSend.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 2 * DAY_MS) } } }); // eskirganlarni vaqti-vaqti bilan tozalash
}
