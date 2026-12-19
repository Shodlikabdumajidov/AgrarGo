-- CreateEnum
CREATE TYPE "AgentApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "agentCommissionAmount" DECIMAL(20,2) NOT NULL DEFAULT 0,
ADD COLUMN     "agentFarmerNet" DECIMAL(20,2),
ADD COLUMN     "agentId" TEXT,
ADD COLUMN     "managedFarmerId" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "agentCommissionRate" DECIMAL(6,4),
ADD COLUMN     "createdByAgentId" TEXT,
ADD COLUMN     "managedFarmerId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "agentBalance" DECIMAL(20,2) NOT NULL DEFAULT 0,
ADD COLUMN     "agentCommissionRate" DECIMAL(6,4) NOT NULL DEFAULT 0.02,
ADD COLUMN     "agentRegion" TEXT,
ADD COLUMN     "agentVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "isVerifiedAgent" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ManagedFarmer" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "village" TEXT NOT NULL,
    "payoutCardOrPhone" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'uz',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ManagedFarmer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentApplication" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "documentInfo" TEXT,
    "experience" TEXT,
    "status" "AgentApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentEarning" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "managedFarmerId" TEXT,
    "productName" TEXT NOT NULL,
    "gross" DECIMAL(20,2) NOT NULL,
    "rate" DECIMAL(6,4) NOT NULL,
    "commission" DECIMAL(20,2) NOT NULL,
    "farmerNet" DECIMAL(20,2) NOT NULL,
    "partial" BOOLEAN NOT NULL DEFAULT false,
    "smsSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentEarning_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ManagedFarmer_agentId_idx" ON "ManagedFarmer"("agentId");

-- CreateIndex
CREATE UNIQUE INDEX "ManagedFarmer_agentId_phone_key" ON "ManagedFarmer"("agentId", "phone");

-- CreateIndex
CREATE INDEX "AgentApplication_status_createdAt_idx" ON "AgentApplication"("status", "createdAt");

-- CreateIndex
CREATE INDEX "AgentApplication_userId_idx" ON "AgentApplication"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AgentEarning_paymentId_key" ON "AgentEarning"("paymentId");

-- CreateIndex
CREATE INDEX "AgentEarning_agentId_createdAt_idx" ON "AgentEarning"("agentId", "createdAt");

-- CreateIndex
CREATE INDEX "Product_createdByAgentId_idx" ON "Product"("createdByAgentId");

-- CreateIndex
CREATE INDEX "Product_managedFarmerId_idx" ON "Product"("managedFarmerId");

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_createdByAgentId_fkey" FOREIGN KEY ("createdByAgentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_managedFarmerId_fkey" FOREIGN KEY ("managedFarmerId") REFERENCES "ManagedFarmer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ManagedFarmer" ADD CONSTRAINT "ManagedFarmer_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentApplication" ADD CONSTRAINT "AgentApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentEarning" ADD CONSTRAINT "AgentEarning_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentEarning" ADD CONSTRAINT "AgentEarning_managedFarmerId_fkey" FOREIGN KEY ("managedFarmerId") REFERENCES "ManagedFarmer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

