import { DealStage } from '@prisma/client';

/** Bosqichli bitimda bo'nak tasdiqlangach (yoki undan keyingi bosqichlarda) to'lov «kafolatlangan» hisoblanadi: haydovchi yukni olishi mumkin */
export const DEPOSIT_GUARANTEED_STAGES: DealStage[] = [DealStage.DEPOSIT_PAID, DealStage.LOADED, DealStage.DELIVERED, DealStage.FINAL_PENDING, DealStage.COMPLETED];

export function isDepositGuaranteed(b: { stagedPayment?: boolean | null; dealStage?: DealStage | null } | null | undefined): boolean {
  return !!b && !!b.stagedPayment && !!b.dealStage && DEPOSIT_GUARANTEED_STAGES.includes(b.dealStage);
}
