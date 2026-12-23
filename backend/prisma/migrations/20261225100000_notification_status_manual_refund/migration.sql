-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "ManualRefundStatus" AS ENUM ('NONE', 'PENDING', 'COMPLETED');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "manualRefundAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
ADD COLUMN     "manualRefundCompletedAt" TIMESTAMP(3),
ADD COLUMN     "manualRefundCompletedBy" TEXT,
ADD COLUMN     "manualRefundNote" TEXT,
ADD COLUMN     "manualRefundReason" TEXT,
ADD COLUMN     "manualRefundStatus" "ManualRefundStatus" NOT NULL DEFAULT 'NONE';

-- AlterTable
ALTER TABLE "NotificationLog" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastError" TEXT,
ADD COLUMN     "payload" JSONB,
ADD COLUMN     "sentAt" TIMESTAMP(3),
ADD COLUMN     "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "NotificationLog_status_attempts_idx" ON "NotificationLog"("status", "attempts");


-- Eski yozuvlar (status ustuni yo'q davrida): yuborilgandan keyingina qoldirilgan, xato bo'lsa o'chirilgan -> SENT
UPDATE "NotificationLog" SET "status" = 'SENT', "sentAt" = "createdAt";
