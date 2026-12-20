/* ===== Raqamli Metrologiya va Standartlashtirish Pasporti: asosiy sayt va Telegram Mini App uchun umumiy komponent =====
 * GOST 8.417 (SI birliklar), GOST 17812-72 / 21133-87 (qadoq va tara), O'z DSt 8.003:2005 (tarozi qiyoslash), O'z DSt / GOST navlar, GS1 uslubidagi QR-yorliq.
 *  - formBlock(): e'lon joylash formasida nav tugmalari, qadoq + yashiklar soni + Brutto -> jonli Netto, tarozi sertifikati
 *  - badges(product): bozor kartochkasi va tafsilot oynasi uchun ixcham standart nishonlari + «QR-Markirovka Pasportini ko'rish»
 *  - openPassport(product): chop etishga tayyor Raqamli Yuk Yorlig'i (QR-kod) modal oynada
 * Formulalar serverdagi (backend/src/product/metrology.ts) bilan bir xil. Faqat textContent (XSS yo'q). Tashqi kutubxona yo'q (QR: js/qr-code.js).
 */
(function () {
    'use strict';
    var cfg = { apiBase: '', t: null, openModal: null };
    var PACKAGING = {
        PLASTIC_CRATE_STD: { tare: 1.4, std: 'GOST 17812-72', label: 'Plastik yashik', short: 'Standart plastik yashik' },
        WOOD_CRATE_STD: { tare: 2.8, std: 'GOST 17812-72', label: "Yog'och yashik", short: "Standart yog'och yashik" },
        PALLET_BOX_STD: { tare: 18, std: 'GOST 21133-87', label: 'Yashik-poddon', short: 'Yashik-poddon' },
        BULK_NO_TARE: { tare: 0, std: 'GOST 8.417', label: "Qop / Idishsiz", short: "Idishsiz / to'kma yuk" }
    };
    var GRADES = {
        PREMIUM: { label: 'Oliy nav', info: 'Kalibr ≥ 75 mm · nuqsonlar 0% · bir xil rang va shakl' },
        FIRST: { label: '1-nav', info: "Kalibr 60–74 mm · mayda sirtqi nuqsonlar ≤ 5%" },
        SECOND: { label: '2-nav', info: "Kalibr 45–59 mm · qayta ishlash va ulgurji savdo uchun · nuqsonlar ≤ 10%" }
    };
    // Dehqon uchun sodda til (forma); rasmiy GRADES (O'z DSt) QR-pasportda saqlanadi
    var SIMPLE = {
        PREMIUM: { icon: '🌟', label: 'Oliy nav (Eng sarasi)', info: "Mushtdek yirik (75 mm+), dog'siz, bir xil rangda — eng qimmat narxda sotiladi", chip: 'Oliy nav', short: 'Yirik, eng sarasi' },
        FIRST: { icon: '👍', label: "1-nav (O'rtacha yaxshi)", info: "Bir xil kattalikda (60–74 mm), mayda tabiiy dog'lar bo'lishi mumkin", chip: '1-nav', short: "O'rtacha, bir xil" },
        SECOND: { icon: '📦', label: '2-nav (Aralash / Qayta ishlashga)', info: "Har xil o'lchamda (45–59 mm), sharbat, murabbo va ulgurji savdo uchun", chip: '2-nav', short: 'Aralash / sharbatga' }
    };
    var TEMP = '+2°C ... +6°C', CERT_RE = /^[A-Za-z0-9][A-Za-z0-9\-\/]{5,39}$/;

    function T() { var f = cfg.t || window.T; if (f) return f.apply(null, arguments); var a = Array.prototype.slice.call(arguments, 1); return String(arguments[0]).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function configure(c) { cfg = Object.assign(cfg, c || {}); }
    function num(v) { var n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : NaN; }
    function fmt(n) { var s = (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, ''); var p = s.split('.'); return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (p[1] ? '.' + p[1] : ''); }
    function newPill(small) { var s = el('span', 'mt-new' + (small ? ' mt-new-s' : ''), 'NEW'); s.setAttribute('data-mt', 'new'); return s; }

    /** Netto = Brutto - yashiklar soni x tara (butun yuzdan bir kg hisobida: suzuvchi nuqta xatosiz). Xato bo'lsa { error } */
    function calcNet(pk, crates, gross) {
        var p = PACKAGING[pk]; if (!p) return { error: null };
        var g = Math.round(num(gross) * 100); if (!(g > 0)) return { error: 'Brutto vazn 0 dan katta bo\'lishi kerak (kg)' };
        var bulk = pk === 'BULK_NO_TARE', c = bulk ? 0 : Number(crates);
        if (!bulk && !(Number.isInteger(c) && c >= 1)) return { error: "Yashiklar soni butun son va kamida 1 bo'lishi kerak" };
        var tare = Math.round(c * p.tare * 100), net = g - tare;
        if (!(net > 0)) return { error: "Tara og'irligi Brutto vazndan oshib ketdi: Netto 0 dan katta bo'lishi kerak" };
        return { gross: g / 100, tare: tare / 100, net: net / 100, crates: c, unitTare: p.tare };
    }

    // ---------- E'lon joylash formasi bloki ----------
    /** opts: { onNet: (netKg|null) => void }. Qaytaradi: node + value()/validate()/netKg()/setValue(product)/reset() */
    function formBlock(opts) {
        opts = opts || {};
        var root = el('section', 'mt-block'); root.setAttribute('data-mt', 'block'); root.setAttribute('aria-labelledby', 'mt-title');
        var head = el('div', 'mt-head'); var h = el('h3', 'mt-title', T('Vazn va Sifat')); h.id = 'mt-title'; head.appendChild(h); head.appendChild(newPill(false)); root.appendChild(head);
        var st = { grade: '', pk: '' };

        // 1) Navdorlik
        var gSec = el('div', 'mt-sec'); gSec.appendChild(el('span', 'mt-label', T('Mevangiz qaysi navda?')));
        var gRow = el('div', 'mt-grades'); gRow.setAttribute('role', 'group'); var gBtns = {};
        Object.keys(GRADES).forEach(function (k) { var b = el('button', 'mt-grade'); b.appendChild(el('span', 'mt-grade-t', SIMPLE[k].icon + ' ' + T(SIMPLE[k].chip))); b.appendChild(el('span', 'mt-grade-i', T(SIMPLE[k].short))); b.type = 'button'; b.dataset.grade = k; b.setAttribute('aria-pressed', 'false'); b.onclick = function () { st.grade = st.grade === k ? '' : k; paintGrade(); }; gBtns[k] = b; gRow.appendChild(b); });
        var gInfo = el('p', 'mt-ginfo'); gInfo.id = 'mt-grade-info'; gInfo.hidden = true; gSec.appendChild(gRow); gSec.appendChild(gInfo); root.appendChild(gSec);
        function paintGrade() { Object.keys(gBtns).forEach(function (k) { gBtns[k].setAttribute('aria-pressed', String(st.grade === k)); }); gInfo.hidden = !st.grade; gInfo.hidden = true; }

        // 2) Qadoq + Brutto/Tara/Netto
        var pSec = el('div', 'mt-sec'); pSec.appendChild(el('span', 'mt-label', T('Qanday idishda?')));
        var sel = el('select', 'auth-input mt-input'); sel.id = 'mt-pack'; var o0 = el('option', '', T('Qadoqni tanlang')); o0.value = ''; sel.appendChild(o0);
        Object.keys(PACKAGING).forEach(function (k) { var o = el('option', '', T(PACKAGING[k].label)); o.value = k; sel.appendChild(o); }); pSec.appendChild(sel);
        var row = el('div', 'mt-row2');
        function inp(id, label, ph, step) { var w = el('label', 'mt-field'); w.appendChild(el('span', 'mt-label', label)); var i = el('input', 'auth-input mt-input'); i.type = 'number'; i.id = id; i.min = '0'; i.step = step; i.inputMode = 'decimal'; i.placeholder = ph; w.appendChild(i); row.appendChild(w); return i; }
        var crates = inp('mt-crates', T('Nechta yashik?'), '20', '1'), gross = inp('mt-gross', T("Yashigi bilan umumiy og'irligi (kg)"), '1000', '0.01'); pSec.appendChild(row);
        var net = el('div', 'mt-net'); net.id = 'mt-net'; net.setAttribute('role', 'status'); net.setAttribute('aria-live', 'polite'); net.hidden = true;
        var nl = el('div', 'mt-net-l'); var nv = el('div', 'mt-net-v'); net.appendChild(nl); net.appendChild(newPill(true)); pSec.appendChild(net);
        var neterr = el('p', 'mt-err'); neterr.hidden = true; pSec.appendChild(neterr);
        var price = el('p', 'mt-note', T("Narx faqat Netto bo'yicha hisoblanadi: xaridor yashik og'irligi uchun to'lamaydi.")); price.hidden = true; pSec.appendChild(price); root.appendChild(pSec);

        // 3) Tarozi qiyoslash sertifikati
        var cSec = el('div', 'mt-sec'); var cw = el('label', 'mt-field'); var cl = el('span', 'mt-label', T('Tarozi sertifikati (ixtiyoriy)')); cl.appendChild(newPill(true)); cw.appendChild(cl);
        var cert = el('input', 'auth-input mt-input'); cert.type = 'text'; cert.id = 'mt-cert'; cert.maxLength = 40; cert.placeholder = T('Masalan: UZ-NIM-2026-4812'); cert.autocomplete = 'off'; cw.appendChild(cert); cSec.appendChild(cw);
        var cb = el('p', 'mt-cert-badge'); cb.id = 'mt-cert-badge'; cSec.appendChild(cb); root.appendChild(cSec);

        var cur = { net: null, err: null };
        function paintNet() {
            var pk = sel.value; st.pk = pk; var bulk = pk === 'BULK_NO_TARE'; crates.closest('.mt-field').hidden = bulk || !pk; gross.closest('.mt-field').hidden = !pk;
            if (!pk || (!gross.value && !crates.value)) { net.hidden = true; neterr.hidden = true; price.hidden = true; setNet(null, null); return; }
            var r = calcNet(pk, crates.value, gross.value);
            if (r.error) { net.hidden = true; price.hidden = true; var show = gross.value !== '' && (bulk || crates.value !== ''); neterr.hidden = !show; neterr.textContent = show ? T(r.error) : ''; setNet(null, r.error); return; }
            neterr.hidden = true; net.hidden = false;
            nl.textContent = T('Sof vazn (Netto): {0} kg', fmt(r.net)) + (r.tare > 0 ? ' ' + T("(yashik og'irligi ayrildi)") : ''); price.hidden = true;
            setNet(r.net, null);
        }
        function setNet(n, e) { cur.net = n; cur.err = e; if (opts.onNet) opts.onNet(n); }
        function paintCert() {
            var v = cert.value.trim();
            cb.hidden = !v;
            if (!v) { cb.textContent = ''; }
            else if (CERT_RE.test(v)) { cb.className = 'mt-cert-badge mt-cert-ok'; cb.textContent = '📝 ' + T('Sertifikat raqami kiritilgan (tasdiqlash kutilmoqda)'); }
            else { cb.className = 'mt-cert-badge mt-cert-bad'; cb.textContent = T("Qiyoslash sertifikati raqami noto'g'ri (masalan: UZ-NIM-2026-4812)"); }
        }
        sel.addEventListener('change', paintNet); crates.addEventListener('input', paintNet); gross.addEventListener('input', paintNet); cert.addEventListener('input', paintCert);
        paintGrade(); paintNet(); paintCert();
        root.netKg = function () { return cur.net; };
        root.validate = function () {
            if (st.pk && cur.err) return T(cur.err);
            if (st.pk && cur.net === null) return T('Brutto vazn 0 dan katta bo\'lishi kerak (kg)');
            var c = cert.value.trim(); if (c && !CERT_RE.test(c)) return T("Qiyoslash sertifikati raqami noto'g'ri (masalan: UZ-NIM-2026-4812)");
            return null;
        };
        /** Serverga yuboriladigan maydonlar (faqat to'ldirilganlari) */
        root.value = function () {
            var v = { weightUnit: 'kg', caliberUnit: 'mm' };
            if (st.grade) { v.qualityGrade = st.grade; v.recommendedTempC = TEMP; }
            if (st.pk && cur.net !== null) { v.packagingType = st.pk; v.crateCount = st.pk === 'BULK_NO_TARE' ? 0 : Number(crates.value); v.grossWeightKg = num(gross.value); }
            var c = cert.value.trim(); if (c) v.scaleCertNumber = c;
            return v;
        };
        root.setValue = function (p) {
            p = p || {}; st.grade = p.qualityGrade || ''; sel.value = p.packagingType || ''; crates.value = p.crateCount ? String(p.crateCount) : ''; gross.value = p.grossWeightKg ? String(Number(p.grossWeightKg)) : ''; cert.value = p.scaleCertNumber || '';
            paintGrade(); paintNet(); paintCert();
        };
        root.reset = function () { root.setValue({}); };
        return root;
    }

    // ---------- Bozor kartochkasi: ixcham standart nishonlari ----------
    function chip(text, cls) { return el('span', 'mt-chip' + (cls ? ' ' + cls : ''), text); }
    function hasData(p) { return !!(p && (p.qualityGrade || p.packagingType || p.netWeightKg || p.isMetrologicallyVerified)); }
    /** Ixcham ishonch muhri (karta tepasida, 1 qator): standart + sof vazn + QR-pasport. Ma'lumot bo'lmasa — xira «tekshirilmagan» belgisi */
    function stamp(p, opts) {
        opts = opts || {};
        var has = hasData(p), ok = !!(p && p.isMetrologicallyVerified);
        var std = p && p.packagingType && PACKAGING[p.packagingType] && PACKAGING[p.packagingType].std;
        var b = el(p && p.passportCode ? 'button' : 'div', 'mt-stamp ' + (ok ? 'mt-stamp-ok' : has ? 'mt-stamp-pend' : 'mt-stamp-none'));
        b.setAttribute('data-mt', 'stamp');
        var seal = el('span', 'mt-stamp-seal', ok ? '✓' : has ? '≈' : '!'); seal.setAttribute('aria-hidden', 'true'); b.appendChild(seal);
        var txt = el('span', 'mt-stamp-tx');
        if (!has) txt.textContent = T('Tarozi tekshirilmagan');
        else {
            var parts = [std || T('Standart tara')];
            if (p.netWeightKg) parts.push(T('Netto {0} kg', fmt(Number(p.netWeightKg))));
            txt.textContent = parts.join(' · ');
        }
        b.appendChild(txt);
        b.title = txt.textContent; // overlay (ixcham) rejimda matn yashirinadi: sichqoncha/ekran o'qigich uchun
        if (opts.overlay) b.classList.add('mt-stamp-ov');
        if (p && p.passportCode) {
            b.type = 'button'; b.appendChild(el('span', 'mt-stamp-qr', '▦ QR')); b.setAttribute('aria-label', T("QR-Markirovka Pasportini ko'rish"));
            b.addEventListener('click', function (e) { e.stopPropagation(); (opts.onPassport || openPassport)(p); });
        }
        return b;
    }
    /** LOCAL (Hub) kartasi uchun: tovar Hub qabulidan o'tgan (tortilgan, QR bilan qayd etilgan) */
    function hubStamp() {
        var b = el('div', 'mt-stamp mt-stamp-ok'); b.setAttribute('data-mt', 'hub-stamp');
        var seal = el('span', 'mt-stamp-seal', '✓'); seal.setAttribute('aria-hidden', 'true'); b.appendChild(seal);
        b.appendChild(el('span', 'mt-stamp-tx', T("Hub'da tortilgan · QR nazorat")));
        return b;
    }

    /** Standart pasporti nishonlari. Ma'lumot bo'lmasa null. opts.onPassport(p) — tugma bosilganda (standart: openPassport) */
    function badges(p, opts) {
        if (!hasData(p)) return null; opts = opts || {};
        var box = el('div', 'mt-badges'); box.setAttribute('data-mt', 'badges');
        var top = el('div', 'mt-badges-top'); top.appendChild(newPill(true)); box.appendChild(top);
        var chips = el('div', 'mt-chips');
        if (p.qualityGrade && GRADES[p.qualityGrade]) chips.appendChild(chip(SIMPLE[p.qualityGrade].icon + ' ' + T(SIMPLE[p.qualityGrade].chip), 'mt-chip-grade'));
        if (p.netWeightKg) chips.appendChild(chip('⚖️ ' + T('Sof vazn: {0} kg', fmt(Number(p.netWeightKg))), 'mt-chip-net'));
        if (p.packagingType && PACKAGING[p.packagingType] && p.packagingType !== 'BULK_NO_TARE' && p.crateCount) chips.appendChild(chip('📦 ' + T('{0} ta yashik', p.crateCount), 'mt-chip-crate'));
        else if (p.packagingType === 'BULK_NO_TARE') chips.appendChild(chip('📦 ' + T("Idishsiz / to'kma yuk"), 'mt-chip-crate'));
        chips.appendChild(p.isMetrologicallyVerified ? chip('📝 ' + T('Sertifikat raqami kiritilgan (tasdiqlash kutilmoqda)'), 'mt-chip-ok') : chip('⚠️ ' + T('Tarozi tekshirilmagan'), 'mt-chip-warn'));
        box.appendChild(chips);
        var btn = el('button', 'mt-qr-btn'); btn.type = 'button'; btn.setAttribute('data-mt', 'qr'); btn.appendChild(el('span', '', '▦ ' + T("QR-Markirovka Pasportini ko'rish"))); btn.appendChild(newPill(true));
        btn.addEventListener('click', function (e) { e.stopPropagation(); (opts.onPassport || openPassport)(p); }); box.appendChild(btn);
        return box;
    }

    // ---------- Raqamli Yuk Yorlig'i (QR-pasport) ----------
    function fetchPassport(p) {
        var code = p && p.passportCode; if (!code) return Promise.resolve(null);
        return fetch(String(cfg.apiBase || (typeof API_URL !== 'undefined' ? API_URL : '')).replace(/\/$/, '') + '/marketplace/passport/' + encodeURIComponent(code), { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error('x'); return r.json(); });
    }
    function labelNode(d) {
        var url = (location.origin && location.origin !== 'null' ? location.origin : 'https://agrargo.uz') + '/#passport/' + (d.passportCode || '');
        var wrap = el('div', 'mt-label-card'); wrap.setAttribute('data-mt', 'label');
        var hd = el('div', 'mt-lab-head'); hd.appendChild(el('strong', 'mt-lab-brand', 'AgrarGo')); hd.appendChild(el('span', 'mt-lab-sub', T("Raqamli Yuk Yorlig'i (QR-pasport)") + ' · GS1')); wrap.appendChild(hd);
        var body = el('div', 'mt-lab-body'); var tbl = el('dl', 'mt-lab-list');
        function row(k, v) { if (v === null || v === undefined || v === '') return; tbl.appendChild(el('dt', '', T(k))); tbl.appendChild(el('dd', '', v)); }
        row('Fermer / Agent ID', d.owner && d.owner.ref); row('Mahsulot', d.product); row('Navi', d.qualityGrade ? T(GRADES[d.qualityGrade].label) + ' (O\'z DSt)' : null);
        row('O\'lchov birliklari', 'SI · GOST 8.417');
        row('Brutto / Tara / Netto', d.netWeightKg && d.grossWeightKg ? T('Brutto {0} kg − Tara {1} kg = Netto {2} kg', fmt(Number(d.grossWeightKg)), fmt(Number(d.grossWeightKg) - Number(d.netWeightKg)), fmt(Number(d.netWeightKg))) : d.netWeightKg ? T('Netto {0} kg', fmt(Number(d.netWeightKg))) : T('Miqdor: {0} kg', fmt(Number(d.quantityKg))));
        if (false) row('Netto / Brutto', d.netWeightKg ? T('Netto {0} kg / Brutto {1} kg', fmt(Number(d.netWeightKg)), d.grossWeightKg ? fmt(Number(d.grossWeightKg)) : '—') : T('Miqdor: {0} kg', fmt(Number(d.quantityKg))));
        row('Qadoq standarti', d.packaging ? T(PACKAGING[d.packagingType] ? PACKAGING[d.packagingType].short : d.packaging.label) + ' · ' + d.packaging.standard + (d.crateCount ? ' · ' + T('{0} ta', d.crateCount) : '') : null);
        row('Saqlash harorati', d.recommendedTempC);
        row('Tarozi', d.isMetrologicallyVerified ? T("Sertifikat raqami kiritilgan, reestrda tekshirilmagan (±0.5% hisoblanadi) · O'z DSt 8.003:2005") + (d.scaleCertNumber ? ' · ' + d.scaleCertNumber : '') : T("Qiyoslanmagan (±2.0% zaxira) · O'z DSt 8.003:2005"));
        row('Pasport kodi', d.passportCode); body.appendChild(tbl);
        var qr = el('div', 'mt-qr'); qr.setAttribute('data-mt', 'qr-img'); try { qr.innerHTML = window.QRCode ? window.QRCode.svg(url, { label: 'QR ' + d.passportCode, fg: '#111827', bg: '#ffffff', quiet: 3 }) : ''; } catch (e) { qr.textContent = d.passportCode || ''; }
        var cap = el('div', 'mt-qr-cap', d.passportCode || ''); qr.appendChild(cap); body.appendChild(qr); wrap.appendChild(body);
        wrap.dataset.url = url; return wrap;
    }
    function printLabel(node) {
        var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
        var d = f.contentWindow.document; d.open();
        d.write('<!doctype html><meta charset="utf-8"><title>AgrarGo QR-pasport 100x150 mm</title><style>@page{size:100mm 150mm;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}body{width:100mm;min-height:150mm;padding:4mm;font-family:Inter,Arial,sans-serif;color:#111827;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mt-label-card{width:92mm;border:.5mm solid #111827;border-radius:3mm;padding:3mm;display:flex;flex-direction:column;gap:2.5mm}.mt-lab-head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:.8mm solid #16DD11;padding-bottom:1.5mm}.mt-lab-brand{font-size:16pt}.mt-lab-sub{font-size:7pt;text-align:right}.mt-lab-body{display:flex;flex-direction:column;gap:2.5mm}.mt-qr{order:-1;align-self:center;text-align:center}.mt-qr svg{width:48mm;height:48mm}.mt-qr-cap{font:700 8pt monospace;margin-top:1mm}.mt-lab-list{margin:0;font-size:8pt;line-height:1.25}.mt-lab-list dt{font-weight:700;font-size:6.5pt;text-transform:uppercase;color:#4a5568;margin-top:1.5mm}.mt-lab-list dd{margin:0}@media print{html,body{width:100mm;height:150mm}}</style>' + node.outerHTML);
        d.close(); setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* */ } setTimeout(function () { f.remove(); }, 1500); }, 200);
    }
    function modalBody(p) {
        var box = el('div', 'mt-passport'); var load = el('p', 'mt-note', T('Yuklanmoqda…')); box.appendChild(load);
        function show(d) {
            box.replaceChildren(); var lab = labelNode(d); box.appendChild(lab);
            var act = el('div', 'mt-pass-act'); var pr = el('button', 'mt-print'); pr.type = 'button'; pr.setAttribute('data-mt', 'print'); pr.appendChild(el('span', '', '🖨 ' + T('Yorliqni chop etish (100×150 mm)'))); pr.appendChild(newPill(true)); pr.onclick = function () { printLabel(lab); }; act.appendChild(pr);
            box.appendChild(act); box.appendChild(el('p', 'mt-note', T("Yorliqni chop etib, yashik ustiga yopishtiring: QR-kod skanerlanganda ochiq pasport ochiladi.")));
        }
        fetchPassport(p).then(function (d) { show(d || localView(p)); }).catch(function () { show(localView(p)); });
        return box;
    }
    function localView(p) { // server javobi kelmasa, kartochkadagi ma'lumotdan
        return { passportCode: p.passportCode || null, product: p.name, owner: { ref: p.farmer && p.farmer.farmName ? p.farmer.farmName : '—' }, qualityGrade: p.qualityGrade || null, netWeightKg: p.netWeightKg || null, grossWeightKg: p.grossWeightKg || null, quantityKg: p.quantityKg, packagingType: p.packagingType || null, packaging: p.packagingType ? { standard: PACKAGING[p.packagingType].std, label: PACKAGING[p.packagingType].label } : null, crateCount: p.crateCount || null, recommendedTempC: p.recommendedTempC || TEMP, isMetrologicallyVerified: !!p.isMetrologicallyVerified, scaleCertNumber: p.scaleCertNumber || null };
    }
    function openPassport(p) {
        var node = modalBody(p), title = T("Raqamli Yuk Yorlig'i (QR-pasport)"), sub = T("GS1 uslubidagi markirovka — yashik ustiga yopishtirish uchun");
        if (cfg.openModal) return cfg.openModal(title, sub, node);
        if (typeof closeBookingModal === 'function' && document.getElementById('booking-modal') && document.getElementById('booking-modal').classList.contains('open')) closeBookingModal();
        if (typeof openWhModal === 'function') openWhModal(title, sub, node);
    }

    window.Metrology = { configure: configure, formBlock: formBlock, badges: badges, stamp: stamp, hubStamp: hubStamp, openPassport: openPassport, calcNet: calcNet, newPill: newPill, PACKAGING: PACKAGING, GRADES: GRADES, hasData: hasData };

    // QR orqali kirish: #passport/AGR-STD-2026-XXXX havolasi pasportni ochadi
    function routeHash() {
        var m = /^#passport\/([A-Za-z0-9-]{8,24})$/.exec(location.hash || ''); if (!m) return;
        var code = m[1].toUpperCase(); fetchPassport({ passportCode: code }).then(function (d) { if (d && typeof openWhModal === 'function') { var n = el('div', 'mt-passport'); n.appendChild(labelNode(d)); openWhModal(T("Raqamli Yuk Yorlig'i (QR-pasport)"), T('GS1 uslubidagi markirovka — yashik ustiga yopishtirish uchun'), n); } }).catch(function () { /* */ });
    }
    window.addEventListener('hashchange', routeHash); setTimeout(routeHash, 1800);
    try { if (typeof API_URL !== 'undefined') cfg.apiBase = API_URL; } catch (e) { /* tg-app */ }
})();
