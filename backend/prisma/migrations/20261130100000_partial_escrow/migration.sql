-- CreateEnum
CREATE TYPE "PartialDisputeStatus" AS ENUM ('NONE', 'PARTIAL_PROPOSED', 'DISPUTED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "RejectionReason" AS ENUM ('DAMAGED_IN_TRANSIT', 'LOW_QUALITY', 'SHORTAGE');

-- CreateEnum
CREATE TYPE "HoldStatus" AS ENUM ('HELD', 'RELEASED', 'REFUNDED');

-- AlterEnum
ALTER TYPE "AdjustmentKind" ADD VALUE 'PARTIAL';

-- AlterEnum
ALTER TYPE "ShipmentStatus" ADD VALUE 'PARTIALLY_COMPLETED';

-- AlterTable
ALTER TABLE "Shipment" ADD COLUMN     "acceptedQuantity" DECIMAL(14,2),
ADD COLUMN     "adminFarmerPercent" INTEGER,
ADD COLUMN     "buyerRefund" DECIMAL(20,2),
ADD COLUMN     "disputeStatus" "PartialDisputeStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "driverHoldAmount" DECIMAL(20,2),
ADD COLUMN     "driverHoldStatus" "HoldStatus",
ADD COLUMN     "driverPayout" DECIMAL(20,2),
ADD COLUMN     "evidencePhotos" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "fermerPayout" DECIMAL(20,2),
ADD COLUMN     "partialDeadlineAt" TIMESTAMP(3),
ADD COLUMN     "partialDisputeNote" TEXT,
ADD COLUMN     "partialProposedAt" TIMESTAMP(3),
ADD COLUMN     "partialResolvedAt" TIMESTAMP(3),
ADD COLUMN     "partialResolvedBy" TEXT,
ADD COLUMN     "rejectedQuantity" DECIMAL(14,2),
ADD COLUMN     "rejectionComment" TEXT,
ADD COLUMN     "rejectionReason" "RejectionReason";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'uz';

