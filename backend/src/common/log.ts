/**
 * Yengil tuzilmali (JSON) jurnal: to'lov, SMS va chek xatolari uchun. Bir qator = bitta JSON (Render/Loki/Datadog'da qidirish oson).
 * Maxfiy ma'lumot (kod, parol, to'liq telefon) yozilmaydi — chaqiruvchi faqat niqoblangan qiymat beradi.
 * Testlarda sukut bo'yicha jim (LOG_JSON=1 bilan yoqiladi).
 */
export function logEvent(scope: 'payment' | 'sms' | 'receipt' | 'deal' | 'health', event: string, data: Record<string, unknown> = {}, level: 'info' | 'warn' | 'error' = 'warn'): void {
  if (process.env.NODE_ENV === 'test' && !process.env.LOG_JSON) return;
  const line = JSON.stringify({ ts: new Date().toISOString(), level, scope, event, ...data });
  (level === 'error' ? console.error : console.log)(line);
}
