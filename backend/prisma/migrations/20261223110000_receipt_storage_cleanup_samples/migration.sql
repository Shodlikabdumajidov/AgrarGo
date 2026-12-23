-- AlterTable
ALTER TABLE "DealPayment" ADD COLUMN     "receiptImageUrl" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "receiptImageUrl" TEXT;


-- Namunaviy partiyalar endi migratsiyada emas (faqat lokal dev: npm run seed:batches).
-- Qat'iy shart: faqat shu ikki aniq ID, yig'ilgan hajm 0, holati OPEN va birorta ham BatchParticipation bog'lanmagan.
-- (Booking partiyaga bog'lanmaydi — faqat BatchParticipation orqali.) Boshqa hech narsa o'chmaydi.
-- Avval qo'llangan bo'lsa ularni olib tashlaymiz (faqat tegilmagan: hech kim qo'shilmagan va yig'ilgan hajm 0).
DELETE FROM "ShipmentBatch"
WHERE "id" IN ('00000000-0000-4000-8000-0000000b0001', '00000000-0000-4000-8000-0000000b0002')
  AND "collectedTons" = 0
  AND "status" = 'OPEN'
  AND NOT EXISTS (SELECT 1 FROM "BatchParticipation" p WHERE p."batchId" = "ShipmentBatch"."id");
