// Qisman qabul qilish (Partial Escrow) bildirishnomalari: uz / ru / en. Qiymatlar chaqiruvchi tomonidan HTML-escape qilinadi.
export type Lang = 'uz' | 'ru' | 'en';
export type PartialEvent = 'PROPOSED' | 'EVIDENCE' | 'CONFIRMED' | 'DISPUTED' | 'EXPIRED' | 'RESOLVED' | 'HOLD_RESOLVED';
export type PartialAudience = 'MARKET' | 'FARMER' | 'DRIVER' | 'STAFF';

export interface PartialData {
  cargo: string; total: string; accepted: string; rejected: string; reason: 'DAMAGED_IN_TRANSIT' | 'LOW_QUALITY' | 'SHORTAGE' | null; comment: string | null;
  farmer: string; buyer: string; driver: string; photos: number; percent: number | null; resolvedBy: string | null;
  holdAmount: string | null; holdStatus: 'HELD' | 'RELEASED' | 'REFUNDED' | null; cur: string;
}

const REASON: Record<Lang, Record<string, string>> = {
  uz: { DAMAGED_IN_TRANSIT: "yo'lda ezilgan/buzilgan", LOW_QUALITY: 'sifati mos emas', SHORTAGE: 'vazni kam chiqqan' },
  ru: { DAMAGED_IN_TRANSIT: 'повреждено в пути', LOW_QUALITY: 'качество не соответствует', SHORTAGE: 'недовес' },
  en: { DAMAGED_IN_TRANSIT: 'damaged in transit', LOW_QUALITY: 'quality does not match', SHORTAGE: 'short weight' },
};
const CUR: Record<Lang, string> = { uz: "so'm", ru: 'сум', en: 'UZS' };

export const normLang = (l: string | null | undefined): Lang => (l === 'ru' || l === 'en' ? l : 'uz');
const money = (v: string, lang: Lang) => `${Number(v).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ${CUR[lang]}`;
const qty = (v: string) => `${Number(v).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} kg`;

interface Amounts { fermerPayout: string; buyerRefund: string; driverPayout: string }

