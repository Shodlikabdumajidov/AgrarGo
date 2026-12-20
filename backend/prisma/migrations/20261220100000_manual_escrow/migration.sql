-- Qo'lda (chek orqali) kafolatli to'lov
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'PAYMENT_REVIEW';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'PAYMENT_REJECTED';

ALTER TABLE "Payment" ADD COLUMN "orderNo" SERIAL NOT NULL,
  ADD COLUMN "proofSubmittedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedAt" TIMESTAMP(3),
  ADD COLUMN "reviewedBy" TEXT,
  ADD COLUMN "rejectReason" TEXT,
  ADD COLUMN "reviewChatId" TEXT,
  ADD COLUMN "reviewMessageId" INTEGER,
  ADD COLUMN "payoutPaidAt" TIMESTAMP(3),
  ADD COLUMN "payoutPaidBy" TEXT,
  ADD COLUMN "payoutNote" TEXT;

CREATE UNIQUE INDEX "Payment_orderNo_key" ON "Payment"("orderNo");
