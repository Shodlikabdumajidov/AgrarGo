import { ForbiddenException } from '@nestjs/common';
import { KycStatus, PrismaClient } from '@prisma/client';
import { AppEnv } from '../config/env.validation';

/**
 * KYC ro'yxatdan o'tishda emas, BIRINCHI to'lov / bitimni tasdiqlash bosqichida talab qilinadi:
 * hujjatlar yuborilgan (PENDING) yoki tasdiqlangan (VERIFIED) bo'lsa o'tadi. Rad etilgan yoki hech narsa yuklanmagan bo'lsa — 403.
 */
export async function assertKycForPayment(prisma: Pick<PrismaClient, 'user'>, env: Pick<AppEnv, 'KYC_REQUIRED_FOR_PAYMENT'>, userId: string): Promise<void> {
  if (!env.KYC_REQUIRED_FOR_PAYMENT) return;
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { kycStatus: true } });
  if (u && (u.kycStatus === KycStatus.VERIFIED || u.kycStatus === KycStatus.PENDING)) return;
  throw new ForbiddenException("Birinchi to'lov yoki bitimni tasdiqlashdan oldin shaxsingizni tasdiqlang: Profil → Hujjatlar (KYC) bo'limiga hujjat yuklang");
}
