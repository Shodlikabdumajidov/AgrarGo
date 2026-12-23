/* ===== «Shu hafta yuk yig'ilyapti» partiyalari + takliflar + qadoq narxlari (sayt va Telegram Mini App uchun umumiy) =====
 * Batches.mount(node)      — GET /public/batches; fermer «Partiyaga qo'shilish» (POST /batches/:id/join) bilan hajm biriktiradi
 * Batches.offersLine(c, p) — fermer e'loni tagida: «3 ta taklif · Eng yuqori: 4 200 so'm/kg»
 * Batches.priceLines(p)    — qadoq bo'yicha narxlar: «Oddiy qopda: 4 000 so'm/kg · Standart yashikda: 4 400 so'm/kg»
 * Faqat textContent / createElement (XSS yo'q). */
(function () {
    'use strict';
    var cfg = { apiBase: '', t: null, getToken: null, needLogin: null, toast: null, role: null };
    function T() { var f = cfg.t || window.T; return f ? f.apply(null, arguments) : String(arguments[0]); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function fmt(n) { return Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 }).replace(/\u00a0/g, ' '); }
    function api(path, opts) {
        var h = { Accept: 'application/json' }; if (opts && opts.body) h['Content-Type'] = 'application/json';
        var tok = cfg.getToken && cfg.getToken(); if (tok) h.Authorization = 'Bearer ' + tok;
        return fetch(String(cfg.apiBase).replace(/\/$/, '') + path, { method: (opts && opts.method) || 'GET', headers: h, body: opts && opts.body ? JSON.stringify(opts.body) : undefined })
            .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok) { var m = j && j.message; var e = new Error(Array.isArray(m) ? m[0] : m || T('Xatolik yuz berdi')); e.status = r.status; throw e; }
                return j;
            }); });
    }
    function say(m) { if (cfg.toast) cfg.toast(m); else if (typeof window.showToast === 'function') window.showToast(m, 4000); }
    function dayLabel(iso) {
        var d = new Date(iso); if (isNaN(d)) return '';
        return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
    }
    var STATUS = { OPEN: "Yig'ilmoqda", FULL: "To'lgan", IN_TRANSIT: "Yo'lda", COMPLETED: 'Yakunlangan', CANCELLED: 'Bekor qilingan' };

    function card(b, reload) {
        var c = el('article', 'bt-card'); c.dataset.batch = b.id;
        var head = el('div', 'bt-head');
        head.appendChild(el('b', 'bt-route', b.route));
        head.appendChild(el('span', 'bt-chip bt-' + String(b.status).toLowerCase(), T(STATUS[b.status] || b.status)));
        c.appendChild(head);
        c.appendChild(el('p', 'bt-sub', b.productCategory + ' · ' + T("Yuk yig'ish sanasi") + ': ' + dayLabel(b.collectionDate)));
        var bar = el('div', 'bt-bar'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(b.targetTons)); bar.setAttribute('aria-valuenow', String(b.collectedTons));
        var fill = el('span', 'bt-fill'); fill.style.width = Math.max(b.percent, b.collectedTons > 0 ? 4 : 0) + '%'; bar.appendChild(fill); c.appendChild(bar);
        c.appendChild(el('p', 'bt-num', T('{0} t / {1} t yig\'ildi', fmt(b.collectedTons), fmt(b.targetTons))));
        if (b.status !== 'OPEN') return c;
        var btn = el('button', 'bt-join', T("Partiyaga qo'shilish")); btn.type = 'button';
        var form = el('div', 'bt-form'); form.hidden = true;
        var inp = el('input', 'bt-in'); inp.type = 'number'; inp.min = '0.1'; inp.step = '0.1'; inp.inputMode = 'decimal'; inp.placeholder = T('Necha tonna?'); inp.setAttribute('aria-label', T('Hajm (tonna)'));
        var ok = el('button', 'bt-ok', T('Tasdiqlash')); ok.type = 'button';
        var err = el('p', 'bt-err'); err.hidden = true; err.setAttribute('role', 'alert');
        form.appendChild(inp); form.appendChild(ok);
        btn.addEventListener('click', function () {
            if (!(cfg.getToken && cfg.getToken())) { if (cfg.needLogin) cfg.needLogin(); else say(T("Partiyaga qo'shilish uchun fermer sifatida kiring")); return; }
            form.hidden = !form.hidden; if (!form.hidden) setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 50);
        });
        ok.addEventListener('click', function () {
            var tons = parseFloat(String(inp.value).replace(',', '.'));
            err.hidden = true;
            if (!(tons > 0)) { err.textContent = T("Hajmni tonnada kiriting"); err.hidden = false; return; }
            ok.disabled = true;
            api('/batches/' + encodeURIComponent(b.id) + '/join', { method: 'POST', body: { tons: tons } }).then(function () {
                say(T("Siz partiyaga qo'shildingiz: {0} t", fmt(tons))); reload();
            }).catch(function (e) { err.textContent = e.status === 403 ? T("Partiyaga faqat fermerlar qo'shiladi") : e.message; err.hidden = false; ok.disabled = false; });
        });
        c.appendChild(btn); c.appendChild(form); c.appendChild(err);
        return c;
    }

    /** node ichiga partiyalar bloki chiziladi; bo'sh bo'lsa node yashiriladi */
    function mount(node, opts) {
        if (!node) return;
        opts = opts || {};
        function load() {
            api('/public/batches').then(function (list) {
                node.replaceChildren();
                if (!Array.isArray(list) || !list.length) { node.hidden = true; return; }
                node.hidden = false;
                var h = el('h3', 'bt-title', T("Shu hafta yuk yig'ilyapti")); node.appendChild(h);
                node.appendChild(el('p', 'bt-lead', T("Hosilingiz bor-yo'qligini aytib qo'ying: partiyaga qo'shiling, qolganini biz hal qilamiz.")));
                var row = el('div', 'bt-row');
                list.slice(0, opts.max || 4).forEach(function (b) { row.appendChild(card(b, load)); });
                node.appendChild(row);
            }).catch(function () { node.hidden = true; });
        }
        load();
    }

    function offersLine(count, top) {
        var n = Number(count) || 0; if (n <= 0) return null;
        var t = T('{0} ta taklif', fmt(n));
        if (Number(top) > 0) t += ' · ' + T('Eng yuqori: {0} {1}/kg', fmt(top), T("so'm"));
        return el('p', 'bt-offers', t);
    }

    var KINDS = [['priceBagPerKg', 'Oddiy qopda'], ['priceCratePerKg', 'Oddiy yashikda'], ['priceStdCratePerKg', 'Standart yashikda']];
    /** e'londa bir nechta qadoq narxi bo'lsa — qatorlar; bo'lmasa null */
    function priceLines(p) {
        var parts = KINDS.filter(function (k) { return Number(p && p[k[0]]) > 0; }).map(function (k) { return T(k[1]) + ': ' + fmt(p[k[0]]) + ' ' + T("so'm") + '/kg'; });
        if (parts.length < 2) return null;
        var w = el('p', 'bt-prices'); parts.forEach(function (s, i) { if (i) w.appendChild(el('span', 'bt-dot', ' · ')); w.appendChild(el('span', 'bt-pr', s)); });
        return w;
    }

    window.Batches = { configure: function (c) { for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k)) cfg[k] = c[k]; }, mount: mount, offersLine: offersLine, priceLines: priceLines, KINDS: KINDS };
})();
