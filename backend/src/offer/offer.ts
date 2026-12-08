/** Ommaviy offerta versiyasi. Matn o'zgarganda shu qiymat oshiriladi — foydalanuvchilardan qayta aksept so'raladi. */
export const CURRENT_OFFER_VERSION = 'v1.0-2026';
/** Offerta kuchga kirgan sana (ma'lumot uchun) */
export const OFFER_EFFECTIVE_FROM = '2026-12-10';

export type OfferContext = 'REGISTER' | 'LOGIN' | 'RE_ACCEPT' | 'ACTION';

/** Foydalanuvchi joriy versiyani qabul qilganmi? */
export function hasAcceptedCurrentOffer(u: { offerAccepted?: boolean | null; offerVersion?: string | null }): boolean {
  return !!u.offerAccepted && u.offerVersion === CURRENT_OFFER_VERSION;
}

/** Aksept yozuvi uchun User maydonlari (create/update ichiga yoyiladi) */
export function offerAcceptData(ip: string | undefined, now = new Date()) {
  return { offerAccepted: true, offerVersion: CURRENT_OFFER_VERSION, offerAcceptedAt: now, offerAcceptedIp: ip ? ip.slice(0, 64) : null };
}
