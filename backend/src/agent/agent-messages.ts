export type Lang = 'uz' | 'ru' | 'en';
export const normLang = (l?: string | null): Lang => (l === 'ru' || l === 'en' ? l : 'uz');

/** Summa: butun bo'lsa "1 234 000", tiyin bo'lsa "1 234 000.50" */
export function fmtMoney(v: { toFixed(n: number): string }): string {
  const s = v.toFixed(2);
  const [i, f] = s.split('.');
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return f === '00' ? g : `${g}.${f}`;
}

export type AgentSmsEvent =
  | { kind: 'SOLD'; product: string; amount: string; agent: string; partial: boolean }
  | { kind: 'PARTIAL_PROPOSED'; product: string; agent: string };

/** Dehqonga SMS (3 tilda). SOLD: "AgrarGo: Sizning [mahsulot] hosilingiz [summa] so'mga sotildi. Agent [Ism] orqali to'lov rasmiylashtirildi." */
export function buildAgentSms(lang: Lang, e: AgentSmsEvent): string {
  if (e.kind === 'SOLD') {
    if (lang === 'ru') return `AgrarGo: Ваш урожай «${e.product}» продан на ${e.amount} сум${e.partial ? ' (частичная приёмка)' : ''}. Оплата оформлена через агента ${e.agent}.`;
    if (lang === 'en') return `AgrarGo: Your ${e.product} harvest was sold for ${e.amount} UZS${e.partial ? ' (partial acceptance)' : ''}. Payment was arranged through agent ${e.agent}.`;
    return `AgrarGo: Sizning ${e.product} hosilingiz ${e.amount} so'mga sotildi${e.partial ? ' (qisman qabul)' : ''}. Agent ${e.agent} orqali to'lov rasmiylashtirildi.`;
  }
  if (lang === 'ru') return `AgrarGo: Покупатель принял ваш урожай «${e.product}» частично и приложил фото. Агент ${e.agent} рассматривает вопрос.`;
  if (lang === 'en') return `AgrarGo: The buyer accepted your ${e.product} harvest partially and attached photo evidence. Agent ${e.agent} is reviewing it.`;
  return `AgrarGo: Xaridor ${e.product} hosilingizni qisman qabul qildi va foto-dalil yubordi. Agent ${e.agent} ko'rib chiqmoqda.`;
}
