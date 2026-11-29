"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.dt = exports.kg = exports.som = exports.pageWidth = exports.tl = exports.docLang = exports.parseLang = exports.MARGIN = exports.C = exports.LOGO = exports.ASSETS_DIR = void 0;
exports.newDoc = newDoc;
exports.header = header;
exports.sectionTitle = sectionTitle;
exports.rows = rows;
exports.partyBoxes = partyBoxes;
exports.securityBlock = securityBlock;
const pdfkit_1 = __importDefault(require("pdfkit"));
const path_1 = require("path");
exports.ASSETS_DIR = (0, path_1.join)(process.cwd(), 'assets');
const FONT = (0, path_1.join)(exports.ASSETS_DIR, 'fonts', 'DejaVuSans.ttf');
const FONT_BOLD = (0, path_1.join)(exports.ASSETS_DIR, 'fonts', 'DejaVuSans-Bold.ttf');
exports.LOGO = (0, path_1.join)(exports.ASSETS_DIR, 'newlogo.png');
exports.C = { brand: '#059669', dark: '#0f172a', muted: '#64748b', line: '#cbd5e1', soft: '#ecfdf5' };
exports.MARGIN = 40;
const parseLang = (v, fallback) => (v === 'uz' || v === 'ru' || v === 'en' ? v : fallback);
exports.parseLang = parseLang;
const LANG_KEY = Symbol('lang');
const docLang = (doc) => doc[LANG_KEY] ?? 'uz';
exports.docLang = docLang;
const tl = (doc, uz, ru, en) => { const l = (0, exports.docLang)(doc); return l === 'ru' ? ru : l === 'en' ? en : uz; };
exports.tl = tl;
function newDoc(title, lang = 'uz') {
    const doc = new pdfkit_1.default({ size: 'A4', margin: exports.MARGIN, info: { Title: title, Author: 'AgrarGo', Producer: 'AgrarGo' } });
    doc[LANG_KEY] = lang;
    doc.registerFont('r', FONT);
    doc.registerFont('b', FONT_BOLD);
    doc.font('r');
    return doc;
}
const pageWidth = (doc) => doc.page.width - exports.MARGIN * 2;
exports.pageWidth = pageWidth;
function header(doc, title, subtitle) {
    doc.image(exports.LOGO, exports.MARGIN, exports.MARGIN, { height: 34 });
    doc.font('r').fontSize(8).fillColor(exports.C.muted).text((0, exports.tl)(doc, "Fermerdan to'g'ridan-to'g'ri B2B platforma", 'B2B-платформа: напрямую от фермера', 'Direct-from-farmer B2B platform'), exports.MARGIN, exports.MARGIN + 38);
    doc.font('b').fontSize(15).fillColor(exports.C.dark).text(title, exports.MARGIN, exports.MARGIN + 6, { width: (0, exports.pageWidth)(doc), align: 'right' });
    doc.font('r').fontSize(9).fillColor(exports.C.muted).text(subtitle, exports.MARGIN, exports.MARGIN + 28, { width: (0, exports.pageWidth)(doc), align: 'right' });
    const y = exports.MARGIN + 56;
    doc.moveTo(exports.MARGIN, y).lineTo(exports.MARGIN + (0, exports.pageWidth)(doc), y).lineWidth(2).strokeColor(exports.C.brand).stroke();
    doc.y = y + 14;
    doc.x = exports.MARGIN;
}
function sectionTitle(doc, text) {
    doc.moveDown(0.4);
    doc.font('b').fontSize(10).fillColor(exports.C.brand).text(text.toUpperCase(), exports.MARGIN, doc.y, { characterSpacing: 0.6 });
    doc.moveDown(0.25);
}
function rows(doc, items, labelWidth = 130) {
    const w = (0, exports.pageWidth)(doc);
    for (const [k, v] of items) {
        const y = doc.y;
        const text = v && String(v).trim() ? String(v) : '—';
        doc.font('r').fontSize(9).fillColor(exports.C.muted).text(k, exports.MARGIN, y, { width: labelWidth });
        const h1 = doc.heightOfString(k, { width: labelWidth });
        doc.font('b').fontSize(10).fillColor(exports.C.dark).text(text, exports.MARGIN + labelWidth, y, { width: w - labelWidth });
        const h2 = doc.heightOfString(text, { width: w - labelWidth });
        doc.y = y + Math.max(h1, h2) + 4;
        doc.moveTo(exports.MARGIN, doc.y - 2).lineTo(exports.MARGIN + w, doc.y - 2).lineWidth(0.4).strokeColor('#e2e8f0').stroke();
    }
}
function partyBoxes(doc, parties) {
    const gap = 10, w = ((0, exports.pageWidth)(doc) - gap * (parties.length - 1)) / parties.length;
    const y = doc.y;
    let maxH = 0;
    parties.forEach((p, i) => {
        const x = exports.MARGIN + i * (w + gap);
        doc.font('b').fontSize(8).fillColor(exports.C.brand).text(p.title.toUpperCase(), x + 8, y + 8, { width: w - 16 });
        doc.font('r').fontSize(9).fillColor(exports.C.dark);
        let yy = y + 22;
        p.lines.forEach((l, li) => {
            doc.font(li === 0 ? 'b' : 'r').text(l || '—', x + 8, yy, { width: w - 16 });
            yy += doc.heightOfString(l || '—', { width: w - 16 }) + 2;
        });
        maxH = Math.max(maxH, yy - y + 6);
    });
    parties.forEach((_, i) => doc.roundedRect(exports.MARGIN + i * (w + gap), y, w, maxH, 6).lineWidth(0.8).strokeColor(exports.C.line).stroke());
    doc.y = y + maxH + 6;
    doc.x = exports.MARGIN;
}
const som = (n) => `${Math.round(Number(n)).toLocaleString('ru-RU').replace(/ /g, ' ')} so'm`;
exports.som = som;
const kg = (n) => `${Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 }).replace(/ /g, ' ')} kg`;
exports.kg = kg;
const dt = (d) => {
    if (!d)
        return null;
    const p = (n) => String(n).padStart(2, '0');
    return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
};
exports.dt = dt;
function securityBlock(doc, qr, code, note) {
    const y = Math.max(doc.y + 10, doc.page.height - exports.MARGIN - 120);
    doc.roundedRect(exports.MARGIN, y, (0, exports.pageWidth)(doc), 100, 8).fillAndStroke(exports.C.soft, exports.C.brand);
    doc.image(qr, exports.MARGIN + 10, y + 10, { width: 80, height: 80 });
    doc.font('b').fontSize(10).fillColor(exports.C.brand).text((0, exports.tl)(doc, 'Xavfsizlik kodi', 'Код безопасности', 'Security code'), exports.MARGIN + 104, y + 14);
    doc.font('b').fontSize(14).fillColor(exports.C.dark).text(code, exports.MARGIN + 104, y + 30, { characterSpacing: 1.2 });
    doc.font('r').fontSize(8).fillColor(exports.C.muted).text(note, exports.MARGIN + 104, y + 54, { width: (0, exports.pageWidth)(doc) - 120 });
}
//# sourceMappingURL=pdf-layout.js.map