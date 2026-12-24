# Jonli (production) chiqish chek-listi

> Jonli bazaga migratsiya FAQAT egasi ruxsat bergach qo'llanadi. Quyidagi tartibda, har qadamda to'xtab natijani tekshiring. Qadamlar 1–3 jonli bazaga YOZMAYDI.

## Qadam 1 — S3 / Backblaze B2 haqiqiy bucketda (`backend/` papkasi)

```bash
S3_ENDPOINT=https://s3.us-west-004.backblazeb2.com S3_BUCKET=<bucket> S3_REGION=us-west-004 \
S3_ACCESS_KEY=<keyID> S3_SECRET_KEY=<applicationKey> npm run test:s3
```
Kutilgan: **5 ta ✅** (yuklash, mavjudlik, o'qish, imzolangan havola, o'chirish). Bittasi ❌ bo'lsa — to'xtang, kalit/endpoint/region'ni tuzating. Keyin Render'da `STORAGE_DRIVER=s3` + 4–5 ta `S3_*`.

## Qadam 2 — Jonli baza nusxasini (`backup.dump`) LOKALGA tiklash

```bash
createdb agrargo_check
pg_restore --no-owner --no-privileges -d agrargo_check backup.dump     # (.sql bo'lsa: psql agrargo_check -f backup.sql)
export DATABASE_URL="postgresql://postgres:<parol>@localhost:5432/agrargo_check?schema=public"
```
Jonli (Supabase) `DATABASE_URL` bu terminalda o'rnatilmaganini `echo $DATABASE_URL` bilan tekshiring.

## Qadam 3 — `dry-run-cleanup.sql` (faqat o'qiydi)

```bash
psql agrargo_check -f backend/scripts/dry-run-cleanup.sql
```
Nechta namuna partiya o'chirilishi, qaysilariga tegilmasligi va jami partiyalar sonini ko'rsatadi. Kutilmagan qator bo'lsa — to'xtang.

## Qadam 4 — Migratsiyalarni NUSXAGA ketma-ket qo'llash

```bash
cd backend && npx prisma migrate status          # kutilayotganlar ro'yxati
npx prisma migrate deploy                        # tartib bilan:
#   20261223100000_… (partiyalar/bosqichli to'lov, agar hali bo'lmasa)
#   20261223110000_receipt_storage_cleanup_samples
#   20261224120000_notification_log_deal_actor
#   20261225100000_notification_status_manual_refund
#   (yangi migratsiya bo'lsa — `migrate status` ro'yxatida shu tartibda chiqadi; bu turda yangi migratsiya QO'SHILMADI)
npx prisma migrate status                        # "Database schema is up to date!"
```
Tekshiring: `SELECT status, count(*) FROM "NotificationLog" GROUP BY 1;` (eski yozuvlar `SENT`), `SELECT count(*) FROM "Booking" WHERE "manualRefundStatus" <> 'NONE';` (0).

## Qadam 5 — Ilovani shu nusxaga ulab 1 ta sinov bitim

```bash
cd backend && npm run build && DATABASE_URL="…/agrargo_check…" PAYMENT_MODE=manual … node dist/main.js
```
(`.env.example` dagi majburiy o'zgaruvchilar; Telegram tokenini sinov botiga qo'ying, jonli botga EMAS.) So'ng: bron → fermer tasdiqlaydi → bo'nak cheki → admin tasdiqlaydi → yuklash dalili → yetkazish → qabul → qoldiq cheki → COMPLETED. Admin panelida: «Boshqaruv paneli» (aylanma +bo'nak+qoldiq), «Ochiq nizolar» (bo'sh bo'limlar), notification FAILED = 0.

> **Muhim (birinchi sweep):** `FARMER_RESPONSE_TTL_HOURS=12` yoqilganda jonli bazada 12 soatdan eski, fermer javob bermagan PENDING bronlar birinchi sweep'dayoq (har 15 daqiqada 200 tadan) avtomatik bekor qilinadi. Avval soniga qarang: `SELECT count(*) FROM "Booking" WHERE status='PENDING' AND "createdAt" < now() - interval '12 hours';` — ko'p bo'lsa, birinchi deployda `FARMER_RESPONSE_TTL_HOURS=0` qo'yib, tekshirib, keyin yoqing.

## Qadam 6 — Faqat hammasi yaxshi bo'lsa, jonli bazaga (egasining ruxsati bilan)
Backup oling → `npx prisma migrate deploy` (jonli) → Render env: `DEAL_DEPOSIT_TTL_HOURS` (48), `FARMER_RESPONSE_TTL_HOURS` (12), `DEFAULT_DEPOSIT_PERCENT`, `KYC_ENFORCE_MODE` → birinchi real bitimda kuzating.

## Birinchi real bitimda kuzatiladigan narsalar
- `Admin → Ochiq nizolar`: «Qo'lda qaytarish kerak» va «Yuborilmagan xabarlar» bo'limlari bo'sh bo'lishi kerak; to'lsa — izoh bilan yoping / «Qayta yuborish» (tasdiq oynasi ikki marta xabar xavfi haqida ogohlantiradi).
- Boshqaruv paneli: «To'lovlar aylanmasi» (legacy + bosqichli), KYC, qo'lda qaytarish, yuborilmagan xabarlar kartalari.
