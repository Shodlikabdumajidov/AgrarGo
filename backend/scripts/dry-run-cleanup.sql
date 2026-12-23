-- JONLI bazada tozalash migratsiyasini (20261223110000_receipt_storage_cleanup_samples) qo'llashdan OLDIN ishga tushiring.
-- Faqat o'qiydi (READ ONLY): hech narsani o'zgartirmaydi.
--   psql "$DATABASE_URL" -f scripts/dry-run-cleanup.sql
BEGIN READ ONLY;

\echo '=== 1) Migratsiya O''CHIRADIGAN yozuvlar (shu ro''yxat bo''sh bo''lishi ham normal) ==='
SELECT b."id", b."route", b."productCategory", b."targetTons", b."collectedTons", b."status"
FROM "ShipmentBatch" b
WHERE b."id" IN ('00000000-0000-4000-8000-0000000b0001', '00000000-0000-4000-8000-0000000b0002')
  AND b."collectedTons" = 0
  AND b."status" = 'OPEN'
  AND NOT EXISTS (SELECT 1 FROM "BatchParticipation" p WHERE p."batchId" = b."id");

\echo '=== 2) Nechta yozuvga tegadi ==='
SELECT count(*) AS will_delete
FROM "ShipmentBatch" b
WHERE b."id" IN ('00000000-0000-4000-8000-0000000b0001', '00000000-0000-4000-8000-0000000b0002')
  AND b."collectedTons" = 0 AND b."status" = 'OPEN'
  AND NOT EXISTS (SELECT 1 FROM "BatchParticipation" p WHERE p."batchId" = b."id");

\echo '=== 3) Namuna ID li, lekin TEGILMAYDIGAN (fermer qo''shilgan / hajm yig''ilgan) partiyalar ==='
SELECT b."id", b."collectedTons", b."status", (SELECT count(*) FROM "BatchParticipation" p WHERE p."batchId" = b."id") AS participants
FROM "ShipmentBatch" b
WHERE b."id" IN ('00000000-0000-4000-8000-0000000b0001', '00000000-0000-4000-8000-0000000b0002')
  AND (b."collectedTons" <> 0 OR b."status" <> 'OPEN' OR EXISTS (SELECT 1 FROM "BatchParticipation" p WHERE p."batchId" = b."id"));

\echo '=== 4) Jami partiyalar (taqqoslash uchun) ==='
SELECT count(*) AS all_batches FROM "ShipmentBatch";

ROLLBACK;
