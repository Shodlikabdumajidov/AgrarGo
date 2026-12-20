/* ===== Chek orqali qo'lda kafolatli to'lov (MVP): asosiy sayt va Telegram Mini App uchun umumiy komponent =====
 * Xaridor: buyurtma raqami + aniq summa, karta raqami (nusxa olish), chek rasmini yuklash. Rasm serverda SAQLANMAYDI: xotiradan Telegram admin guruhiga ketadi.
 * Server: GET /payments/manual/info/:bookingId (manual rejim yoqilmagan bo'lsa 409 -> load() null qaytaradi, eski oqim ishlaydi),
 * POST /payments/manual/:bookingId/proof (multipart `receipt`). Faqat textContent (XSS yo'q).
 */
(function () {
    'use strict';
    var cfg = { apiBase: '', getToken: function () { return null; }, t: null };
    var MAX = 5 * 1024 * 1024;
    function T() { var f = cfg.t || window.T; if (f) return f.apply(null, arguments); return String(arguments[0]); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function fmt(n) { return Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 }); }
    function api(method, path, body) {
        var h = { Accept: 'application/json' }; var tok = cfg.getToken(); if (tok) h.Authorization = 'Bearer ' + tok;
        return fetch(String(cfg.apiBase).replace(/\/$/, '') + path, { method: method, headers: h, body: body }).then(function (r) {
            return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok) { var m = j && j.message; var e = new Error(Array.isArray(m) ? m[0] : m || T('Xatolik yuz berdi')); e.status = r.status; throw e; }
                return j;
            });
        });
    }
    function copy(text, btn) {
        var done = function () { var o = btn.dataset.label; btn.textContent = T('Nusxa olindi'); setTimeout(function () { btn.textContent = o; }, 1800); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(); });
        else fallback();
        function fallback() { var ta = el('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { /* nusxa olinmadi */ } ta.remove(); }
    }
    function kv(label, value, copyText) {
        var row = el('div', 'mp-kv'); var l = el('span', 'mp-kv-l', label); var r = el('span', 'mp-kv-v', value); row.appendChild(l); row.appendChild(r);
        if (copyText) { var b = el('button', 'mp-copy', T('Nusxa olish')); b.type = 'button'; b.dataset.label = b.textContent; b.addEventListener('click', function () { copy(copyText, b); }); row.appendChild(b); }
        return row;
    }
    function fmtCard(n) { return String(n).replace(/\s+/g, '').replace(/(\d{4})(?=\d)/g, '$1 '); }

    function form(info, opts) {
        var root = el('div', 'mp'); root.dataset.mp = 'form';
        root.appendChild(el('div', 'mp-order', info.orderLabel));
        root.appendChild(el('div', 'mp-amount', fmt(info.amount) + ' ' + (info.currency === 'UZS' ? T("so'm") : info.currency)));
        if (info.productName) root.appendChild(el('div', 'mp-muted', info.productName));
        root.appendChild(el('p', 'fe-beta', T("Platforma sinov (beta) rejimida ishlamoqda. Hozirda buyurtma to'lovlari adminlar tomonidan chek orqali tasdiqlanadi. Savolingiz bo'lsa, operatorga qo'ng'iroq qiling.")));
        root.appendChild(el('p', 'mp-hint', T("Pulingiz yuk yetib borguncha xavfsiz saqlanadi. Yuk topshirilgach, yetkazib berish va xizmat haqi chegirilib, qolgan summa dehqonga o'tkaziladi.")));
        if (info.status === 'PAYMENT_REVIEW') {
            root.appendChild(el('p', 'mp-ok', T("Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi.")));
            return root;
        }
        if (!info.canSubmit) { root.appendChild(el('p', 'mp-muted', T("Bu buyurtma uchun to'lov qabul qilingan."))); return root; }
        if (info.status === 'PAYMENT_REJECTED') root.appendChild(el('p', 'mp-err', T("To'lov tasdiqlanmadi, iltimos chekni qayta tekshirib yuboring")));
        var card = el('div', 'mp-card');
        card.appendChild(el('div', 'mp-step', T("1. Quyidagi kartaga aynan shu summani o'tkazing, buyurtma raqamini izohga yozing")));
        card.appendChild(kv(T('Karta raqami'), fmtCard(info.cardNumber), String(info.cardNumber).replace(/\s+/g, '')));
        card.appendChild(kv(T('Karta egasi'), info.cardHolder));
        card.appendChild(kv(T('Summa'), fmt(info.amount), String(Math.round(info.amount * 100) / 100)));
        card.appendChild(kv(T('Buyurtma raqami'), info.orderLabel, info.orderLabel));
        root.appendChild(card);
        root.appendChild(el('div', 'mp-step', T("2. To'lov chekining rasmini (skrinshot) yuklang")));
        var file = el('input', 'mp-file'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp'; file.id = 'mp-file-' + Math.random().toString(36).slice(2, 7);
        var lab = el('label', 'mp-pick'); lab.htmlFor = file.id; lab.appendChild(el('span', '', T('Chek rasmini tanlash')));
        var name = el('div', 'mp-muted', ''); name.dataset.mp = 'fname';
        var err = el('p', 'mp-err'); err.hidden = true;
        var go = el('button', 'mp-btn', T('Chekni yuborish')); go.type = 'button'; go.disabled = true;
        function showErr(m) { err.textContent = m || ''; err.hidden = !m; }
        file.addEventListener('change', function () {
            showErr(''); var f = file.files && file.files[0]; go.disabled = true; name.textContent = '';
            if (!f) return;
            if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { file.value = ''; return showErr(T('Faqat JPG, PNG yoki WEBP rasm yuklang.')); }
            if (f.size > MAX) { file.value = ''; return showErr(T('Rasm hajmi 5 MB dan oshmasligi kerak.')); }
            name.textContent = f.name; go.disabled = false;
        });
        go.addEventListener('click', function () {
            var f = file.files && file.files[0]; if (!f) return;
            var fd = new FormData(); fd.append('receipt', f, f.name || 'cheque.jpg');
            go.disabled = true; showErr('');
            api('POST', '/payments/manual/' + info.bookingId + '/proof', fd).then(function () {
                root.replaceChildren(el('div', 'mp-order', info.orderLabel), el('p', 'mp-ok', T("Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi.")));
                if (opts && opts.onDone) opts.onDone();
            }).catch(function (e) { showErr(e.message); go.disabled = false; });
        });
        root.appendChild(lab); root.appendChild(file); root.appendChild(name); root.appendChild(err); root.appendChild(go);
        root._submit = go;
        return root;
    }

    window.ManualPay = {
        configure: function (c) { cfg = Object.assign(cfg, c || {}); },
        /** Manual rejim yoqilgan bo'lsa to'lov shaklini (Promise<Element>), aks holda null qaytaradi */
        load: function (bookingId, opts) {
            return api('GET', '/payments/manual/info/' + encodeURIComponent(bookingId)).then(function (info) { info.bookingId = bookingId; return form(info, opts); })
                .catch(function (e) { if (e.status === 409 || e.status === 404) return null; throw e; });
        }
    };
})();
