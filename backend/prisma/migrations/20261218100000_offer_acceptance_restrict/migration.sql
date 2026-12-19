-- DropForeignKey
ALTER TABLE "OfferAcceptance" DROP CONSTRAINT "OfferAcceptance_userId_fkey";

-- AddForeignKey
ALTER TABLE "OfferAcceptance" ADD CONSTRAINT "OfferAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

