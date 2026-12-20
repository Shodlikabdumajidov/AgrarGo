import { SMS_PROVIDER } from '../src/sms/sms-provider';
import { TELEGRAM_API } from '../src/telegram/telegram-api';
import { bootApp, TestApp } from './helpers';

/** Haqiqiy DI (mock'siz): SMS_PROVIDER → TELEGRAM_API_ADAPTER modul chegarasidan o'tadimi? (Render'dagi xato) */
describe('AppModule DI bootstrap (SMS_PROVIDER=telegram)', () => {
  let t: TestApp;
  beforeAll(async () => { t = await bootApp({ TELEGRAM_BOT_TOKEN: '123456:DITESTTOKENDITESTTOKENDITEST12345', SMS_PROVIDER: 'telegram', TELEGRAM_POLLING: 'false', TELEGRAM_WEBHOOK_URL: '' }); });
  afterAll(async () => { await t.close(); });

  it("SMS_PROVIDER telegram provayderi bilan, TELEGRAM_API esa HttpTelegramApi sifatida ulanadi", () => {
    expect(t.app.get(SMS_PROVIDER).name).toBe('telegram');
    expect(t.app.get(TELEGRAM_API)).not.toBeNull();
  });
  it("token yo'q bo'lsa ham (simulyatsiya) AppModule ko'tariladi", async () => {
    const t2 = await bootApp({ TELEGRAM_BOT_TOKEN: '', SMS_PROVIDER: 'simulated' });
    expect(t2.app.get(SMS_PROVIDER).name).toBe('simulated');
    await t2.close();
  });
});
