-- AlterTable
ALTER TABLE "PhoneVerification" ADD COLUMN     "chatId" TEXT,
ADD COLUMN     "chatVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "codeIssuedAt" TIMESTAMP(3),
ADD COLUMN     "linkTokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "PhoneVerification_linkTokenHash_key" ON "PhoneVerification"("linkTokenHash");

