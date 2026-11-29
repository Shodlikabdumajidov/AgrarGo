import { createHmac, timingSafeEqual } from 'crypto';

/** Telegram Web App foydalanuvchisi (initData.user) */
export interface WebAppUser { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string }

export type InitDataFailure = 'missing' | 'no_hash' | 'bad_hash' | 'no_auth_date' | 'expired' | 'from_future' | 'no_user';
export type InitDataResult = { ok: true; user: WebAppUser; authDate: number; queryId?: string } | { ok: false; reason: InitDataFailure };

/**
 * Telegram Mini App `initData` imzosini tekshiradi (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app):
 *   secret_key = HMAC_SHA256(key = "WebAppData", message = bot_token)
 *   hash       = hex(HMAC_SHA256(key = secret_key, message = data_check_string))
 * data_check_string — `hash` dan boshqa barcha maydonlar "kalit=qiymat" ko'rinishida, alifbo tartibida, "\n" bilan.
 * Imzo to'g'ri bo'lsa ham auth_date eskirgan (maxAgeSec dan eski) bo'lsa rad etiladi (replay himoyasi).
 */
export function verifyInitData(initData: string | undefined | null, botToken: string, maxAgeSec: number, nowSec = Math.floor(Date.now() / 1000)): InitDataResult {
  if (!initData || typeof initData !== 'string' || initData.length > 8192 || !botToken) return { ok: false, reason: 'missing' };
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return { ok: false, reason: 'no_hash' };
  const pairs: string[] = [];
  params.forEach((v, k) => { if (k !== 'hash') pairs.push(`${k}=${v}`); });
  pairs.sort();
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const calc = createHmac('sha256', secret).update(pairs.join('\n')).digest();
  const given = Buffer.from(hash, 'hex');
  if (given.length !== calc.length || !timingSafeEqual(given, calc)) return { ok: false, reason: 'bad_hash' };
  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: 'no_auth_date' };
  if (authDate > nowSec + 60) return { ok: false, reason: 'from_future' };
  if (nowSec - authDate > maxAgeSec) return { ok: false, reason: 'expired' };
  let user: WebAppUser;
  try { user = JSON.parse(params.get('user') ?? ''); } catch { return { ok: false, reason: 'no_user' }; }
  if (!user || typeof user.id !== 'number' || !Number.isSafeInteger(user.id)) return { ok: false, reason: 'no_user' };
  return { ok: true, user, authDate, queryId: params.get('query_id') ?? undefined };
}

/** Testlar uchun: to'g'ri imzolangan initData yasaydi (Telegram qilgandek) */
export function signInitData(fields: Record<string, string>, botToken: string): string {
  const pairs = Object.entries(fields).map(([k, v]) => `${k}=${v}`).sort();
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = createHmac('sha256', secret).update(pairs.join('\n')).digest('hex');
  const p = new URLSearchParams(fields); p.set('hash', hash);
  return p.toString();
}
