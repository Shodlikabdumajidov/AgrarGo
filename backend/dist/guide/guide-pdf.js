"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildGuidePdf = buildGuidePdf;
const pdf_layout_1 = require("../documents/pdf-layout");
const guide_content_1 = require("./guide-content");
const bottom = (doc) => doc.page.height - pdf_layout_1.MARGIN - 20;
function ensure(doc, h) {
    if (doc.y + h > bottom(doc)) {
        doc.addPage();
        doc.y = pdf_layout_1.MARGIN;
        doc.x = pdf_layout_1.MARGIN;
    }
}
function cover(doc, lang, roles) {
    const W = doc.page.width, H = doc.page.height;
    doc.rect(0, 0, W, 330).fill(pdf_layout_1.C.brand);
    doc.circle(W - 60, 70, 120).fillOpacity(0.12).fill('#ffffff').fillOpacity(1);
    doc.circle(80, 300, 80).fillOpacity(0.1).fill('#ffffff').fillOpacity(1);
    doc.roundedRect(pdf_layout_1.MARGIN, 60, 200, 66, 14).fill('#ffffff');
    doc.image(pdf_layout_1.LOGO, pdf_layout_1.MARGIN + 10, 71, { height: 44 });
    doc.font('r').fontSize(12).fillColor('#d1fae5').text(guide_content_1.UI_TEXT.subtitle[lang], pdf_layout_1.MARGIN, 140);
    doc.font('b').fontSize(26).fillColor('#ffffff').text(guide_content_1.UI_TEXT.title[lang], pdf_layout_1.MARGIN, 210, { width: W - pdf_layout_1.MARGIN * 2 });
    doc.font('b').fontSize(12).fillColor(pdf_layout_1.C.brand).text(guide_content_1.UI_TEXT.contents[lang].toUpperCase(), pdf_layout_1.MARGIN, 370, { characterSpacing: 1 });
    let y = 396;
    roles.forEach((r, i) => {
        const m = guide_content_1.ROLE_META[r];
        doc.roundedRect(pdf_layout_1.MARGIN, y, W - pdf_layout_1.MARGIN * 2, 40, 8).fillAndStroke(pdf_layout_1.C.soft, '#a7f3d0');
        doc.circle(pdf_layout_1.MARGIN + 24, y + 20, 13).fill(pdf_layout_1.C.brand);
        doc.font('b').fontSize(12).fillColor('#ffffff').text(String(i + 1), pdf_layout_1.MARGIN + 18, y + 13, { width: 12, align: 'center' });
        doc.font('b').fontSize(12).fillColor(pdf_layout_1.C.dark).text(m.title[lang], pdf_layout_1.MARGIN + 48, y + 8);
        doc.font('r').fontSize(8).fillColor(pdf_layout_1.C.muted).text(m.topics.map((t) => t.title[lang]).join(' · '), pdf_layout_1.MARGIN + 48, y + 24, { width: W - pdf_layout_1.MARGIN * 2 - 60, lineBreak: false, ellipsis: true });
        y += 50;
    });
    doc.font('r').fontSize(8).fillColor(pdf_layout_1.C.muted).text(guide_content_1.UI_TEXT.footer[lang], pdf_layout_1.MARGIN, H - 50, { width: W - pdf_layout_1.MARGIN * 2, align: 'center' });
}
function flow(doc, labels) {
    const w = (0, pdf_layout_1.pageWidth)(doc), gap = 22, bw = (w - gap * (labels.length - 1)) / labels.length, h = 54;
    ensure(doc, h + 16);
    const y = doc.y + 4;
    labels.forEach((l, i) => {
        const x = pdf_layout_1.MARGIN + i * (bw + gap);
        doc.roundedRect(x, y, bw, h, 8).fillAndStroke(i === labels.length - 1 ? pdf_layout_1.C.brand : pdf_layout_1.C.soft, pdf_layout_1.C.brand);
        doc.font('b').fontSize(8).fillColor(i === labels.length - 1 ? '#ffffff' : pdf_layout_1.C.dark).text(l, x + 4, y + 10, { width: bw - 8, align: 'center', height: h - 14 });
        if (i < labels.length - 1) {
            const ax = x + bw + 3, ay = y + h / 2;
            doc.moveTo(ax, ay).lineTo(ax + gap - 8, ay).lineWidth(1.5).strokeColor(pdf_layout_1.C.brand).stroke();
            doc.polygon([ax + gap - 8, ay - 4], [ax + gap - 8, ay + 4], [ax + gap - 2, ay]).fill(pdf_layout_1.C.brand);
        }
    });
    doc.y = y + h + 12;
    doc.x = pdf_layout_1.MARGIN;
}
function buildGuidePdf(lang, only) {
    const roles = guide_content_1.GUIDE_ROLES.filter((r) => !only || r === only);
    const doc = (0, pdf_layout_1.newDoc)(guide_content_1.UI_TEXT.title[lang]);
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    const done = new Promise((res) => doc.on('end', () => res(Buffer.concat(chunks))));
    cover(doc, lang, roles);
    const w = (0, pdf_layout_1.pageWidth)(doc);
    for (const r of roles) {
        const m = guide_content_1.ROLE_META[r];
        doc.addPage();
        doc.rect(0, 0, doc.page.width, 92).fill(pdf_layout_1.C.brand);
        doc.font('b').fontSize(24).fillColor('#ffffff').text(m.title[lang], pdf_layout_1.MARGIN, 28);
        doc.font('r').fontSize(10).fillColor('#d1fae5').text(m.intro[lang], pdf_layout_1.MARGIN, 60, { width: w });
        doc.y = 112;
        doc.x = pdf_layout_1.MARGIN;
        for (const t of m.topics) {
            ensure(doc, 90);
            doc.font('b').fontSize(13).fillColor(pdf_layout_1.C.dark).text(t.title[lang], pdf_layout_1.MARGIN, doc.y);
            doc.moveTo(pdf_layout_1.MARGIN, doc.y + 2).lineTo(pdf_layout_1.MARGIN + 40, doc.y + 2).lineWidth(2.5).strokeColor(pdf_layout_1.C.brand).stroke();
            doc.y += 10;
            if (t.id === 'escrow')
                flow(doc, t.steps.map((s) => s.title[lang]));
            t.steps.forEach((s, i) => {
                const textH = doc.font('r').fontSize(9).heightOfString(s.text[lang], { width: w - 52 });
                const h = Math.max(36, 20 + textH + 8);
                ensure(doc, h + 6);
                const y = doc.y;
                doc.roundedRect(pdf_layout_1.MARGIN, y, w, h, 8).fillAndStroke('#f8fafc', '#e2e8f0');
                doc.circle(pdf_layout_1.MARGIN + 20, y + 20, 11).fill(pdf_layout_1.C.brand);
                doc.font('b').fontSize(10).fillColor('#ffffff').text(String(i + 1), pdf_layout_1.MARGIN + 14, y + 14.5, { width: 12, align: 'center' });
                doc.font('b').fontSize(10).fillColor(pdf_layout_1.C.dark).text(s.title[lang], pdf_layout_1.MARGIN + 42, y + 8, { width: w - 52 });
                doc.font('r').fontSize(9).fillColor(pdf_layout_1.C.muted).text(s.text[lang], pdf_layout_1.MARGIN + 42, y + 22, { width: w - 52 });
                doc.y = y + h + 6;
                doc.x = pdf_layout_1.MARGIN;
            });
            doc.y += 10;
        }
    }
    const range = doc.bufferedPageRange();
    void range;
    doc.end();
    return done;
}
//# sourceMappingURL=guide-pdf.js.map