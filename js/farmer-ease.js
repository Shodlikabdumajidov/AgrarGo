/* ===== Dehqonlar uchun qulayliklar (sayt + Telegram Mini App uchun umumiy) =====
 * 1) SaleUnit  — yashik / qop birliklari (server kg + narx/kg saqlaydi, birlik ma'lumoti ko'rsatish uchun)
 * 2) ProductArt — rasm yuklanmagan e'lonlar uchun toifaga mos SVG surat (data-URI, tashqi so'rovsiz)
 * 3) Operator — «Telefon orqali e'lon berish»: qo'ng'iroq tugmasi + qisqa so'rov formasi (POST /public/call-requests)
 * Faqat textContent / createElement (XSS yo'q). Matnlar T() orqali (uz/ru/en). */
(function () {
    'use strict';
    var cfg = { apiBase: '', t: null, source: 'site', getToken: null };
    function T() { var f = cfg.t || window.T; return f ? f.apply(null, arguments) : String(arguments[0]); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function fmt(n) { return Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 }); }
    function round2(x) { return Math.round(x * 100) / 100; }

    /* ---------- 1. Birliklar ---------- */
    var UNITS = {
        yashik: { code: 'YASHIK', kg: 20, hint: '≈15–20 kg' },
        qop: { code: 'QOP', kg: 50, hint: '≈40–50 kg' }
    };
    function unitKeyByCode(code) { return code === 'YASHIK' ? 'yashik' : code === 'QOP' ? 'qop' : null; }
    function unitName(key) { return key === 'yashik' ? T('yashik') : key === 'qop' ? T('qop') : key; }
    var SaleUnit = {
        UNITS: UNITS, unitName: unitName,
        isBox: function (key) { return !!UNITS[key]; },
        defaultKg: function (key) { return UNITS[key] ? UNITS[key].kg : 0; },
        /** count (soni), unitKg (1 birlik necha kg), unitPrice (1 birlik narxi) -> serverga ketadigan maydonlar */
        payload: function (key, count, unitKg, unitPrice) {
            var u = UNITS[key]; if (!u) return null;
            return { quantityKg: round2(count * unitKg), pricePerKg: round2(unitPrice / unitKg), saleUnit: u.code, unitWeightKg: unitKg, unitPrice: unitPrice };
        },
        /** E'lon kartasi/detali uchun matnlar yoki null (kg/tonna e'lon) */
        describe: function (p) {
            var key = p && unitKeyByCode(p.saleUnit); if (!key) return null;
            var w = Number(p.unitWeightKg), up = Number(p.unitPrice), kg = Number(p.quantityKg);
            if (!(w > 0) || !(up > 0)) return null;
            var count = kg / w; if (Math.abs(count - Math.round(count)) < 0.01) count = Math.round(count); else count = round2(count);
            return {
                key: key,
                price: fmt(up) + ' ' + T("so'm") + ' / ' + unitName(key),
                qty: fmt(count) + ' ' + unitName(key),
                kg: '≈ ' + fmt(kg) + ' kg',
                unitKg: '1 ' + unitName(key) + ' ≈ ' + fmt(w) + ' kg'
            };
        }
    };

    /* ---------- 2. Rasm o'rniga toifaviy SVG ---------- */
    var cache = {};
    function svgUri(bg1, bg2, body) {
        var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + bg1 + '"/><stop offset="1" stop-color="' + bg2 + '"/></linearGradient></defs><rect width="400" height="320" fill="url(#g)"/>' + body + '</svg>';
        return 'data:image/svg+xml;utf8,' + encodeURIComponent(s);
    }
    var leaf = '<path d="M200 70c18-24 46-26 58-20-6 22-30 36-58 20z" fill="#2f9e44"/>';
    var ART = {
        olma: function () { return svgUri('#fde8e8', '#fbd0d0', '<circle cx="165" cy="190" r="62" fill="#e03131"/><circle cx="235" cy="190" r="62" fill="#e8403f"/><path d="M200 120v-34" stroke="#6b4423" stroke-width="9" stroke-linecap="round"/>' + leaf + '<ellipse cx="170" cy="168" rx="14" ry="22" fill="#fff" opacity=".25"/>'); },
        pomidor: function () { return svgUri('#fff0e6', '#ffd9c2', '<circle cx="200" cy="190" r="86" fill="#e8483a"/><ellipse cx="170" cy="160" rx="16" ry="26" fill="#fff" opacity=".22"/><path d="M200 110l-26 14 14 2-18 14 24-4 6 14 6-14 24 4-18-14 14-2z" fill="#2f9e44"/>'); },
        kartoshka: function () { return svgUri('#f6efe2', '#ead9b8', '<ellipse cx="200" cy="190" rx="105" ry="68" fill="#c9a064" transform="rotate(-12 200 190)"/><circle cx="160" cy="178" r="6" fill="#8c6a35"/><circle cx="215" cy="205" r="6" fill="#8c6a35"/><circle cx="245" cy="170" r="5" fill="#8c6a35"/><circle cx="185" cy="215" r="5" fill="#8c6a35"/>'); },
        piyoz: function () { return svgUri('#fbeee6', '#f4d4bd', '<path d="M200 90c14 30 78 40 78 100a78 78 0 0 1-156 0c0-60 64-70 78-100z" fill="#d9822b"/><path d="M200 100c-10 40-34 60-34 92M200 100c10 40 34 60 34 92" stroke="#fff" stroke-opacity=".35" stroke-width="5" fill="none"/><path d="M200 92l-8-26M200 92l8-26" stroke="#2f9e44" stroke-width="7" stroke-linecap="round"/>'); },
        sabzi: function () { return svgUri('#fff1e0', '#ffdcb0', '<path d="M140 120l130 66c10 6 12 18 2 26l-6 4c-8 6-18 6-26 0L110 140c-10-10-2-26 12-26z" fill="#f08c00" transform="rotate(-8 200 170)"/><path d="M120 120l-28-30M120 120l-10-40M120 120l-38-10" stroke="#2f9e44" stroke-width="8" stroke-linecap="round"/>'); },
        uzum: function () { return svgUri('#efe6fb', '#d9c8f3', '<g fill="#7048b6"><circle cx="165" cy="150" r="26"/><circle cx="215" cy="150" r="26"/><circle cx="265" cy="150" r="22"/><circle cx="190" cy="198" r="26"/><circle cx="240" cy="198" r="26"/><circle cx="215" cy="246" r="24"/></g><g fill="#fff" opacity=".25"><circle cx="157" cy="142" r="7"/><circle cx="207" cy="142" r="7"/><circle cx="182" cy="190" r="7"/></g><path d="M215 110v-34" stroke="#6b4423" stroke-width="8" stroke-linecap="round"/><path d="M215 84c20-20 50-18 58-8-12 18-38 22-58 8z" fill="#2f9e44"/>'); },
        sabzavot: function () { return svgUri('#e6f6e4', '#c7eac4', '<circle cx="165" cy="200" r="56" fill="#40c057"/><path d="M165 144c-6-26 10-44 30-50" stroke="#2f9e44" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="245" cy="205" r="46" fill="#94d82d"/><path d="M130 190c20-10 30-30 35-46M245 160c-4 14-12 24-26 30" stroke="#fff" stroke-opacity=".35" stroke-width="6" fill="none"/>'); },
        meva: function () { return svgUri('#fff3df', '#ffe0b0', '<circle cx="200" cy="190" r="82" fill="#ff922b"/><ellipse cx="172" cy="162" rx="14" ry="24" fill="#fff" opacity=".25"/><path d="M200 110v-26" stroke="#6b4423" stroke-width="9" stroke-linecap="round"/>' + leaf); },
        poliz: function () { return svgUri('#e8f7e4', '#cdeec6', '<ellipse cx="200" cy="195" rx="112" ry="82" fill="#2f9e44"/><g stroke="#1b6b2c" stroke-width="9" fill="none" stroke-linecap="round"><path d="M110 195c20-50 20-100 0 0M165 120c-14 60-14 120 0 150M235 120c14 60 14 120 0 150M290 195c-20-50-20-100 0 0"/></g>'); },
        don: function () { return svgUri('#fbf3d6', '#f2e2a3', '<g stroke="#b8860b" stroke-width="7" stroke-linecap="round"><path d="M200 260V120"/><path d="M200 150c-26-4-40-20-42-38 24 2 40 14 42 38zM200 150c26-4 40-20 42-38-24 2-40 14-42 38zM200 190c-26-4-40-20-42-38 24 2 40 14 42 38zM200 190c26-4 40-20 42-38-24 2-40 14-42 38zM200 230c-26-4-40-20-42-38 24 2 40 14 42 38zM200 230c26-4 40-20 42-38-24 2-40 14-42 38z" fill="#e0b84a"/></g>'); },
        boshqa: function () { return svgUri('#ece9e0', '#dcd7c8', '<rect x="120" y="130" width="160" height="110" rx="14" fill="#c8a165"/><path d="M120 160h160" stroke="#a07a3f" stroke-width="8"/><rect x="180" y="130" width="40" height="30" fill="#a07a3f"/>'); }
    };
    var KEYS = [['olma', /olma|apple|яблок/i], ['pomidor', /pomidor|tomat|помидор/i], ['kartoshka', /kartoshka|картоф|potato/i], ['piyoz', /piyoz|лук|onion/i], ['sabzi', /sabzi|морков|carrot/i], ['uzum', /uzum|виноград|grape/i]];
    var CAT = { sabzavot: 'sabzavot', meva: 'meva', poliz: 'poliz', don: 'don' };
    var ProductArt = {
        kind: function (p) {
            var n = String((p && p.name) || ''), i;
            for (i = 0; i < KEYS.length; i++) if (KEYS[i][1].test(n)) return KEYS[i][0];
            return CAT[String((p && p.category) || '').toLowerCase()] || 'boshqa';
        },
        src: function (p) { var k = ProductArt.kind(p); return cache[k] || (cache[k] = ART[k]()); },
        img: function (p, cls) { var i = el('img', cls || 'fe-art'); i.src = ProductArt.src(p); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.setAttribute('aria-hidden', 'true'); return i; }
    };

    /* ---------- 4. Ko'rishlar soni (ko'z + raqam) va Beta izohi ---------- */
    var NS = 'http://www.w3.org/2000/svg';
    function eyeSvg() {
        var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
        var a = document.createElementNS(NS, 'path'); a.setAttribute('d', 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z');
        var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '3');
        s.appendChild(a); s.appendChild(c); return s;
    }
    function viewsLabel(n) { return T("{0} marta ko'rilgan", fmt(n)); }
    var Views = {
        eye: function (count, cls) {
            var n = Number(count) || 0, w = el('span', 'fe-eye' + (cls ? ' ' + cls : '')); w.title = viewsLabel(n); w.setAttribute('aria-label', viewsLabel(n)); w.setAttribute('role', 'img');
            w.appendChild(eyeSvg()); var t = el('span', 'fe-eye-n', fmt(n)); t.setAttribute('aria-hidden', 'true'); w.appendChild(t); return w;
        },
        set: function (node, count) { if (!node) return; var n = Number(count) || 0; var t = node.querySelector('.fe-eye-n'); if (t) t.textContent = fmt(n); node.title = viewsLabel(n); node.setAttribute('aria-label', viewsLabel(n)); },
        /** E'lon batafsil ochildi: +1 so'raladi (server egasini sanamaydi va 24 soatda 1 marta hisoblaydi). Xatoda null. */
        record: function (id) {
            if (!id) return Promise.resolve(null);
            var h = { Accept: 'application/json' }; var tok = cfg.getToken && cfg.getToken(); if (tok) h.Authorization = 'Bearer ' + tok;
            return fetch(String(cfg.apiBase).replace(/\/$/, '') + '/marketplace/lot/' + encodeURIComponent(id) + '/view', { method: 'POST', headers: h })
                .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
        }
    };
    var BETA = "Platforma sinov (beta) rejimida ishlamoqda. Hozirda buyurtma to'lovlari adminlar tomonidan chek orqali tasdiqlanadi. Savolingiz bo'lsa, operatorga qo'ng'iroq qiling.";
    var Beta = { text: function () { return T(BETA); }, note: function (cls) { var p = el('p', 'fe-beta' + (cls ? ' ' + cls : ''), T(BETA)); p.setAttribute('role', 'note'); return p; } };

    /* ---------- 3. Operator orqali e'lon ---------- */
    var settingsP = null;
    function settings() {
        if (!settingsP) settingsP = fetch(String(cfg.apiBase).replace(/\/$/, '') + '/settings/public', { headers: { Accept: 'application/json' } })
            .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
        return settingsP;
    }
    function digits(s) { return String(s || '').replace(/[^\d+]/g, ''); }
    function normPhone(v) {
        var d = String(v || '').replace(/\D/g, '');
        if (d.length === 9) d = '998' + d;
        return /^998\d{9}$/.test(d) ? '+' + d : null;
    }
    function post(body) {
        return fetch(String(cfg.apiBase).replace(/\/$/, '') + '/public/call-requests', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
            .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok) { var m = j && j.message; throw new Error(Array.isArray(m) ? m[0] : m || T('Xatolik yuz berdi')); }
                return j;
            }); });
    }
    /** {prefillPhone} -> DOM tugun (modal/sheet ichiga qo'yiladi) */
    function operatorForm(opts) {
        opts = opts || {};
        var root = el('div', 'mp'); root.dataset.fe = 'operator';
        root.appendChild(el('p', 'mp-hint', T("Rasm, narx yoki yozish qiyin bo'lsa — operatorimiz sizning o'rningizga e'lonni joylab beradi. Qo'ng'iroq qiling yoki raqamingizni qoldiring.")));
        var call = el('a', 'mp-btn fe-call', ''); call.setAttribute('role', 'button');
        call.appendChild(el('span', '', T("Operatorga qo'ng'iroq qilish"))); call.href = 'tel:+998781400909'; call.dataset.feCall = '1';
        root.appendChild(call);
        var card = el('div', 'mp-card');
        card.appendChild(el('div', 'mp-step', T("Yoki so'rov qoldiring — operator o'zi qo'ng'iroq qiladi")));
        var ph = el('input', 'auth-input fe-in'); ph.type = 'tel'; ph.inputMode = 'tel'; ph.autocomplete = 'tel'; ph.maxLength = 20; ph.placeholder = '+998 90 123 45 67'; ph.setAttribute('aria-label', T('Telefon raqamingiz'));
        if (opts.prefillPhone) ph.value = opts.prefillPhone;
        var tx = el('textarea', 'auth-input fe-in'); tx.rows = 3; tx.maxLength = 500; tx.placeholder = T("Qaysi mahsulot va qancha? Masalan: Olma, 2 tonna, Samarqand"); tx.setAttribute('aria-label', T('Qaysi mahsulot va qancha?'));
        var hp = el('input'); hp.type = 'text'; hp.name = 'website'; hp.tabIndex = -1; hp.autocomplete = 'off'; hp.setAttribute('aria-hidden', 'true'); hp.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0';
        var lb1 = el('label', 'mp-muted fe-lb', T('Telefon raqamingiz')); var lb2 = el('label', 'mp-muted fe-lb', T('Qaysi mahsulot va qancha?'));
        var err = el('p', 'mp-err', ''); err.hidden = true; err.setAttribute('role', 'alert');
        var ok = el('p', 'mp-ok', ''); ok.hidden = true; ok.setAttribute('role', 'status');
        var send = el('button', 'mp-btn', T("So'rov yuborish")); send.type = 'button';
        [lb1, ph, lb2, tx, hp, err, send].forEach(function (x) { card.appendChild(x); });
        root.appendChild(card); root.appendChild(ok);
        var voice = el('a', 'mp-muted fe-voice', T("Ovozli xabar yuborish: Telegram botimizga yozing")); voice.target = '_blank'; voice.rel = 'noopener'; voice.hidden = true; root.appendChild(voice);
        settings().then(function (s) {
            var p = s && s.callCenterPhones && s.callCenterPhones[0];
            if (p && /^[+\d][\d\s()+-]{5,20}$/.test(p)) { call.href = 'tel:' + digits(p); call.firstChild.textContent = T("Operatorga qo'ng'iroq qilish") + ': ' + p; }
            var u = s && s.telegramUrl; if (u && /^https:\/\//i.test(u)) { voice.href = u; voice.hidden = false; }
        });
        send.addEventListener('click', function () {
            err.hidden = true;
            var phone = normPhone(ph.value), text = tx.value.trim();
            if (!phone) { err.textContent = T("Telefon raqamni to'g'ri kiriting (+998...)"); err.hidden = false; ph.focus(); return; }
            if (text.length < 3) { err.textContent = T("Qaysi mahsulot va qancha ekanini yozing"); err.hidden = false; tx.focus(); return; }
            send.disabled = true;
            post({ phone: phone, text: text, source: cfg.source, website: hp.value }).then(function (j) {
                ok.textContent = (j && j.message) || T("So'rovingiz qabul qilindi! Operator tez orada sizga qo'ng'iroq qilib, e'loningizni joylab beradi.");
                ok.hidden = false; card.hidden = true; if (opts.onDone) opts.onDone();
            }).catch(function (e) { err.textContent = e.message; err.hidden = false; send.disabled = false; });
        });
        return root;
    }

    /* Sayt: #op-modal oynasi (Mini App o'z sheet'ini ishlatadi) */
    window.openOperatorModal = function (prefill) {
        var m = document.getElementById('op-modal'), body = document.getElementById('op-modal-body'); if (!m || !body) return;
        var ph = prefill; if (!ph) { try { var u = JSON.parse(localStorage.getItem('agrargo_user') || 'null'); ph = u && u.phone; } catch (e) {} }
        body.replaceChildren(operatorForm({ prefillPhone: ph || '' }));
        m.classList.add('open'); if (typeof syncScrollLock === 'function') syncScrollLock();
        var f = body.querySelector('input'); if (f) setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) {} }, 350);
    };
    window.closeOperatorModal = function () {
        var m = document.getElementById('op-modal'); if (m) m.classList.remove('open'); if (typeof syncScrollLock === 'function') syncScrollLock();
    };
    document.addEventListener('keydown', function (e) { var m = document.getElementById('op-modal'); if (e.key === 'Escape' && m && m.classList.contains('open')) window.closeOperatorModal(); });

    window.FarmerEase = {
        configure: function (c) { for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k)) cfg[k] = c[k]; },
        SaleUnit: SaleUnit, ProductArt: ProductArt, Views: Views, Beta: Beta, operatorForm: operatorForm, settings: settings
    };
})();
