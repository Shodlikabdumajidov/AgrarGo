"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normLang = void 0;
exports.fmtMoney = fmtMoney;
exports.buildAgentSms = buildAgentSms;
const normLang = (l) => (l === 'ru' || l === 'en' ? l : 'uz');
exports.normLang = normLang;
function fmtMoney(v) {
    const s = v.toFixed(2);
    const [i, f] = s.split('.');
    const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return f === '00' ? g : `${g}.${f}`;
}
function buildAgentSms(lang, e) {
    if (e.kind === 'SOLD') {
        if (lang === 'ru')
            return `AgrarGo: Ваш урожай «${e.product}» продан на ${e.amount} сум${e.partial ? ' (частичная приёмка)' : ''}. Оплата оформлена через агента ${e.agent}.`;
        if (lang === 'en')
            return `AgrarGo: Your ${e.product} harvest was sold for ${e.amount} UZS${e.partial ? ' (partial acceptance)' : ''}. Payment was arranged through agent ${e.agent}.`;
        return `AgrarGo: Sizning ${e.product} hosilingiz ${e.amount} so'mga sotildi${e.partial ? ' (qisman qabul)' : ''}. Agent ${e.agent} orqali to'lov rasmiylashtirildi.`;
    }
    if (lang === 'ru')
        return `AgrarGo: Покупатель принял ваш урожай «${e.product}» частично и приложил фото. Агент ${e.agent} рассматривает вопрос.`;
    if (lang === 'en')
        return `AgrarGo: The buyer accepted your ${e.product} harvest partially and attached photo evidence. Agent ${e.agent} is reviewing it.`;
    return `AgrarGo: Xaridor ${e.product} hosilingizni qisman qabul qildi va foto-dalil yubordi. Agent ${e.agent} ko'rib chiqmoqda.`;
}
//# sourceMappingURL=agent-messages.js.map