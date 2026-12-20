/* Build qilingan dist/ ni haqiqiy DI bilan ishga tushirib ko'radi (DB ulanishi kerak): `npm run verify:dist`.
 * Unit testlar mock ishlatgani uchun DI xatolari (masalan, SMS_PROVIDER ← TELEGRAM_API_ADAPTER) faqat shu yerda/e2e'da chiqadi.
 * Telegram tokeni soxta, polling o'chiq: tarmoqqa chiqilmaydi. */
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'verify-dist-secret-0123456789-abcdefghijklmnop';
process.env.TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '123456:VERIFYDISTTOKENVERIFYDISTTOKEN12345';
process.env.SMS_PROVIDER = 'telegram';
process.env.TELEGRAM_POLLING = 'false';
process.env.TELEGRAM_WEBHOOK_URL = '';
process.env.PAYMENT_ALLOW_SIMULATION = 'true';
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');
const { SMS_PROVIDER } = require('../dist/sms/sms-provider');
const { TELEGRAM_API } = require('../dist/telegram/telegram-api');
(async () => {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  const sms = app.get(SMS_PROVIDER), api = app.get(TELEGRAM_API);
  if (sms.name !== 'telegram' || !api) throw new Error(`DI noto'g'ri: SMS_PROVIDER=${sms.name}, TELEGRAM_API=${api ? 'ok' : 'null'}`);
  console.log(`OK: dist/AppModule ko'tarildi (SMS_PROVIDER=${sms.name}, TELEGRAM_API ulangan)`);
  await app.close();
})().catch((e) => { console.error('XATO:', e.message); process.exit(1); });
