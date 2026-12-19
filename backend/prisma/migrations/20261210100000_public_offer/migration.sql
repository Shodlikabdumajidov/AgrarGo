-- AlterTable
ALTER TABLE "User" ADD COLUMN     "offerAccepted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "offerAcceptedAt" TIMESTAMP(3),
ADD COLUMN     "offerAcceptedIp" TEXT,
ADD COLUMN     "offerVersion" TEXT;

-- CreateTable
CREATE TABLE "OfferAcceptance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "context" TEXT NOT NULL DEFAULT 'REGISTER',
    "ip" TEXT,
    "userAgent" TEXT,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OfferAcceptance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OfferAcceptance_userId_acceptedAt_idx" ON "OfferAcceptance"("userId", "acceptedAt");

-- AddForeignKey
ALTER TABLE "OfferAcceptance" ADD CONSTRAINT "OfferAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