const L = {
  uz: {
    receipt: '🧾 <b>Chek</b>', cargo: 'Yuk', total: 'Jami', accepted: 'Qabul qilindi', rejected: 'Rad etildi', reason: 'Sabab', comment: 'Izoh',
    farmer: '💚 Fermerga', refund: '↩️ Xaridorga qaytadi', driver: "🚚 Haydovchiga (yo'l haqi)", hold: "🔒 Haydovchi ushlanmasi", holdHeld: 'moderator qaroriga qadar muzlatilgan', holdReleased: "haydovchiga o'tkazildi", holdRefunded: 'xaridorga qaytarildi',
    proposedFarmer: "⚠️ <b>Xaridor yukni qisman qabul qildi</b>", proposedFarmerTail: "Foto-dalilni ko'rib chiqing va 24 soat ichida javob bering: «Roziman» bosilsa pul shu zahoti taqsimlanadi, «E'tiroz» bosilsa moderator ko'radi. Javob bo'lmasa bitim avtomatik moderatorga yuboriladi.",
    proposedMarket: "✅ <b>Qisman qabul so'rovingiz yuborildi</b>", proposedMarketTail: 'Fermer tasdiqlaguncha pul escrow\'da saqlanadi (24 soat).', proposedDriver: "ℹ️ <b>Xaridor yukni qisman qabul qilmoqda</b>", proposedDriverTail: "Fermer yoki moderator qaroriga qadar topshirish to'xtatildi.",
    evidence: '📷 <b>Foto-dalil yuklandi</b>', evidenceBody: (n: number) => `${n} ta rasm. Ularni ilovada (Bitimlar bo'limi) kattalashtirib ko'ring.`,
    confirmed: "✅ <b>Fermer tasdiqladi: escrow taqsimlandi</b>", disputedFarmer: "⚖️ <b>E'tiroz moderatorga yuborildi</b>", disputedOthers: "⚖️ <b>Bitim nizoli: moderator ko'rib chiqadi</b>", disputedStaff: "⚖️ <b>Moderator navbatida yangi nizo</b>",
    expired: "Fermer 24 soat ichida javob bermadi.", resolved: (p: number) => `⚖️ <b>Moderator qarori: fermerga mahsulot summasining ${p}%</b>`, holdResolved: "🔓 <b>Haydovchi ushlanmasi hal qilindi</b>",
    yes: '✅ Roziman, pulni yechish', no: "⚖️ E'tiroz bildirish", open: '📲 Ilovada ko‘rish',
  },
  ru: {
    receipt: '🧾 <b>Чек</b>', cargo: 'Груз', total: 'Всего', accepted: 'Принято', rejected: 'Отклонено', reason: 'Причина', comment: 'Комментарий',
    farmer: '💚 Фермеру', refund: '↩️ Возврат покупателю', driver: '🚚 Водителю (за перевозку)', hold: '🔒 Удержание водителя', holdHeld: 'заморожено до решения модератора', holdReleased: 'выплачено водителю', holdRefunded: 'возвращено покупателю',
    proposedFarmer: '⚠️ <b>Покупатель принял груз частично</b>', proposedFarmerTail: 'Посмотрите фото-доказательства и ответьте в течение 24 часов: «Согласен» — деньги распределятся сразу, «Возражение» — решит модератор. Без ответа сделка автоматически уйдёт модератору.',
    proposedMarket: '✅ <b>Ваш запрос на частичную приёмку отправлен</b>', proposedMarketTail: 'До подтверждения фермера деньги остаются в эскроу (24 часа).', proposedDriver: 'ℹ️ <b>Покупатель принимает груз частично</b>', proposedDriverTail: 'Сдача приостановлена до решения фермера или модератора.',
    evidence: '📷 <b>Фото-доказательства загружены</b>', evidenceBody: (n: number) => `Фото: ${n}. Откройте их в приложении (раздел «Сделки») и увеличьте.`,
    confirmed: '✅ <b>Фермер подтвердил: эскроу распределён</b>', disputedFarmer: '⚖️ <b>Возражение отправлено модератору</b>', disputedOthers: '⚖️ <b>Сделка спорная: решит модератор</b>', disputedStaff: '⚖️ <b>Новый спор в очереди модератора</b>',
    expired: 'Фермер не ответил в течение 24 часов.', resolved: (p: number) => `⚖️ <b>Решение модератора: фермеру ${p}% суммы товара</b>`, holdResolved: '🔓 <b>Удержание водителя урегулировано</b>',
    yes: '✅ Согласен, получить деньги', no: '⚖️ Возражение', open: '📲 Открыть в приложении',
  },
  en: {
    receipt: '🧾 <b>Receipt</b>', cargo: 'Load', total: 'Total', accepted: 'Accepted', rejected: 'Rejected', reason: 'Reason', comment: 'Comment',
    farmer: '💚 To the farmer', refund: '↩️ Refund to the buyer', driver: '🚚 To the driver (freight)', hold: '🔒 Driver holdback', holdHeld: 'frozen until the moderator decides', holdReleased: 'paid to the driver', holdRefunded: 'refunded to the buyer',
    proposedFarmer: '⚠️ <b>The buyer accepted the load partially</b>', proposedFarmerTail: 'Review the photo evidence and answer within 24 hours: "Agree" releases the money immediately, "Object" sends it to a moderator. With no answer the deal goes to a moderator automatically.',
    proposedMarket: '✅ <b>Your partial-acceptance request was sent</b>', proposedMarketTail: 'The money stays in escrow until the farmer confirms (24 hours).', proposedDriver: 'ℹ️ <b>The buyer is accepting the load partially</b>', proposedDriverTail: 'Handover is paused until the farmer or a moderator decides.',
    evidence: '📷 <b>Photo evidence uploaded</b>', evidenceBody: (n: number) => `${n} photo(s). Open them in the app (Deals) and zoom in.`,
    confirmed: '✅ <b>The farmer confirmed: escrow distributed</b>', disputedFarmer: '⚖️ <b>Objection sent to a moderator</b>', disputedOthers: '⚖️ <b>The deal is disputed: a moderator will review it</b>', disputedStaff: '⚖️ <b>New dispute in the moderator queue</b>',
    expired: 'The farmer did not answer within 24 hours.', resolved: (p: number) => `⚖️ <b>Moderator decision: ${p}% of the goods amount goes to the farmer</b>`, holdResolved: '🔓 <b>Driver holdback settled</b>',
    yes: '✅ Agree, release the money', no: '⚖️ Object', open: '📲 Open in the app',
  },
} as const;

