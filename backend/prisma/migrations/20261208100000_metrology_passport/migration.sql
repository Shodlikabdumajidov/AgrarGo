-- CreateEnum
CREATE TYPE "StdQualityGrade" AS ENUM ('PREMIUM', 'FIRST', 'SECOND');

-- CreateEnum
CREATE TYPE "PackagingType" AS ENUM ('PLASTIC_CRATE_STD', 'WOOD_CRATE_STD', 'PALLET_BOX_STD', 'BULK_NO_TARE');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "passportCode" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "caliberMm" INTEGER,
ADD COLUMN     "crateCount" INTEGER,
ADD COLUMN     "defectPercent" DECIMAL(4,2),
ADD COLUMN     "grossWeightKg" DECIMAL(12,2),
ADD COLUMN     "isMetrologicallyVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "netWeightKg" DECIMAL(12,2),
ADD COLUMN     "packagingType" "PackagingType",
ADD COLUMN     "passportCode" TEXT,
ADD COLUMN     "qualityGrade" "StdQualityGrade",
ADD COLUMN     "recommendedTempC" TEXT,
ADD COLUMN     "scaleCertNumber" TEXT,
ADD COLUMN     "tolerancePercent" DECIMAL(4,2) NOT NULL DEFAULT 2.0,
ADD COLUMN     "unitTareKg" DECIMAL(6,2);

-- CreateIndex
CREATE UNIQUE INDEX "Booking_passportCode_key" ON "Booking"("passportCode");

-- CreateIndex
CREATE UNIQUE INDEX "Product_passportCode_key" ON "Product"("passportCode");

