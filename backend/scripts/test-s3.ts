/**
 * S3 / Backblaze B2 smoke-test (5 daqiqada): bitta kichik faylni yuklaydi, o'qiydi, imzolangan havolani tekshiradi, o'chiradi.
 *
 * Ishga tushirish (backend papkasida):
 *   S3_ENDPOINT=https://s3.us-west-004.backblazeb2.com S3_BUCKET=bucket-nomi S3_REGION=us-west-004 \
 *   S3_ACCESS_KEY=keyID S3_SECRET_KEY=applicationKey npm run test:s3
 *
 * Backblaze B2: Buckets → S3 endpoint; App Keys → keyID (=S3_ACCESS_KEY) va applicationKey (=S3_SECRET_KEY).
 * Skript faqat `smoke-test/` prefiksidagi vaqtinchalik fayl yaratadi va oxirida o'chiradi. Maxfiy kalitlarni chiqarmaydi.
 */
import { S3Store } from '../dist/storage/s3-store.js';

const need = ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY', 'S3_SECRET_KEY'];
const miss = need.filter((k) => !process.env[k]);
if (miss.length) { console.error(`❌ Muhit o'zgaruvchilari yetishmayapti: ${miss.join(', ')}`); process.exit(2); }

const s = new S3Store({ endpoint: process.env.S3_ENDPOINT!.replace(/\/$/, ''), bucket: process.env.S3_BUCKET!, region: process.env.S3_REGION || 'us-east-1', accessKey: process.env.S3_ACCESS_KEY!, secretKey: process.env.S3_SECRET_KEY! });
const key = `smoke-test/agrargo-${Date.now()}.txt`;
const body = Buffer.from(`AgrarGo S3 smoke test ${new Date().toISOString()}`);
let step = '';
const ok = (m: string) => console.log(`✅ ${m}`);

try {
  step = 'yuklash (PutObject)'; const url = await s.put(key, body, 'text/plain'); ok(`${step}: ${url}`);
  step = "mavjudligini tekshirish (HeadObject)"; if (!(await s.exists(key))) throw new Error('fayl yuklandi, lekin topilmadi'); ok(step);
  step = "o'qish (GetObject)"; const got = await s.get(key); if (!got || !got.data.equals(body)) throw new Error("o'qilgan ma'lumot yuborilganga teng emas"); ok(`${step}: ${got.data.length} bayt, mos`);
  step = 'imzolangan havola (presigned GET)';
  const signed = await s.signedUrl(key, 60); const r = await fetch(signed);
  if (!r.ok || Buffer.from(await r.arrayBuffer()).toString() !== body.toString()) throw new Error(`HTTP ${r.status}`);
  ok(`${step}: ishlaydi (60 soniya amal qiladi)`);
  step = "o'chirish (DeleteObject)"; await s.delete(key); if (await s.exists(key)) throw new Error("o'chirilmadi"); ok(step);
  console.log("\n🎉 Hammasi ishlayapti: STORAGE_DRIVER=s3 bilan chek rasmlarini xavfsiz saqlash mumkin.");
} catch (e: any) {
  console.error(`\n❌ Xato — bosqich: ${step}\n   ${e?.name ?? 'Error'}: ${e?.message ?? e}`);
  console.error("   Tekshiring: endpoint (https://s3.<region>.backblazeb2.com), bucket nomi, region, kalit huquqlari (read/write/delete).");
  await s.delete(key).catch(() => undefined);
  process.exitCode = 1;
} finally { s.destroy(); }
