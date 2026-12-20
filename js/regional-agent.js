/* ===== Hududiy Agent (Proxy-Listing / Koordinator): asosiy sayt va Telegram Mini App uchun umumiy komponent =====
 * Tasdiqlangan agent dehqon nomidan e'lon joylaydi (kalit + dehqon tanlash + jonli komissiya kalkulyatori),
 * kabinetda dehqonlari va daromadini ko'radi; oddiy fermer ariza beradi; admin arizalarni tasdiqlaydi (komissiya 0.5–5%).
 * Server: /agent/*, /admin/agents/*. Faqat textContent (XSS yo'q). Komissiya formulasi serverniki bilan bir xil (BigInt, HALF_UP, butun so'm).
 */
(function () {
    'use strict';

    var cfg = { apiBase: '', getToken: function () { return null; }, t: null };
    var RATE_MIN = 0.5, RATE_MAX = 5;
    var meCache = null;

    function T() { var f = cfg.t || window.T; if (f) return f.apply(null, arguments); var a = Array.prototype.slice.call(arguments, 1); return String(arguments[0]).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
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
    function configure(c) { cfg = Object.assign(cfg, c || {}); meCache = null; }

    // ---------- Pul hisob-kitobi (serverdagi agentSplit bilan bir xil) ----------
    function toCents(v) { var s = String(v).trim(); var p = s.split('.'); return BigInt(p[0] || '0') * 100n + BigInt(((p[1] || '') + '00').slice(0, 2)); }
    function fmtCents(c) { var s = c.toString(); while (s.length < 3) s = '0' + s; var w = s.slice(0, -2), f = s.slice(-2); return w.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (f === '00' ? '' : '.' + f); }
    function money(c) { return fmtCents(c) + ' ' + T("so'm"); }
    function moneyStr(v) { return fmtCents(toCents(v === null || v === undefined ? '0' : v)) + ' ' + T("so'm"); }
    /** grossCents: fermer ulushi (tiyin); ratePct: foiz (masalan 2 yoki 3.5). agent = round(gross * rate) butun so'mgacha, net = gross - agent */
    function split(grossCents, ratePct) {
        var bp = BigInt(Math.round(Number(ratePct) * 100)); // 2% -> 200 (10000 = 100%)
        var den = 10000n * 100n; // ulush maxraji x tiyin -> butun so'm
        var agentSom = (grossCents * bp * 2n + den) / (2n * den);
        var agent = agentSom * 100n;
        return { agent: agent, net: grossCents - agent };
    }
    /** qty (kg) x narx (so'm/kg), 2 xonali kasrgacha -> tiyin (HALF_UP) */
    function grossOf(qty, price) {
        var q = Number(qty), p = Number(price); if (!(q > 0) || !(p > 0)) return null;
        var qc = toCents(q.toFixed(2)), pc = toCents(p.toFixed(2)); // yuzdan bir kg, tiyin
        return (qc * pc * 2n + 100n) / 200n;
    }
    function ratePctOf(me) { return me && me.commissionRate ? Math.round(Number(me.commissionRate) * 10000) / 100 : 2; }
    function pctText(p) { return String(Math.round(p * 100) / 100).replace('.', ','); }

    function me(force) {
        if (meCache && !force) return meCache;
        meCache = api('GET', '/agent/me').catch(function (e) { meCache = null; throw e; });
        return meCache;
    }

    // ---------- Ishonch nishoni (bozor kartochkalari) ----------
    function badge(agent) {
        if (!agent) return null;
        var b = el('div', 'ra-badge'); b.setAttribute('data-ra', 'badge');
        b.appendChild(el('span', 'ra-badge-t', '🛡 ' + T('Tasdiqlangan Hududiy Agent orqali ({0})', agent.fullName)));
        if (agent.managedFarmer) b.appendChild(el('span', 'ra-badge-s', '🧑‍🌾 ' + agent.managedFarmer.fullName + ' · ' + agent.managedFarmer.village));
        return b;
    }

    // ---------- Yangi dehqon formasi ----------
    function farmerForm(onSaved, onCancel) {
        var f = el('div', 'ra-newform'); f.setAttribute('data-ra', 'newform');
        var err = el('p', 'pe-err'); err.hidden = true;
        function fld(id, label, type, ph, extra) {
            var w = el('label', 'pe-field'); w.appendChild(el('span', 'pe-label', label));
            var i = el('input', 'pe-input'); i.type = type; i.id = id; i.placeholder = ph || ''; i.autocomplete = 'off'; if (extra) Object.keys(extra).forEach(function (k) { i[k] = extra[k]; });
            w.appendChild(i); f.appendChild(w); return i;
        }
        var name = fld('ra-f-name', T("Dehqonning F.I.Sh."), 'text', T('Masalan: Karim Otaxonov'), { maxLength: 120 });
        var phone = fld('ra-f-phone', T('Telefon raqami (SMS uchun)'), 'tel', '+998 90 123 45 67', { inputMode: 'tel', maxLength: 17 });
        var village = fld('ra-f-village', T('Qishloq / mahalla'), 'text', T("Masalan: Qo'shchinor"), { maxLength: 120 });
        var pay = fld('ra-f-pay', T("To'lov qabul qiladigan karta yoki telefon"), 'text', '8600 0000 0000 0000', { inputMode: 'numeric', maxLength: 32 });
        f.appendChild(err);
        var row = el('div', 'ra-row2');
        var cancel = el('button', 'pe-btn', T('Bekor qilish')); cancel.type = 'button'; cancel.onclick = function () { if (onCancel) onCancel(); };
        var save = el('button', 'pe-btn pe-btn-primary', T('Dehqonni saqlash')); save.type = 'button'; save.id = 'ra-f-save';
        save.onclick = function () {
            err.hidden = true;
            var ph = phone.value.replace(/[\s()-]/g, ''); if (/^\d{9}$/.test(ph)) ph = '+998' + ph; else if (/^998\d{9}$/.test(ph)) ph = '+' + ph;
            if (name.value.trim().length < 3) return fail(T("Dehqonning F.I.Sh. ni kiriting"));
            if (!/^\+998\d{9}$/.test(ph)) return fail(T("Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak"));
            if (village.value.trim().length < 2) return fail(T('Qishloq / mahalla nomini kiriting'));
            if (pay.value.replace(/\s/g, '').length < 9) return fail(T('Karta yoki telefon raqamini kiriting'));
            save.disabled = true;
            api('POST', '/agent/farmers', { fullName: name.value.trim(), phone: ph, village: village.value.trim(), payoutCardOrPhone: pay.value.replace(/\s/g, '') }).then(function (r) { save.disabled = false; if (onSaved) onSaved(r); }).catch(function (e) { save.disabled = false; fail(errText(e)); });
        };
        function fail(m) { err.textContent = m; err.hidden = false; }
        row.appendChild(cancel); row.appendChild(save); f.appendChild(row);
        return f;
    }

    // ---------- E'lon formasi: «Dehqon nomidan joylash» kaliti ----------
    /** opts: { getAmount: () => ({ qty, price }), form: HTMLElement (input hodisalari uchun) }. Agent bo'lmasa null. */
    function listingPanel(opts) {
        opts = opts || {};
        return me().then(function (m) {
            if (!m || !m.isVerifiedAgent) return null;
            var ratePct = ratePctOf(m);
            var root = el('div', 'pe ra ra-panel'); root.setAttribute('data-ra', 'panel');
            var st = { on: false, farmers: [], selected: null, q: '' };
            var head = el('div', 'ra-toggle-row');
            var lab = el('span', 'ra-toggle-l', '🧑‍🌾 ' + T('Dehqon nomidan joylash (Hududiy Agent)')); lab.id = 'ra-toggle-label';
            var sw = el('button', 'ra-switch'); sw.type = 'button'; sw.id = 'ra-toggle'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', 'false'); sw.setAttribute('aria-labelledby', 'ra-toggle-label'); sw.appendChild(el('span', 'ra-knob'));
            head.appendChild(lab); head.appendChild(sw); root.appendChild(head);

            var body = el('div', 'ra-body'); body.hidden = true; root.appendChild(body);
            var sLab = el('label', 'pe-field'); sLab.appendChild(el('span', 'pe-label', T('Dehqonni tanlang')));
            var search = el('input', 'pe-input'); search.type = 'search'; search.id = 'ra-search'; search.placeholder = T('Dehqonni qidirish (ism, telefon, qishloq)'); search.autocomplete = 'off'; sLab.appendChild(search); body.appendChild(sLab);
            var list = el('div', 'ra-list'); list.id = 'ra-list'; list.setAttribute('role', 'listbox'); body.appendChild(list);
            var addBtn = el('button', 'pe-btn pe-btn-wide', '+ ' + T("Yangi dehqon qo'shish")); addBtn.type = 'button'; addBtn.id = 'ra-new'; body.appendChild(addBtn);
            var formSlot = el('div'); body.appendChild(formSlot);
            var calc = el('div', 'pe-calc ra-calc'); calc.id = 'ra-calc';
            function kv(label, id, cls) { var d = el('div', 'pe-kv ' + cls); d.appendChild(el('span', 'pe-kv-l', label)); var v = el('span', 'pe-kv-v', '—'); v.id = id; d.appendChild(v); calc.appendChild(d); return { label: d.firstChild, value: v }; }
            var cNet = kv(T('Dehqon oladigan sof summa'), 'ra-net', 'pe-kv-green');
            var cAgent = kv(T('Sizning agentlik ulushingiz ({0}%)', pctText(ratePct)), 'ra-agent', 'pe-kv-gold');
            body.appendChild(calc);
            body.appendChild(el('p', 'pe-muted', T("Komissiya mahsulot summasidan yetkazilgach Kafolat hisobidan avtomatik ajratiladi. Dehqonga SMS-chek yuboriladi.")));

            function paintCalc() {
                var a = opts.getAmount ? opts.getAmount() : null; var g = a ? grossOf(a.qty, a.price) : null;
                if (g === null) { cNet.value.textContent = '—'; cAgent.value.textContent = '—'; return; }
                var s = split(g, ratePct); cNet.value.textContent = money(s.net); cAgent.value.textContent = money(s.agent);
            }
            function paintList() {
                var q = st.q.trim().toLowerCase();
                var rows = st.farmers.filter(function (f) { return !q || (f.fullName + ' ' + f.phone + ' ' + f.village).toLowerCase().indexOf(q) !== -1; });
                list.replaceChildren();
                if (!rows.length) { list.appendChild(el('p', 'pe-muted ra-none', st.farmers.length ? T('Dehqon topilmadi') : T("Hali dehqon qo'shilmagan. Pastdagi tugma bilan qo'shing."))); return; }
                rows.forEach(function (f) {
                    var b = el('button', 'ra-opt'); b.type = 'button'; b.dataset.id = f.id; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', String(st.selected === f.id));
                    b.appendChild(el('b', '', f.fullName)); b.appendChild(el('span', '', f.village + ' · ' + f.phone));
                    b.onclick = function () { st.selected = f.id; paintList(); };
                    list.appendChild(b);
                });
            }
            function load() { list.replaceChildren(el('div', 'pe-skel')); return api('GET', '/agent/farmers').then(function (r) { st.farmers = r; paintList(); }).catch(function (e) { list.replaceChildren(el('p', 'pe-err', errText(e))); }); }
            search.addEventListener('input', function () { st.q = search.value; paintList(); });
            addBtn.onclick = function () {
                if (formSlot.firstChild) return;
                addBtn.hidden = true;
                formSlot.appendChild(farmerForm(function (f) { st.farmers.unshift(f); st.selected = f.id; formSlot.replaceChildren(); addBtn.hidden = false; paintList(); }, function () { formSlot.replaceChildren(); addBtn.hidden = false; }));
            };
            sw.onclick = function () {
                st.on = !st.on; sw.setAttribute('aria-checked', String(st.on)); body.hidden = !st.on;
                if (st.on) { load(); paintCalc(); }
                root.dispatchEvent(new CustomEvent('ra:toggle', { bubbles: true, detail: { on: st.on } }));
            };
            if (opts.form) opts.form.addEventListener('input', paintCalc);
            root.repaint = paintCalc;
            root.active = function () { return st.on; };
            root.managedFarmerId = function () { return st.on ? st.selected : null; };
            root.validate = function () { return st.on && !st.selected ? T('Dehqonni tanlang yoki yangisini qo\'shing') : null; };
            root.reset = function () { st.on = false; st.selected = null; st.q = ''; search.value = ''; sw.setAttribute('aria-checked', 'false'); body.hidden = true; formSlot.replaceChildren(); addBtn.hidden = false; };
            return root;
        }).catch(function () { return null; });
    }

    // ---------- Kabinet: ariza / dehqonlarim va daromadim ----------
    function statCell(label, value, id) { var c = el('div', 'ra-stat'); c.appendChild(el('span', 'ra-stat-l', label)); var v = el('b', 'ra-stat-v', value); if (id) v.id = id; c.appendChild(v); return c; }
    function chip(text, tone) { return el('span', 'ra-chip' + (tone ? ' ra-chip-' + tone : ''), text); }

    function applyForm(onDone) {
        var f = el('div', 'ra-newform'); f.setAttribute('data-ra', 'applyform');
        var err = el('p', 'pe-err'); err.hidden = true;
        function fld(id, label, tag, ph) { var w = el('label', 'pe-field'); w.appendChild(el('span', 'pe-label', label)); var i = el(tag, 'pe-input' + (tag === 'textarea' ? ' pe-text' : '')); i.id = id; i.placeholder = ph || ''; if (tag === 'input') i.type = 'text'; i.maxLength = tag === 'textarea' ? 1000 : 300; w.appendChild(i); f.appendChild(w); return i; }
        var region = fld('ra-a-region', T('Tuman / hudud'), 'input', T('Masalan: Samarqand, Urgut tumani')); region.maxLength = 120;
        var doc = fld('ra-a-doc', T("Pasport yoki guvohnoma ma'lumoti"), 'input', 'AA 1234567');
        var exp = fld('ra-a-exp', T('Tajriba izohi'), 'textarea', T("Qancha dehqon bilan ishlaysiz, qaysi mahsulotlar"));
        f.appendChild(err);
        var row = el('div', 'ra-row2');
        var cancel = el('button', 'pe-btn', T('Bekor qilish')); cancel.type = 'button'; cancel.onclick = function () { onDone(false); };
        var send = el('button', 'pe-btn pe-btn-primary', T('Arizani yuborish')); send.type = 'button'; send.id = 'ra-a-send';
        send.onclick = function () {
            err.hidden = true;
            if (region.value.trim().length < 3) { err.textContent = T('Tuman / hududni kiriting'); err.hidden = false; return; }
            if (!doc.value.trim() && !exp.value.trim()) { err.textContent = T("Pasport/guvohnoma ma'lumoti yoki tajriba izohini kiriting"); err.hidden = false; return; }
            send.disabled = true;
            api('POST', '/agent/apply', { region: region.value.trim(), documentInfo: doc.value.trim() || undefined, experience: exp.value.trim() || undefined }).then(function () { send.disabled = false; onDone(true); }).catch(function (e) { send.disabled = false; err.textContent = errText(e); err.hidden = false; });
        };
        row.appendChild(cancel); row.appendChild(send); f.appendChild(row);
        return f;
    }

    /** opts: { onOpenShipments: () => void } */
    function cabinet(opts) {
        opts = opts || {};
        var root = el('div', 'pe ra ra-cab'); root.setAttribute('data-ra', 'cabinet');
        function skel() { root.replaceChildren(el('div', 'pe-skel'), el('div', 'pe-skel')); }
        function fail(e) { var d = el('div', 'pe-empty'); d.appendChild(el('p', '', errText(e))); var b = el('button', 'pe-btn', T('Qayta urinish')); b.type = 'button'; b.onclick = render; d.appendChild(b); root.replaceChildren(d); }
        function render() {
            skel();
            me(true).then(function (m) { if (m.isVerifiedAgent) renderAgent(m); else renderApply(m); }).catch(fail);
        }
        function renderApply(m) {
            root.replaceChildren();
            var card = el('div', 'ra-card');
            card.appendChild(el('h3', 'ra-h', '🤝 ' + T('Hududiy Agent bo\'lish')));
            card.appendChild(el('p', 'pe-muted', T("Smartfon ishlata olmaydigan dehqonlarning hosilini o'z akkauntingiz orqali joylang, yuk ortishni boshqaring va har bir bitimdan avtomatik komissiya oling.")));
            var app = m.application;
            if (app && app.status === 'PENDING') { var p = el('p', 'pe-note', '⏳ ' + T("Arizangiz ko'rib chiqilmoqda. Administrator javobini kuting.")); p.setAttribute('data-ra', 'pending'); card.appendChild(p); root.appendChild(card); return; }
            if (app && app.status === 'REJECTED') { card.appendChild(el('p', 'pe-err', T('Arizangiz rad etildi') + (app.rejectReason ? ': ' + app.rejectReason : ''))); }
            var slot = el('div');
            var btn = el('button', 'pe-btn pe-btn-primary pe-btn-wide', '🤝 ' + T('Hududiy Agent bo\'lish')); btn.type = 'button'; btn.setAttribute('data-ra', 'apply'); btn.id = 'ra-apply';
            btn.onclick = function () { btn.hidden = true; slot.appendChild(applyForm(function (sent) { if (sent) render(); else { slot.replaceChildren(); btn.hidden = false; } })); };
            card.appendChild(btn); card.appendChild(slot); root.appendChild(card);
        }
        function renderAgent(m) {
            root.replaceChildren();
            var head = el('div', 'ra-card');
            var r1 = el('div', 'ra-rowsb'); r1.appendChild(el('h3', 'ra-h', '🤝 ' + T('Mening Dehqonlarim va Daromadim'))); r1.appendChild(chip('🛡 ' + T('Tasdiqlangan agent'), 'green')); head.appendChild(r1);
            head.appendChild(el('p', 'pe-muted', (m.region || '') + (m.region ? ' · ' : '') + T('Komissiya ulushi: {0}%', pctText(ratePctOf(m)))));
            root.appendChild(head);
            var stats = el('div', 'ra-stats'); stats.id = 'ra-stats'; root.appendChild(stats);
            var fl = el('div', 'ra-farmers'); fl.id = 'ra-farmers'; fl.appendChild(el('div', 'pe-skel'));
            var addSlot = el('div'); var add = el('button', 'pe-btn pe-btn-wide', '+ ' + T("Yangi dehqon qo'shish")); add.type = 'button'; add.id = 'ra-cab-new';
            add.onclick = function () { add.hidden = true; addSlot.appendChild(farmerForm(function () { addSlot.replaceChildren(); add.hidden = false; loadFarmers(); loadStats(); }, function () { addSlot.replaceChildren(); add.hidden = false; })); };
            var pinCard = el('div', 'ra-card'); pinCard.appendChild(el('h3', 'ra-h', '🔐 ' + T('Yuklash PIN-kodlari')));
            pinCard.appendChild(el('p', 'pe-muted', T("Haydovchi PIN-kodini yuk ortishda siz kiritasiz. Faol yuklar va PIN-kodlar «Zakazlar / Yuk tashish» bo'limida.")));
            if (opts.onOpenShipments) { var go = el('button', 'pe-btn pe-btn-wide', T('Yuklarni boshqarish')); go.type = 'button'; go.id = 'ra-open-ship'; go.onclick = opts.onOpenShipments; pinCard.appendChild(go); }
            var fc = el('div', 'ra-card'); fc.appendChild(el('h3', 'ra-h', '🧑‍🌾 ' + T('Dehqonlarim'))); fc.appendChild(fl); fc.appendChild(add); fc.appendChild(addSlot);
            root.appendChild(fc); root.appendChild(pinCard);
            var rc = el('div', 'ra-card'); rc.appendChild(el('h3', 'ra-h', '💰 ' + T('Oxirgi komissiyalar'))); var recent = el('div', 'ra-recent'); recent.id = 'ra-recent'; rc.appendChild(recent); root.appendChild(rc);
            function loadStats() {
                api('GET', '/agent/dashboard').then(function (d) {
                    stats.replaceChildren(statCell(T('Dehqonlar'), String(d.farmers), 'ra-s-farmers'), statCell(T("Faol e'lonlar"), String(d.activeListings), 'ra-s-listings'), statCell(T('Yakunlangan bitimlar'), String(d.completedDeals), 'ra-s-deals'), statCell(T('Jami komissiya'), moneyStr(d.totalCommission), 'ra-s-commission'));
                    var bal = el('div', 'pe-kv pe-kv-green ra-bal'); bal.appendChild(el('span', 'pe-kv-l', T('Agent balansi'))); var bv = el('span', 'pe-kv-v', moneyStr(d.balance)); bv.id = 'ra-balance'; bal.appendChild(bv); stats.appendChild(bal);
                    recent.replaceChildren();
                    if (!d.recent.length) recent.appendChild(el('p', 'pe-muted', T("Hali yakunlangan bitim yo'q")));
                    d.recent.forEach(function (e) { recent.appendChild(historyRow(e, e.farmer && e.farmer.fullName)); });
                }).catch(function (e) { stats.replaceChildren(el('p', 'pe-err', errText(e))); });
            }
            function loadFarmers() {
                api('GET', '/agent/farmers').then(function (rows) {
                    fl.replaceChildren();
                    if (!rows.length) fl.appendChild(el('p', 'pe-muted', T("Hali dehqon qo'shilmagan. Pastdagi tugma bilan qo'shing.")));
                    rows.forEach(function (f) { fl.appendChild(farmerCard(f)); });
                }).catch(function (e) { fl.replaceChildren(el('p', 'pe-err', errText(e))); });
            }
            loadStats(); loadFarmers();
        }
        function historyRow(e, who) {
            var h = el('div', 'ra-hist'); h.setAttribute('data-ra', 'history');
            var t = el('div', 'ra-rowsb'); t.appendChild(el('b', '', e.productName + (who ? ' · ' + who : ''))); t.appendChild(el('b', 'ra-commission', '+' + moneyStr(e.commission))); h.appendChild(t);
            h.appendChild(el('p', 'pe-muted', T("Dehqonga: {0}", moneyStr(e.farmerNet)) + ' · ' + T('Ulush: {0}%', pctText(Number(e.rate) * 100)) + (e.partial ? ' · ' + T('Qisman qabul') : '') + (e.smsSent ? ' · ✓ SMS' : '')));
            return h;
        }
        function farmerCard(f) {
            var c = el('article', 'ra-farmer'); c.dataset.id = f.id;
            var t = el('div', 'ra-rowsb'); t.appendChild(el('b', 'ra-fname', f.fullName)); t.appendChild(chip(T('{0} ta bitim', f.deals), f.deals ? 'green' : '')); c.appendChild(t);
            c.appendChild(el('p', 'pe-muted', f.village + ' · ' + f.phone));
            c.appendChild(el('p', 'pe-muted', T("Dehqonga o'tgan: {0}", moneyStr(f.farmerNetTotal)) + ' · ' + T('Komissiya: {0}', moneyStr(f.commissionTotal))));
            var hist = el('div', 'ra-histbox'); hist.hidden = true;
            var b = el('button', 'pe-btn pe-btn-wide ra-histbtn', T('Sotilgan yuklar tarixi')); b.type = 'button'; b.dataset.id = f.id;
            b.onclick = function () {
                if (!hist.hidden) { hist.hidden = true; return; }
                hist.hidden = false; hist.replaceChildren(el('div', 'pe-skel'));
                api('GET', '/agent/farmers/' + f.id).then(function (d) {
                    hist.replaceChildren();
                    if (!d.history.length) hist.appendChild(el('p', 'pe-muted', T("Hali sotilgan yuk yo'q")));
                    d.history.forEach(function (e) { hist.appendChild(historyRow(e)); });
                }).catch(function (e) { hist.replaceChildren(el('p', 'pe-err', errText(e))); });
            };
            c.appendChild(b); c.appendChild(hist); return c;
        }
        render();
        return root;
    }

    // ---------- Admin: Hududiy Agent arizalari ----------
    function adminApplications() {
        var root = el('div', 'pe ra ra-admin'); root.setAttribute('data-ra', 'admin');
        function render() {
            root.replaceChildren(el('div', 'pe-skel'));
            api('GET', '/admin/agents/applications').then(function (rows) {
                root.replaceChildren();
                if (!rows.length) return root.appendChild(el('div', 'pe-empty', T('Hududiy agent arizalari yo\'q')));
                rows.forEach(function (a) { root.appendChild(appCard(a)); });
            }).catch(function (e) { root.replaceChildren(el('p', 'pe-err', errText(e))); });
        }
        function appCard(a) {
            var c = el('article', 'ra-card ra-app'); c.dataset.user = a.userId; c.dataset.status = a.status;
            var t = el('div', 'ra-rowsb'); t.appendChild(el('b', 'ra-fname', a.user.fullName));
            t.appendChild(chip(a.status === 'PENDING' ? T('Ko\'rib chiqilmoqda') : a.status === 'APPROVED' ? T('Tasdiqlangan') : T('Rad etilgan'), a.status === 'APPROVED' ? 'green' : a.status === 'REJECTED' ? 'red' : 'gold')); c.appendChild(t);
            c.appendChild(el('p', 'pe-muted', a.user.phone + ' · ' + a.region));
            if (a.documentInfo) c.appendChild(el('p', 'pe-muted', T("Hujjat") + ': ' + a.documentInfo));
            if (a.experience) c.appendChild(el('p', 'pe-comment', a.experience));
            if (a.rejectReason) c.appendChild(el('p', 'pe-muted', T('Rad etish sababi') + ': ' + a.rejectReason));
            var err = el('p', 'pe-err'); err.hidden = true;
            var fail = function (e) { err.textContent = errText(e); err.hidden = false; };
            var okRate = function (inp) { var v = Number(String(inp.value).replace(',', '.')); if (!(v >= RATE_MIN && v <= RATE_MAX)) { err.textContent = T("Komissiya ulushi 0.5% dan 5% gacha bo'lishi kerak"); err.hidden = false; return null; } err.hidden = true; return Math.round(v * 100) / 10000; };
            if (a.status === 'PENDING' || (a.status === 'APPROVED' && a.user.isVerifiedAgent)) {
                var lab = el('label', 'pe-field'); lab.appendChild(el('span', 'pe-label', T('Komissiya ulushi (%)') + ' · 0.5–5'));
                var inp = el('input', 'pe-input'); inp.type = 'number'; inp.min = '0.5'; inp.max = '5'; inp.step = '0.1'; inp.inputMode = 'decimal'; inp.dataset.ra = 'rate';
                inp.value = a.user.commissionRate ? String(Math.round(Number(a.user.commissionRate) * 10000) / 100) : '2'; lab.appendChild(inp); c.appendChild(lab); c.appendChild(err);
                var row = el('div', 'ra-row2');
                if (a.status === 'PENDING') {
                    var rej = el('button', 'pe-btn', T('Rad etish')); rej.type = 'button'; rej.dataset.ra = 'reject';
                    rej.onclick = function () { api('POST', '/admin/agents/' + a.userId + '/reject', {}).then(render).catch(fail); };
                    var ok = el('button', 'pe-btn pe-btn-primary', T('Tasdiqlash')); ok.type = 'button'; ok.dataset.ra = 'verify';
                    ok.onclick = function () { var r = okRate(inp); if (r === null) return; api('POST', '/admin/agents/' + a.userId + '/verify', { commissionRate: r }).then(render).catch(fail); };
                    row.appendChild(rej); row.appendChild(ok);
                } else {
                    var rev = el('button', 'pe-btn', T('Agentlikni bekor qilish')); rev.type = 'button'; rev.dataset.ra = 'revoke';
                    rev.onclick = function () { api('POST', '/admin/agents/' + a.userId + '/revoke').then(render).catch(fail); };
                    var sv = el('button', 'pe-btn pe-btn-gold', T('Foizni saqlash')); sv.type = 'button'; sv.dataset.ra = 'save-rate';
                    sv.onclick = function () { var r = okRate(inp); if (r === null) return; api('PATCH', '/admin/agents/' + a.userId + '/commission', { commissionRate: r }).then(render).catch(fail); };
                    row.appendChild(rev); row.appendChild(sv);
                }
                c.appendChild(row);
            }
            return c;
        }
        render();
        return root;
    }

    window.RegionalAgent = { configure: configure, me: me, listingPanel: listingPanel, badge: badge, cabinet: cabinet, adminApplications: adminApplications, calc: { grossOf: grossOf, split: split, fmt: fmtCents } };

    // Asosiy sayt: backend manzili va token app.js dan; kabinet bo'limlari ro'yxatdan o'tadi
    try {
        if (typeof API_URL !== 'undefined' && typeof storageGet === 'function') cfg = Object.assign(cfg, { apiBase: API_URL, getToken: function () { return storageGet(TOKEN_KEY); }, t: window.T });
        document.addEventListener('auth:change', function () { meCache = null; });
        if (typeof LOCAL_TABS !== 'undefined' && typeof dashContent !== 'undefined' && typeof sectionTitle === 'function') {
            Object.assign(LOCAL_TABS, {
                agent: function () {
                    dashRenderId++;
                    dashContent.replaceChildren(sectionTitle(T('Hududiy Agent'), T("Dehqonlar nomidan e'lon joylang va komissiya oling")), cabinet({ onOpenShipments: function () { if (typeof selectDashTab === 'function') selectDashTab('bookings'); } }));
                },
                agentapps: function () {
                    dashRenderId++;
                    dashContent.replaceChildren(sectionTitle(T('Hududiy Agent arizalari'), T('Arizalarni tasdiqlang va komissiya foizini belgilang (0.5%–5%)')), adminApplications());
                }
            });
        }
    } catch (e) { /* tg-app: kabinet yo'q */ }
})();
