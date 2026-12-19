-- CreateEnum
CREATE TYPE "TareType" AS ENUM ('PLASTIC_CRATE_600x400', 'WOOD_CRATE_STD', 'EURO_PALLET_1200x800');

-- CreateEnum
CREATE TYPE "TareStatus" AS ENUM ('REQUESTED', 'ACTIVE', 'RETURNED', 'DAMAGED');

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "advancePercent" INTEGER,
ADD COLUMN     "balancePaidAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "advancePercent" INTEGER,
ADD COLUMN     "expectedHarvestDate" TIMESTAMP(3),
ADD COLUMN     "isPreHarvest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lockedPricePerKg" DECIMAL(12,2);

-- CreateTable
CREATE TABLE "TareRental" (
    "id" TEXT NOT NULL,
    "renterId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "tareType" "TareType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "rentalDays" INTEGER NOT NULL,
    "totalRentFee" DECIMAL(20,2) NOT NULL,
    "depositAmount" DECIMAL(20,2) NOT NULL,
    "status" "TareStatus" NOT NULL DEFAULT 'REQUESTED',
    "depositRefunded" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "depositForfeited" DECIMAL(20,2) NOT NULL DEFAULT 0,
    "exchangeMarketId" TEXT,
    "providerRef" TEXT,
    "approvedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TareRental_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TareRental_renterId_idx" ON "TareRental"("renterId");

-- CreateIndex
CREATE INDEX "TareRental_providerId_status_idx" ON "TareRental"("providerId", "status");

-- AddForeignKey
ALTER TABLE "TareRental" ADD CONSTRAINT "TareRental_renterId_fkey" FOREIGN KEY ("renterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TareRental" ADD CONSTRAINT "TareRental_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Pre-Harvest avans 10-30%
ALTER TABLE "Product" ADD CONSTRAINT "Product_advancePercent_chk" CHECK ("advancePercent" IS NULL OR ("advancePercent" BETWEEN 10 AND 30));
