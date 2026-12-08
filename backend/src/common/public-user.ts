import { hasAcceptedCurrentOffer } from '../offer/offer';
/**
 * Foydalanuvchini mijozga qaytarishdan oldin maxfiy maydonlarni olib tashlaydi:
 * parol xeshi, Telegram chat ID va bog'lash tokeni (xesh). Faqat `telegramLinked` belgisi ko'rinadi.
 */
export function publicUser<T extends {
  offerAccepted?: boolean; offerVersion?: string | null;
  passwordHash?: string; telegramChatId?: string | null; telegramAuthToken?: string | null;
  telegramAuthTokenExpiresAt?: Date | null; telegramLinkedAt?: Date | null;
}>(user: T) {
  const { passwordHash, telegramChatId, telegramAuthToken, telegramAuthTokenExpiresAt, telegramLinkedAt, ...safe } = user;
  // offerRequired: joriy offerta versiyasi hali qabul qilinmagan (yangi versiya chiqqanda ham true) — interfeys aksept oynasini ochadi
  return { ...safe, telegramLinked: !!telegramChatId, offerRequired: !hasAcceptedCurrentOffer(user) };
}
