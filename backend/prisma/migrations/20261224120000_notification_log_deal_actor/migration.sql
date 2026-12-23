-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "disputeRefundAmount" DECIMAL(14,2),
ADD COLUMN     "disputeResolutionNote" TEXT,
ADD COLUMN     "disputeResolvedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "DealHistory" ADD COLUMN     "actorId" TEXT,
ADD COLUMN     "actorRole" TEXT;

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "NotificationLog_idempotencyKey_key" ON "NotificationLog"("idempotencyKey");

-- CreateIndex
CREATE INDEX "NotificationLog_entityType_entityId_idx" ON "NotificationLog"("entityType", "entityId");

