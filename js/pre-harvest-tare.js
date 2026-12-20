/* ===== Pre-Harvest (forvard shartnoma) + Tara Ijarasi: sayt va Telegram Mini App uchun umumiy komponent =====
 * Pre-Harvest: e'lon formasidagi kalit (sana + avans 10-30%), bozor kartasidagi nishon, qoldiq to'lov tugmasi.
 * Tara Ijarasi (GOST 17812-72 / GOST 21133-87): jonli kalkulyator, ijara so'rovi, ijaralar ro'yxati (tasdiqlash / qaytarish / almashinuv).
 * Server: /tare/*, /payments/pre-harvest/balance. Faqat textContent (XSS yo'q). NEW nishoni: #FACC15 / #16DD11, matn #0A0F0D.
 */
(function () {
    'use strict';
    var cfg = { apiBase: '', getToken: function () { return null; }, t: null, openModal: null, toast: null };
    var ADV_MIN = 10, ADV_MAX = 30;
    // Server (backend/src/tare/tare.ts) bilan bir xil jadval
    var CATALOG = {
        PLASTIC_CRATE_600x400: { rent: 300, deposit: 10000, name: 'Plastik yashik — 20 kg' },
        WOOD_CRATE_STD: { rent: 200, deposit: 7000, name: "Yog'och yashik — 20 kg" },
        EURO_PALLET_1200x800: { rent: 1500, deposit: 45000, name: 'Yevro-poddon' }
    };

    function T() { var f = cfg.t || window.T; if (f) return f.apply(null, arguments); return String(arguments[0]); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function fmt(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
    function newPill(green, small) { var s = el('span', 'ph-new' + (green ? ' g' : '') + (small ? ' s' : ''), 'NEW'); s.setAttribute('data-ph', 'new'); return s; }
    function api(method, path, body) {
        var h = { Accept: 'application/json' }; var tok = cfg.getToken(); if (tok) h.Authorization = 'Bearer ' + tok;
        if (body !== undefined) h['Content-Type'] = 'application/json';
        return fetch(String(cfg.apiBase).replace(/\/$/, '') + path, { method: method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }).then(function (r) {
            return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok) { var m = j && j.message; var e = new Error(Array.isArray(m) ? m[0] : m || T('Xatolik yuz berdi')); e.status = r.status; throw e; }
                return j;
            });
        });
    }
    function errText(e) { return T(e && e.message ? e.message : 'Xatolik yuz berdi'); }
    function configure(c) { for (var k in c) cfg[k] = c[k]; }
    function toast(m) { if (cfg.toast) cfg.toast(m); else if (window.showToast) window.showToast(m, 4000); }
    function dateLabel(d) { try { var x = new Date(d); return String(x.getUTCDate()).padStart(2, '0') + '.' + String(x.getUTCMonth() + 1).padStart(2, '0') + '.' + x.getUTCFullYear(); } catch (e) { return ''; } }
    function todayIso() { return new Date().toISOString().slice(0, 10); }

    /* ---------- Pre-Harvest: e'lon formasidagi blok ---------- */
    function formBlock() {
        var box = el('div', 'ph-box'); box.id = 'ph-box';
        var head = el('div', 'ph-head');
        head.appendChild(el('h3', 'ph-title', '🌱 ' + T('Pre-Harvest (Oldindan hosilni sotish)')));
        head.appendChild(newPill(false, false));
        var sw = el('label', 'ph-switch'); var cb = el('input'); cb.type = 'checkbox'; cb.id = 'ph-toggle'; sw.appendChild(cb); sw.appendChild(el('span', '', T('Yoqish'))); head.appendChild(sw);
        box.appendChild(head);
        var body = el('div', 'ph-body');
        var f1 = el('label', 'ph-field'); f1.appendChild(el('span', 'ph-label', T('Kutilayotgan hosil sanasi')));
        var date = el('input', 'ph-in'); date.type = 'date'; date.min = todayIso(); date.id = 'ph-date'; f1.appendChild(date); body.appendChild(f1);
        var f2 = el('label', 'ph-field'); f2.appendChild(el('span', 'ph-label', T('Avans foizi (10–30%)')));
        var adv = el('input', 'ph-in'); adv.type = 'number'; adv.min = ADV_MIN; adv.max = ADV_MAX; adv.step = 1; adv.value = 20; adv.id = 'ph-adv'; adv.inputMode = 'numeric'; f2.appendChild(adv); body.appendChild(f2);
        var hint = el('div', 'ph-hint', T("Narx qotiriladi. Xaridor bron paytida faqat avansni to'laydi, qolgani hosil mashinaga yuklangach. Yetkazilmasa avans 100% qaytariladi va reytingingiz tushadi."));
        body.appendChild(hint);
        var err = el('div', 'ph-err'); err.hidden = true; body.appendChild(err);
        box.appendChild(body);
        cb.addEventListener('change', function () { box.classList.toggle('on', cb.checked); });
        return {
            node: box,
            value: function () { return cb.checked ? { isPreHarvest: true, expectedHarvestDate: date.value, advancePercent: Number(adv.value) } : { isPreHarvest: false }; },
            validate: function () {
                err.hidden = true; if (!cb.checked) return null;
                var m = null; var a = Number(adv.value);
                if (!date.value) m = T('Kutilayotgan hosil sanasini kiriting');
                else if (date.value < todayIso()) m = T("Kutilayotgan hosil sanasi o'tmishda bo'lishi mumkin emas");
                else if (!Number.isInteger(a) || a < ADV_MIN || a > ADV_MAX) m = T("Avans 10% dan 30% gacha bo'lishi kerak");
                if (m) { err.textContent = m; err.hidden = false; }
                return m;
            },
            setValue: function (p) {
                p = p || {}; cb.checked = !!p.isPreHarvest; box.classList.toggle('on', cb.checked);
                date.value = p.expectedHarvestDate ? String(p.expectedHarvestDate).slice(0, 10) : ''; adv.value = p.advancePercent || 20; err.hidden = true;
            },
            reset: function () { this.setValue({}); }
        };
    }

    /* ---------- Bozor kartasi nishoni ---------- */
    function badge(p) {
        if (!p || !p.isPreHarvest) return null;
        var row = el('div', 'ph-badges');
        row.appendChild(el('span', 'ph-pill', T('🌱 PRE-HARVEST • Terim: {0}', dateLabel(p.expectedHarvestDate))));
        row.appendChild(el('span', 'ph-pill adv', T('Avans: {0}%', p.advancePercent)));
        row.appendChild(newPill(true, true));
        return row;
    }
    /** Bron tugmasi matniga NEW nishoni (Oldindan bron qilish) */
    function bookLabel(p) { var s = el('span', 'inline-flex items-center gap-2 flex-wrap justify-center'); s.appendChild(el('span', '', T('Oldindan bron qilish'))); s.appendChild(newPill(false, true)); return s; }
    function bookNote(p) { return el('div', 'text-xs font-semibold', T("🌱 Bron paytida faqat {0}% avans kafolat hisobiga o'tadi, qolgani hosil mashinaga yuklangach.", p.advancePercent)); }

    /* ---------- Qoldiq to'lov (market) ---------- */
    function balanceControl(bookingId, onChange) {
        var wrap = el('div', 'ph-box'); wrap.style.display = 'none';
        api('GET', '/payments/booking/' + bookingId).then(function (pay) {
            if (!pay || !pay.advancePercent || pay.balancePaidAt || pay.status !== 'HELD') return;
            wrap.style.display = '';
            var head = el('div', 'ph-head'); head.appendChild(el('h3', 'ph-title', '🌱 ' + T("Pre-Harvest: qoldiq to'lov") + ' (' + (100 - pay.advancePercent) + '%)')); head.appendChild(newPill(true, true)); wrap.appendChild(head);
            wrap.appendChild(el('div', 'ph-hint', T("Hosil mashinaga yuklangach qolgan qismni kafolat hisobiga o'tkazing. Shundan keyin pul fermerga chiqariladi.")));
            var b = el('button', 'ph-btn main', T("Qoldiqni to'lash")); b.type = 'button';
            var e = el('div', 'ph-err'); e.hidden = true;
            b.addEventListener('click', function () {
                b.disabled = true; e.hidden = true;
                api('POST', '/payments/pre-harvest/balance', { bookingId: bookingId }).then(function () { toast(T("Qoldiq kafolat hisobiga o'tkazildi")); if (onChange) onChange(); }).catch(function (x) { e.textContent = errText(x); e.hidden = false; b.disabled = false; });
            });
            wrap.appendChild(b); wrap.appendChild(e);
        }).catch(function () { });
        return wrap;
    }

    /* ---------- Tara Ijarasi ---------- */
    function calc(type, qty, days) {
        var c = CATALOG[type]; qty = Number(qty); days = Number(days);
        if (!c || !(qty >= 1) || !(days >= 1)) return null;
        return { daily: c.rent * qty, rent: c.rent * qty * days, deposit: c.deposit * qty, due: c.rent * qty * days + c.deposit * qty };
    }
    function calcBlock(onSubmit) {
        var box = el('div', 'tr-box');
        var grid = el('div', 'tr-calc');
        function field(label, node) { var w = el('label', 'ph-field'); w.appendChild(el('span', 'ph-label', label)); w.appendChild(node); return w; }
        var sel = el('select', 'tr-in'); sel.id = 'tr-type';
        Object.keys(CATALOG).forEach(function (k) { var o = el('option', '', T(CATALOG[k].name)); o.value = k; sel.appendChild(o); });
        var qty = el('input', 'tr-in'); qty.type = 'number'; qty.min = 1; qty.max = 100000; qty.value = 10; qty.id = 'tr-qty'; qty.inputMode = 'numeric';
        var days = el('input', 'tr-in'); days.type = 'number'; days.min = 1; days.max = 365; days.value = 5; days.id = 'tr-days'; days.inputMode = 'numeric';
        var fType = field(T('Yashik turi'), sel); fType.classList.add('tr-full'); box.appendChild(fType);
        grid.appendChild(field(T('Nechta yashik? (dona)'), qty)); grid.appendChild(field(T('Necha kunga? (kun)'), days));
        box.appendChild(grid);
        var out = el('div', 'tr-out'); box.appendChild(out);
        function row(l, v, big) { var r = el('div', 'tr-row' + (big ? ' big' : '')); r.appendChild(el('span', '', l)); r.appendChild(el('b', '', v)); out.appendChild(r); }
        function refresh() {
            out.replaceChildren(); var r = calc(sel.value, qty.value, days.value);
            if (!r) { out.appendChild(el('div', 'ph-hint', T("Son va muddatni kiriting"))); return; }
            var c = CATALOG[sel.value], q = Number(qty.value), d = Number(days.value), som = " " + T("so'm");
            var top = el('div', 'tr-row'); top.appendChild(el('span', 'ph-hint', T('Hisob-kitob'))); top.appendChild(newPill(true, true)); out.appendChild(top);
            row(T('{0} dona × {1} so\'m × {2} kun', q, fmt(c.rent), d), fmt(r.rent) + som);
            row(T('Qaytib beriladigan garov puli ({0} × {1} so\'m)', q, fmt(c.deposit)), fmt(r.deposit) + som, true);
            out.appendChild(el('div', 'ph-hint', T('Yashik qaytganda pulingiz 100% qaytadi')));
            row(T("Hozir to'lanadi"), fmt(r.due) + som);
        }
        [sel, qty, days].forEach(function (n) { n.addEventListener('input', refresh); n.addEventListener('change', refresh); });
        refresh();
        return { node: box, get: function () { return { tareType: sel.value, quantity: Number(qty.value), rentalDays: Number(days.value) }; }, calc: refresh };
    }
    function requestForm(onDone, inline) {
        var cb = calcBlock(); var box = cb.node;
        var psel = el('select', 'tr-in'); psel.id = 'tr-provider';
        var pw = el('label', 'ph-field'); pw.appendChild(el('span', 'ph-label', T('Kimdan olasiz?'))); pw.appendChild(psel); box.appendChild(pw);
        var ROLE = { DISPATCHER: 'Ombor', AGRO_SUPPLIER: "Agro-do'kon" };
        api('GET', '/tare/providers').then(function (list) {
            psel.replaceChildren(); (list || []).forEach(function (u) { var o = el('option', '', u.fullName + ' · ' + T(ROLE[u.role] || 'Agent')); o.value = u.id; psel.appendChild(o); });
            if (!psel.options.length) { var o = el('option', '', T('Hozircha tara beruvchi yo\'q')); o.value = ''; psel.appendChild(o); }
        }).catch(function () { var o = el('option', '', T('Kirish talab qilinadi')); o.value = ''; psel.appendChild(o); });
        var err = el('div', 'ph-err'); err.hidden = true; box.appendChild(err);
        function send() {
            err.hidden = true; if (!psel.value) { err.textContent = T('Tara beruvchini tanlang'); err.hidden = false; return Promise.reject(new Error(err.textContent)); }
            var v = cb.get(); v.providerId = psel.value;
            return api('POST', '/tare', v);
        }
        if (!inline) {
            var go = el('button', 'tr-btn main', T("Ijara so'rovini yuborish")); go.type = 'button';
            go.addEventListener('click', function () {
                go.disabled = true;
                send().then(function () { toast(T("Ijara so'rovi yuborildi. Tasdiqlangach depozit kafolat hisobida muzlatiladi.")); if (onDone) onDone(); }).catch(function (x) { err.textContent = errText(x); err.hidden = false; }).then(function () { go.disabled = false; });
            });
            box.appendChild(go);
        }
        box.send = send; box.errBox = err;
        return box;
    }
    /** E'lon formasidagi "Menda standart yashik yo'q — ijaraga olish" bloki: Pre-Harvest kabi [ ] Yoqish kaliti, ichida ixcham kalkulyator */
    function rentBlock() {
        var box = el('div', 'ph-box'); box.id = 'tr-box';
        var head = el('div', 'ph-head');
        head.appendChild(el('h3', 'ph-title', '📦 ' + T("Menda standart yashik yo'q — ijaraga olish"))); head.appendChild(newPill(true, false));
        var sw = el('label', 'ph-switch'); var cb = el('input'); cb.type = 'checkbox'; cb.id = 'tr-toggle'; sw.appendChild(cb); sw.appendChild(el('span', '', T('Yoqish'))); head.appendChild(sw);
        box.appendChild(head);
        var body = el('div', 'ph-body'); var form = requestForm(null, true); form.style.margin = '0'; form.style.padding = '0'; form.style.border = '0'; form.style.background = 'none'; body.appendChild(form); box.appendChild(body);
        cb.addEventListener('change', function () { box.classList.toggle('on', cb.checked); });
        return { node: box, enabled: function () { return cb.checked; }, validate: function () { if (!cb.checked) return null; var p = box.querySelector('#tr-provider'); return p && p.value ? null : T('Tara beruvchini tanlang'); },
                 submit: function () { return cb.checked ? form.send() : Promise.resolve(null); }, reset: function () { cb.checked = false; box.classList.remove('on'); } };
    }
    function openRent() {
        var node = requestForm(function () { var m = document.querySelector('.wh-modal-close, [data-close-sheet]'); if (m) m.click(); });
        if (cfg.openModal) cfg.openModal(T('Yashik ijarasi'), T("Yashik yo'q bo'lsa, vaqtincha ijaraga oling"), node);
    }

    var ST = { REQUESTED: "Kutilmoqda", ACTIVE: 'Faol', RETURNED: 'Qaytarildi', DAMAGED: 'Shikastlangan' };
    function card(r, me, reload) {
        var c = el('div', 'tr-card'); var h = el('div', 'tr-head');
        h.appendChild(el('b', '', T(CATALOG[r.tareType] ? CATALOG[r.tareType].name : r.tareType) + ' × ' + r.quantity));
        var stb = el('span', 'tr-st', T(ST[r.status] || r.status)); stb.classList.add(r.status); h.appendChild(stb); h.appendChild(newPill(false, true)); c.appendChild(h);
        c.appendChild(el('div', 'ph-hint', r.rentalDays + ' ' + T('kun') + ' · ' + T('Ijara') + ': ' + fmt(r.totalRentFee) + " " + T("so'm") + ' · ' + T('Depozit') + ': ' + fmt(r.depositAmount) + " " + T("so'm")));
        c.appendChild(el('div', 'ph-hint', T('Ijarachi') + ': ' + (r.renter && r.renter.fullName) + ' → ' + T('Beruvchi') + ': ' + (r.provider && r.provider.fullName)));
        if (r.status === 'RETURNED') c.appendChild(el('div', 'ph-hint', T('Depozit qaytarildi') + ': ' + fmt(r.depositRefunded) + " " + T("so'm")));
        if (r.status === 'DAMAGED') c.appendChild(el('div', 'ph-err', T('Depozit ushlab qolindi') + ': ' + fmt(r.depositForfeited) + " " + T("so'm")));
        var acts = el('div', 'tr-acts'); var err = el('div', 'ph-err'); err.hidden = true;
        function act(label, path, body, main) { var b = el('button', 'tr-btn' + (main ? ' main' : ''), T(label)); b.type = 'button'; b.addEventListener('click', function () { b.disabled = true; api('POST', path, body).then(reload).catch(function (x) { err.textContent = errText(x); err.hidden = false; b.disabled = false; }); }); acts.appendChild(b); }
        var isProv = me && (r.providerId === me.id || me.role === 'ADMIN');
        if (isProv && r.status === 'REQUESTED') act('Tasdiqlash', '/tare/' + r.id + '/approve', undefined, true);
        if (isProv && r.status === 'ACTIVE') { act('Butun qaytarildi', '/tare/' + r.id + '/close', { outcome: 'RETURNED' }, true); act('Shikastlangan', '/tare/' + r.id + '/close', { outcome: 'DAMAGED' }); }
        if (me && me.role === 'MARKET' && r.status === 'ACTIVE') act('Tara almashinuvi (depozitni market to\'laydi)', '/tare/' + r.id + '/exchange', undefined, false);
        if (acts.childNodes.length) c.appendChild(acts); c.appendChild(err);
        return c;
    }
    /** Menyu bo'limi: kalkulyator + ijaralar */
    function panel(me) {
        var root = el('div', 'grid gap-4'); root.style.maxWidth = '720px';
        var top = el('div', 'tr-head'); top.appendChild(el('h2', 'tr-title', '📦 ' + T('Tara Ijarasi'))); top.appendChild(newPill(false, false)); root.appendChild(top);
        var list = el('div', 'tr-list');
        function load() {
            api('GET', '/tare/mine').then(function (rows) {
                list.replaceChildren(); if (!rows.length) list.appendChild(el('div', 'ph-hint', T("Hozircha ijaralar yo'q")));
                rows.forEach(function (r) { list.appendChild(card(r, me, load)); });
            }).catch(function (e) { list.replaceChildren(el('div', 'ph-err', errText(e))); });
        }
        if (!me || me.role === 'FARMER') root.appendChild(requestForm(load)); else root.appendChild(calcBlock().node);
        root.appendChild(list); load();
        return root;
    }

    if (typeof API_URL !== 'undefined' && typeof storageGet === 'function') cfg = Object.assign(cfg, { apiBase: API_URL, getToken: function () { return storageGet(TOKEN_KEY); }, t: window.T, openModal: typeof openWhModal === 'function' ? function (t, sub, node) { openWhModal(t, sub, node); } : null });

    try {
        if (typeof LOCAL_TABS !== 'undefined' && typeof dashContent !== 'undefined' && typeof sectionTitle === 'function') {
            Object.assign(LOCAL_TABS, { tare: function (user) { dashRenderId++; dashContent.replaceChildren(sectionTitle(T('Tara Ijarasi'), T('Qaytariladigan yashik va poddonlar: depozit kafolat hisobida kafolatlanadi')), panel(user)); } });
        }
    } catch (e) { /* tg-app */ }

    window.PreHarvest = { configure: configure, formBlock: formBlock, badge: badge, bookLabel: bookLabel, bookNote: bookNote, balanceControl: balanceControl, newPill: newPill };
    window.Tare = { configure: configure, calc: calc, calcBlock: calcBlock, rentBlock: rentBlock, openRent: openRent, panel: panel, newPill: newPill, CATALOG: CATALOG };
})();
