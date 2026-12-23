/* ===== Bosqichli to'lov paneli (sayt + Telegram Mini App uchun umumiy) =====
 * DealFlow.configure({ apiBase, t, getToken, toast })
 * DealFlow.panel(booking, { role, onChange }) — bron kartasi ichiga: 3 bosqichli indikator
 *   1. Bo'nak · 2. Yuklash rasmlari · 3. Qabul va qolgan to'lov, chek yuklash, holat tarixi (DealHistory),
 *   fermer: 3 ta yuklash rasmi + og'irlik; xaridor: qabul qilish / «Sifat bo'yicha e'tiroz» (muddat o'tgach bloklanadi).
 * Faqat textContent / createElement (XSS yo'q). Bosqichli bo'lmagan (eski escrow) bronlar uchun null qaytaradi. */
(function () {
    'use strict';
    var cfg = { apiBase: '', t: null, getToken: null, toast: null };
    function T() { var f = cfg.t || window.T; return f ? f.apply(null, arguments) : String(arguments[0]); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function fmt(n) { return Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 0 }).replace(/\u00a0/g, ' ') + " so'm"; }
    function say(m) { if (cfg.toast) cfg.toast(m); else if (typeof window.showToast === 'function') window.showToast(m, 4000); }
    function api(method, path, body) {
        var h = { Accept: 'application/json' }; var isForm = typeof FormData !== 'undefined' && body instanceof FormData;
        if (body && !isForm) h['Content-Type'] = 'application/json';
        var tok = cfg.getToken && cfg.getToken(); if (tok) h.Authorization = 'Bearer ' + tok;
        return fetch(String(cfg.apiBase).replace(/\/$/, '') + path, { method: method, headers: h, body: body ? (isForm ? body : JSON.stringify(body)) : undefined })
            .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok) { var m = j && j.message; var e = new Error(Array.isArray(m) ? m[0] : m || T('Xatolik yuz berdi')); e.status = r.status; throw e; }
                return j;
            }); });
    }
    var STAGE_NO = { DEPOSIT_PENDING: 1, DEPOSIT_PAID: 2, LOADED: 3, DELIVERED: 3, FINAL_PENDING: 3, COMPLETED: 4, CANCELLED: 0 };
    var STAGE_LABEL = { DEPOSIT_PENDING: "Bo'nak kutilmoqda", DEPOSIT_PAID: "Bo'nak to'langan", LOADED: 'Yuklandi', DELIVERED: 'Yetkazildi', FINAL_PENDING: "Qolgan to'lov kutilmoqda", COMPLETED: 'Yakunlandi', CANCELLED: 'Bekor qilindi' };

    function steps(stage) {
        var n = STAGE_NO[stage] == null ? 1 : STAGE_NO[stage];
        var ol = el('ol', 'df-steps');
        [T("Bo'nak"), T('Yuklash rasmlari'), T("Qabul va qolgan to'lov")].forEach(function (lbl, i) {
            var li = el('li', 'df-step' + (i + 1 < n ? ' is-done' : i + 1 === n ? ' is-now' : ''));
            li.appendChild(el('span', 'df-dot', i + 1 < n ? '✓' : i + 1 === n ? '●' : '○'));
            li.appendChild(el('span', 'df-lbl', (i + 1) + '. ' + lbl));
            ol.appendChild(li);
        });
        return ol;
    }
    function fileField(label, name, multiple) {
        var wrap = el('label', 'df-lab', label); var inp = el('input', 'df-in'); inp.type = 'file'; inp.accept = 'image/*'; inp.name = name; if (multiple) inp.multiple = true;
        inp.setAttribute('capture', 'environment'); wrap.appendChild(inp); return { wrap: wrap, input: inp };
    }
    function busy(btn, fn) {
        btn.disabled = true;
        return Promise.resolve().then(fn).catch(function (e) { say(e && e.message ? e.message : T('Xatolik yuz berdi')); btn.disabled = false; });
    }
    function receiptForm(view, stage, done) {
        var box = el('div'); var pay = (view.payments || []).filter(function (p) { return p.paymentStage === stage; });
        var last = pay[pay.length - 1];
        if (last && last.status === 'PENDING') { box.appendChild(el('p', 'df-msg', T("Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi."))); return box; }
        if (last && last.status === 'REJECTED') box.appendChild(el('p', 'df-msg df-bad', T("To'lov tasdiqlanmadi, iltimos chekni qayta tekshirib yuboring") + (last.rejectReason ? ': ' + last.rejectReason : '')));
        var amount = stage === 'DEPOSIT' ? view.depositAmount : view.remainingAmount;
        box.appendChild(el('p', 'df-msg', (stage === 'DEPOSIT' ? T("Bo'nak") + ' ' + (view.depositPercent || '') + '%: ' : T("Qolgan to'lov") + ': ') + fmt(amount)));
        if (view.card && view.card.cardNumber) box.appendChild(el('div', 'df-card', view.card.cardNumber.replace(/(\d{4})(?=\d)/g, '$1 ') + ' · ' + (view.card.cardHolder || '')));
        var f = fileField(T('Chek rasmi (skrinshot)'), 'receipt', false); box.appendChild(f.wrap);
        var b = el('button', 'df-btn', stage === 'DEPOSIT' ? T("Bo'nak chekini yuborish") : T("Qolgan to'lov chekini yuborish")); b.type = 'button';
        b.onclick = function () {
            if (!f.input.files.length) { say(T('Chek rasmini tanlang')); return; }
            busy(b, function () { var fd = new FormData(); fd.append('receipt', f.input.files[0]); return api('POST', '/deals/' + view.id + '/payments/' + stage.toLowerCase() + '/receipt', fd).then(function () { say(T('Chek yuborildi')); done(); }); });
        };
        box.appendChild(b); return box;
    }
    function loadingForm(view, done) {
        var box = el('div'); box.appendChild(el('p', 'df-msg', T("Yuklash dalili: 3 ta rasm (umumiy ko'rinish, yaqin plan, tarozi) va og'irlik majburiy")));
        var f1 = fileField(T("1. Umumiy ko'rinish"), 'overview'), f2 = fileField(T('2. Yaqin plan'), 'closeup'), f3 = fileField(T('3. Tarozi'), 'scale');
        [f1, f2, f3].forEach(function (f) { box.appendChild(f.wrap); });
        var lab = el('label', 'df-lab', T("Tarozida o'lchangan og'irlik (kg)")); var w = el('input', 'df-in'); w.type = 'number'; w.min = '1'; w.step = 'any'; w.inputMode = 'decimal'; lab.appendChild(w); box.appendChild(lab);
        var b = el('button', 'df-btn', T('Yuklash dalilini yuborish')); b.type = 'button';
        b.onclick = function () {
            if (!f1.input.files.length || !f2.input.files.length || !f3.input.files.length || !(Number(w.value) > 0)) { say(T("3 ta rasm va og'irlikni to'ldiring")); return; }
            busy(b, function () { var fd = new FormData(); fd.append('overview', f1.input.files[0]); fd.append('closeup', f2.input.files[0]); fd.append('scale', f3.input.files[0]); fd.append('weightKg', String(Number(w.value)));
                return api('POST', '/deals/' + view.id + '/loading', fd).then(function () { say(T('Yuklash dalili yuborildi')); done(); }); });
        };
        box.appendChild(b); return box;
    }
    function acceptDispute(view, done) {
        var box = el('div'); var open = view.disputeWindowOpen;
        if (view.disputeStatus && view.disputeStatus !== 'NONE') { box.appendChild(el('p', 'df-msg df-warn', T('Nizo ochilgan, operator ko\'rib chiqmoqda'))); return box; }
        var dl = view.disputeDeadline ? new Date(view.disputeDeadline) : null;
        if (open && dl) box.appendChild(el('p', 'df-msg', T("E'tiroz muddati: {0} gacha", dl.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))));
        var ok = el('button', 'df-btn', T('Yukni qabul qildim')); ok.type = 'button'; ok.disabled = !open;
        ok.onclick = function () { busy(ok, function () { return api('POST', '/deals/' + view.id + '/accept').then(function () { say(T('Qabul tasdiqlandi')); done(); }); }); };
        box.appendChild(ok);
        var dis = el('button', 'df-btn df-danger', open ? T("Sifat bo'yicha e'tiroz") : T('Nizo muddati tugagan')); dis.type = 'button'; dis.disabled = !open; dis.dataset.dispute = '1';
        box.appendChild(dis);
        if (open) {
            var form = el('div'); form.hidden = true;
            var pf = fileField(T("E'tiroz dalili: rasm(lar)"), 'photos', true); form.appendChild(pf.wrap);
            var lab = el('label', 'df-lab', T("Nobud foizi (%) — ruxsat etilgani: {0}%", view.allowedSpoilagePercent)); var sp = el('input', 'df-in'); sp.type = 'number'; sp.min = '0'; sp.max = '100'; sp.step = 'any'; sp.inputMode = 'decimal'; lab.appendChild(sp); form.appendChild(lab);
            var nl = el('label', 'df-lab', T('Izoh')); var note = el('input', 'df-in'); note.type = 'text'; note.maxLength = 500; nl.appendChild(note); form.appendChild(nl);
            var send = el('button', 'df-btn df-danger', T("E'tirozni yuborish")); send.type = 'button'; form.appendChild(send); box.appendChild(form);
            dis.onclick = function () { form.hidden = !form.hidden; };
            send.onclick = function () {
                if (!pf.input.files.length || sp.value === '') { say(T("Rasm va nobud foizini kiriting")); return; }
                busy(send, function () { var fd = new FormData(); Array.prototype.forEach.call(pf.input.files, function (f) { fd.append('photos', f); }); fd.append('spoilagePercent', String(Number(sp.value))); if (note.value.trim()) fd.append('note', note.value.trim());
                    return api('POST', '/deals/' + view.id + '/dispute', fd).then(function () { say(T("E'tiroz yuborildi")); done(); }); });
            };
        } else box.appendChild(el('p', 'df-msg df-bad', view.receiptAcceptedAt ? T('Yuk qabul qilingan') : T('Nizo muddati tugagan')));
        return box;
    }
    function history(view) {
        var rows = view.history || []; if (!rows.length) return null;
        var ul = el('ul', 'df-hist');
        rows.slice(-8).forEach(function (h) {
            var li = el('li'); var d = new Date(h.createdAt);
            li.appendChild(el('b', '', d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + ' · '));
            li.appendChild(document.createTextNode(T(STAGE_LABEL[h.toStatus] || h.toStatus) + (h.note ? ' — ' + h.note : '')));
            ul.appendChild(li);
        });
        return ul;
    }

    function render(root, view, ctx) {
        root.replaceChildren(); root.appendChild(steps(view.dealStage));
        if (view.kycWarning) root.appendChild(el('div', 'df-kyc', T("Tez orada hujjatlar tekshiruvi (KYC) majburiy bo'ladi. Profil → Hujjatlar bo'limidan hujjatlaringizni yuklab qo'ying.")));
        var done = function () { load(root, view.id, ctx); if (ctx.onChange) ctx.onChange(); };
        var role = ctx.role, st = view.dealStage;
        root.appendChild(el('p', 'df-msg', T(STAGE_LABEL[st] || st)));
        if (st === 'CANCELLED') { /* faqat tarix */ }
        else if (st === 'DEPOSIT_PENDING') {
            if (role === 'MARKET') root.appendChild(receiptForm(view, 'DEPOSIT', done));
            else root.appendChild(el('p', 'df-msg', T("Xaridor bo'nak to'lashini kutyapmiz")));
        } else if (st === 'DEPOSIT_PAID' && !view.loadedAt) {
            // Yuklash dalilini fermer, biriktirilgan haydovchi yoki operator/admin (fermer nomidan) yuboradi
            if (role === 'FARMER' || role === 'DRIVER' || role === 'ADMIN') root.appendChild(loadingForm(view, done)); else root.appendChild(el('p', 'df-msg', T("Bo'nak tasdiqlandi. Fermer yuklash rasmlarini yuboradi")));
        } else if (view.deliveredAt && !view.receiptAcceptedAt) {
            if (role === 'MARKET') root.appendChild(acceptDispute(view, done)); else root.appendChild(el('p', 'df-msg', T('Xaridor qabul qilishini kutyapmiz')));
        } else if (view.receiptAcceptedAt && st !== 'COMPLETED') {
            if (role === 'MARKET') root.appendChild(receiptForm(view, 'FINAL', done)); else root.appendChild(el('p', 'df-msg', T("Xaridor qolgan to'lovni amalga oshirmoqda")));
        } else if (role === 'MARKET' && view.deliveredAt && view.disputeStatus === 'NONE') root.appendChild(acceptDispute(view, done));
        var h = history(view); if (h) root.appendChild(h);
    }
    function load(root, id, ctx) {
        return api('GET', '/deals/' + id).then(function (v) { render(root, v, ctx); }).catch(function (e) { root.replaceChildren(el('p', 'df-msg df-bad', e && e.message ? e.message : T('Xatolik yuz berdi'))); });
    }
    window.DealFlow = {
        configure: function (c) { for (var k in c) cfg[k] = c[k]; },
        /** booking.deal.stagedPayment bo'lmasa null (eski kafolatli to'lov kartasi o'zgarishsiz qoladi) */
        panel: function (b, ctx) {
            if (!b || !b.deal || !b.deal.stagedPayment) return null;
            var root = el('section', 'df'); root.dataset.deal = b.id; root.setAttribute('aria-label', T('Bitim bosqichlari'));
            root.appendChild(steps(b.deal.dealStage)); // zudlik bilan indikator, tafsilotlar keyin yuklanadi
            load(root, b.id, ctx || {}); return root;
        },
        /** Bron `deal` maydoni bo'lmagan joylar (haydovchi yuk kartasi, admin ekrani): bitim id bo'yicha. Bosqichli bo'lmasa o'zini olib tashlaydi */
        mountById: function (id, ctx) {
            var root = el('section', 'df'); root.dataset.deal = id; root.setAttribute('aria-label', T('Bitim bosqichlari'));
            api('GET', '/deals/' + id).then(function (v) { if (!v.stagedPayment) { root.remove(); return; } render(root, v, ctx || {}); })
                .catch(function () { root.remove(); });
            return root;
        },
        steps: steps,
    };
})();
