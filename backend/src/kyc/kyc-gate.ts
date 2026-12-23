import { ForbiddenException } from '@nestjs/common';
import { KycStatus, PrismaClient } from '@prisma/client';
import { logEvent } from '../common/log';
import { AppEnv } from '../config/env.validation';

export const KYC_MESSAGE = "Birinchi to'lov yoki bitimni tasdiqlashdan oldin shaxsingizni tasdiqlang: Profil → Hujjatlar (KYC) bo'limiga hujjat yuklang";

/**
 * KYC ro'yxatdan o'tishda emas, BIRINCHI to'lov / bitimni tasdiqlash bosqichida tekshiriladi:
 * hujjatlar yuborilgan (PENDING) yoki tasdiqlangan (VERIFIED) bo'lsa o'tadi.
 * KYC_ENFORCE_MODE=warn (sukut): bloklamaydi, faqat jurnalga yozadi (qancha foydalanuvchi KYC'siz shu bosqichga yetdi) va `false` qaytaradi;
 * KYC_ENFORCE_MODE=strict: 403.
 * @returns true — KYC bor; false — yo'q (faqat warn rejimida)
 */
export async function assertKycForPayment(prisma: Pick<PrismaClient, 'user'>, env: Pick<AppEnv, 'KYC_ENFORCE_MODE'>, userId: string, step = 'payment'): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { kycStatus: true, role: true } });
  if (!u || u.kycStatus === KycStatus.VERIFIED) return true;
  if (u.kycStatus === KycStatus.PENDING) { // hujjat yuborilgan, hali tasdiqlanmagan: o'tadi, lekin kuzatiladi
    logEvent('payment', 'kyc_pending_bypass', { userId, role: u.role, step, mode: env.KYC_ENFORCE_MODE }, 'warn');
    return true;
  }
  logEvent('payment', 'kyc_missing', { userId, role: u.role, kycStatus: u.kycStatus, step, mode: env.KYC_ENFORCE_MODE }, 'warn');
  if (env.KYC_ENFORCE_MODE === 'strict') throw new ForbiddenException(KYC_MESSAGE);
  return false;
}