export function partialButtons(lang: Lang) { return { yes: L[lang].yes, no: L[lang].no, open: L[lang].open }; }

/** Chek: miqdorlar va taqsimot (rol bo'yicha: haydovchi mahsulot summalarini ko'rmaydi) */
function receipt(lang: Lang, aud: PartialAudience, d: PartialData, a: Amounts | null, esc: (s: string) => string) {
  const t = L[lang]; const lines = [`${t.receipt}`, `${t.cargo}: «${esc(d.cargo)}»`, `${t.total}: ${qty(d.total)}`, `${t.accepted}: ${qty(d.accepted)}`, `${t.rejected}: ${qty(d.rejected)}${d.reason ? ` (${REASON[lang][d.reason]})` : ''}`];
  if (d.comment && aud !== 'DRIVER') lines.push(`${t.comment}: ${esc(d.comment)}`);
  if (a && aud !== 'DRIVER') { lines.push(`${t.farmer}: ${money(a.fermerPayout, lang)}`, `${t.refund}: ${money(a.buyerRefund, lang)}`); }
  if (a && (aud === 'DRIVER' || aud === 'STAFF' || aud === 'MARKET' || aud === 'FARMER')) lines.push(`${t.driver}: ${money(a.driverPayout, lang)}`);
  if (d.holdAmount) lines.push(`${t.hold}: ${money(d.holdAmount, lang)} — ${d.holdStatus === 'RELEASED' ? t.holdReleased : d.holdStatus === 'REFUNDED' ? t.holdRefunded : t.holdHeld}`);
  return lines.join('\n');
}

/** Xabar matni; amounts — joriy/yakuniy taqsimot (taklif bosqichida taxminiy) */
export function buildPartialMessage(lang: Lang, event: PartialEvent, aud: PartialAudience, d: PartialData, a: Amounts | null, esc: (s: string) => string): string {
  const t = L[lang]; const r = receipt(lang, aud, d, a, esc);
  switch (event) {
    case 'PROPOSED': return aud === 'FARMER' ? `${t.proposedFarmer}\n${r}\n\n${t.proposedFarmerTail}` : aud === 'MARKET' ? `${t.proposedMarket}\n${r}\n\n${t.proposedMarketTail}` : `${t.proposedDriver}\n${r}\n\n${t.proposedDriverTail}`;
    case 'EVIDENCE': return `${t.evidence}\n${t.evidenceBody(d.photos)}`;
    case 'CONFIRMED': return `${t.confirmed}\n${r}`;
    case 'DISPUTED': case 'EXPIRED': {
      const head = aud === 'FARMER' ? t.disputedFarmer : aud === 'STAFF' ? t.disputedStaff : t.disputedOthers;
      return `${head}${event === 'EXPIRED' ? `\n${t.expired}` : ''}\n${r}`;
    }
    case 'RESOLVED': return `${t.resolved(d.percent ?? 0)}\n${r}`;
    case 'HOLD_RESOLVED': return `${t.holdResolved}\n${r}`;
  }
}

/** Bot callback javoblari (qisqa) */
export const PARTIAL_CALLBACK: Record<Lang, { confirmed: string; disputed: string }> = {
  uz: { confirmed: "✅ Tasdiqlandi: pul taqsimlandi", disputed: "⚖️ E'tiroz moderatorga yuborildi" },
  ru: { confirmed: '✅ Подтверждено: деньги распределены', disputed: '⚖️ Возражение отправлено модератору' },
  en: { confirmed: '✅ Confirmed: money distributed', disputed: '⚖️ Objection sent to a moderator' },
};
