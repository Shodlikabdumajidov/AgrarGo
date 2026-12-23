# Jonli (production) chiqish chek-listi

> Jonli bazaga migratsiyani FAQAT egasi ruxsat bergach qo'llang. Quyidagi buyruqlar ma'lumot yozmaydi (1-buyruq faqat bucketda vaqtinchalik fayl yaratib o'chiradi).

## 1) S3 / Backblaze B2 haqiqiy bucketda tekshirish (`backend/` papkasida)

```bash
S3_ENDPOINT=https://s3.us-west-004.backblazeb2.com S3_BUCKET=<bucket> S3_REGION=us-west-004 \
S3_ACCESS_KEY=<keyID> S3_SECRET_KEY=<applicationKey> npm run test:s3
```
Kerakli env: `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` (majburiy), `S3_REGION` (B2 uchun endpoint'dagi region). Kutilgan natija: 5 ta ✅ (yuklash, mavjudlik, o'qish, imzolangan havola, o'chirish). Keyin Render'da `STORAGE_DRIVER=s3` + shu 5 ta `S3_*` qo'ying.

## 2) `dry-run-cleanup.sql` ni jonli baza NUSXASIDA (backup) ishga tushirish

```bash
createdb agrargo_check && pg_restore --no-owner -d agrargo_check <backup.dump> && psql agrargo_check -f backend/scripts/dry-run-cleanup.sql
```
(Supabase backup `.sql` bo'lsa: `psql agrargo_check -f <backup.sql>`.) Skript READ ONLY tranzaksiyada: nechta namuna partiya o'chirilishini, qaysilariga tegilmasligini va jami partiyalarni ko'rsatadi. Natija kutganingizdek bo'lsa, so'ng `prisma migrate deploy`.

## 3) Birinchi real bitimda kuzatiladigan narsalar

- `Admin → Ochiq nizolar`: «Qo'lda qaytarish kerak» va «Yuborilmagan xabarlar» bo'limlari bo'sh bo'lishi kerak; to'lsa — izoh bilan yoping / «Qayta yuborish».
- Boshqaruv paneli: «KYC tasdiqlanmagan bitimlar», «Qo'lda qaytarish kutilmoqda», «Yuborilmagan xabarlar».
- Render muhiti: `DEAL_DEPOSIT_TTL_HOURS` (sukut 48; 0 — avtomatik bekor qilish o'chiq), `DEFAULT_DEPOSIT_PERCENT`, `KYC_ENFORCE_MODE`.
