-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('NONE', 'OPEN', 'RESOLVED_FULL', 'RESOLVED_PARTIAL');

-- CreateEnum
CREATE TYPE "DealStage" AS ENUM ('DEPOSIT_PENDING', 'DEPOSIT_PAID', 'LOADED', 'DELIVERED', 'FINAL_PENDING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PaymentStage" AS ENUM ('DEPOSIT', 'FINAL');

-- CreateEnum
CREATE TYPE "DealPaymentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PackagingKind" AS ENUM ('BAG', 'CRATE', 'STANDARD_CRATE');

-- CreateEnum
CREATE TYPE "CreatedByType" AS ENUM ('FARMER', 'OPERATOR');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('OPEN', 'FULL', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "allowedSpoilagePercent" DECIMAL(5,2) NOT NULL DEFAULT 5,
ADD COLUMN     "dealStage" "DealStage",
ADD COLUMN     "deliveredAt" TIMESTAMP(3),
ADD COLUMN     "deliveryPhotos" TEXT[],
ADD COLUMN     "depositAmount" DECIMAL(20,2),
ADD COLUMN     "depositPercent" INTEGER,
ADD COLUMN     "disputeDeadline" TIMESTAMP(3),
ADD COLUMN     "disputeNote" TEXT,
ADD COLUMN     "disputeSpoilagePercent" DECIMAL(5,2),
ADD COLUMN     "disputeStatus" "DisputeStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "loadedAt" TIMESTAMP(3),
ADD COLUMN     "loadingPhotos" TEXT[],
ADD COLUMN     "loadingWeightKg" DECIMAL(12,2),
ADD COLUMN     "receiptAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "remainingAmount" DECIMAL(20,2),
ADD COLUMN     "stagedPayment" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "receiptHash" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "createdByType" "CreatedByType" NOT NULL DEFAULT 'FARMER',
ADD COLUMN     "createdByUserId" TEXT,
ADD COLUMN     "packagingKind" "PackagingKind",
ADD COLUMN     "priceBagPerKg" DECIMAL(12,2),
ADD COLUMN     "priceCratePerKg" DECIMAL(12,2),
ADD COLUMN     "priceStdCratePerKg" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "DealPayment" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "amount" DECIMAL(20,2) NOT NULL,
    "paymentStage" "PaymentStage" NOT NULL,
    "receiptImage" TEXT,
    "receiptHash" TEXT NOT NULL,
    "status" "DealPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealHistory" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "changedBy" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShipmentBatch" (
    "id" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "productCategory" TEXT NOT NULL,
    "collectionDate" TIMESTAMP(3) NOT NULL,
    "targetTons" DECIMAL(10,2) NOT NULL,
    "collectedTons" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "BatchStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShipmentBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BatchParticipation" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "farmerId" TEXT NOT NULL,
    "tons" DECIMAL(10,2) NOT NULL,
    "productId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BatchParticipation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DealPayment_receiptHash_key" ON "DealPayment"("receiptHash");

-- CreateIndex
CREATE INDEX "DealPayment_dealId_paymentStage_status_idx" ON "DealPayment"("dealId", "paymentStage", "status");

-- CreateIndex
CREATE INDEX "DealHistory_dealId_createdAt_idx" ON "DealHistory"("dealId", "createdAt");

-- CreateIndex
CREATE INDEX "ShipmentBatch_status_collectionDate_idx" ON "ShipmentBatch"("status", "collectionDate");

-- CreateIndex
CREATE UNIQUE INDEX "BatchParticipation_batchId_farmerId_key" ON "BatchParticipation"("batchId", "farmerId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_receiptHash_key" ON "Payment"("receiptHash");

-- AddForeignKey
ALTER TABLE "DealPayment" ADD CONSTRAINT "DealPayment_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealPayment" ADD CONSTRAINT "DealPayment_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealHistory" ADD CONSTRAINT "DealHistory_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BatchParticipation" ADD CONSTRAINT "BatchParticipation_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ShipmentBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BatchParticipation" ADD CONSTRAINT "BatchParticipation_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "Farmer"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Namunaviy partiyalar (Samarqand -> Toshkent): bosh sahifada «Shu hafta yuk yig'ilyapti»
INSERT INTO "ShipmentBatch" ("id","route","productCategory","collectionDate","targetTons","collectedTons","status","updatedAt")
VALUES
 ('00000000-0000-4000-8000-0000000b0001','Samarqand → Toshkent','Pomidor', now() + interval '3 days', 10, 0, 'OPEN', now()),
 ('00000000-0000-4000-8000-0000000b0002','Samarqand → Toshkent','Kartoshka', now() + interval '5 days', 20, 0, 'OPEN', now())
ON CONFLICT DO NOTHING;
