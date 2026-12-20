/* ===== Qisman qabul qilish va foto-dalil (Partial Escrow): asosiy sayt va Telegram Mini App uchun umumiy komponent =====
 * Xaridor: «⚠️ Qisman qabul qilish / Muammo bor» oynasi (real vaqtda hisob-kitob, sabab, foto-dalil, PIN).
 * Fermer: foto-dalilni ko'rish (lightbox) va «Roziman» / «E'tiroz». Moderator: nizoli bitimlar navbati.
 * Server: GET/POST /orders/:id/partial*, GET/POST /admin/disputes. Faqat textContent (XSS yo'q). Pul formulasi serverniki bilan bir xil (BigInt, HALF_UP).
 */
(function () {
    'use strict';

    var cfg = { apiBase: '', getToken: function () { return null; }, t: null, onSettled: null };
    var REASONS = [['DAMAGED_IN_TRANSIT', "Yo'lda ezilgan/buzilgan"], ['LOW_QUALITY', 'Sifati mos emas'], ['SHORTAGE', 'Vazni kam chiqqan']];
    var MAX_PHOTOS = 5, HOLD_RATE_PCT = 15;

    function T() { var f = cfg.t || window.T; if (f) return f.apply(null, arguments); var a = Array.prototype.slice.call(arguments, 1); return String(arguments[0]).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); }
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function api(method, path, body, form) {
        var h = { Accept: 'application/json' }; var tok = cfg.getToken(); if (tok) h.Authorization = 'Bearer ' + tok;
        if (body !== undefined && !form) h['Content-Type'] = 'application/json';
        return fetch(String(cfg.apiBase).replace(/\/$/, '') + path, { method: method, headers: h, body: body === undefined ? undefined : form ? body : JSON.stringify(body) }).then(function (r) {
            return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok) { var m = j && j.message; var e = new Error(Array.isArray(m) ? m[0] : m || T('Xatolik yuz berdi')); e.status = r.status; throw e; }
                return j;
            });
        });
    }
    function photoUrl(u) { return /^https?:/.test(u) ? u : String(cfg.apiBase).replace(/\/$/, '') + u; }

    // ---------- Pul hisob-kitobi (serverdagi partialSplit bilan bir xil: butun tiyinlar, HALF_UP) ----------
    function toCents(v) { // "15000000.50" -> 1500000050n
        var s = String(v).trim(); var neg = s[0] === '-'; if (neg) s = s.slice(1);
        var p = s.split('.'); var whole = BigInt(p[0] || '0'); var frac = BigInt(((p[1] || '') + '00').slice(0, 2));
        return (whole * 100n + frac) * (neg ? -1n : 1n);
    }
    function toUnits(v) { return toCents(v); } // miqdor ham 2 xonali kasrgacha (yuzdan bir)
    function fmtCents(c) { var s = c.toString(); var neg = s[0] === '-'; if (neg) s = s.slice(1); while (s.length < 3) s = '0' + s; var w = s.slice(0, -2), f = s.slice(-2); return (neg ? '-' : '') + w.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (f === '00' ? '' : ',' + f); }
    /** terms: { totalQuantity, totalProductAmount, deliveryFee }; accepted — matn yoki son; reason */
    function calc(terms, accepted, reason) {
        var tot = toUnits(terms.totalQuantity), acc = toUnits(accepted), amount = toCents(terms.totalProductAmount), fee = toCents(terms.deliveryFee);
        if (tot <= 0n || acc < 0n || acc >= tot) return null;
        var fermer = (amount * acc * 2n + tot) / (2n * tot); // HALF_UP
        var refund = amount - fermer;
        var hold = reason === 'DAMAGED_IN_TRANSIT' ? (fee * 15n * 2n + 100n) / 200n : 0n; // 15% (HALF_UP)
        return { rejectedUnits: tot - acc, fermer: fermer, refund: refund, driverHold: hold, driverPay: fee - hold };
    }
    function money(c) { return fmtCents(c) + ' ' + T("so'm"); }
    function qtyText(units) { return fmtCents(units) + ' kg'; }

    // ---------- Lightbox ----------
    function lightbox(urls, start) {
        var i = start || 0; var ov = el('div', 'pe-lb'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
        var img = el('img', 'pe-lb-img'); img.alt = T('Foto-dalil');
        var bar = el('div', 'pe-lb-bar'); var cnt = el('span', 'pe-lb-cnt');
        var mk = function (txt, label, fn) { var b = el('button', 'pe-lb-btn', txt); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = function (e) { e.stopPropagation(); fn(); }; return b; };
        var close = function () { document.removeEventListener('keydown', key); ov.remove(); };
        var show = function () { img.src = photoUrl(urls[i]); cnt.textContent = (i + 1) + ' / ' + urls.length; };
        var key = function (e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') { i = (i + 1) % urls.length; show(); } else if (e.key === 'ArrowLeft') { i = (i - 1 + urls.length) % urls.length; show(); } };
        bar.appendChild(mk('‹', T('Oldingi'), function () { i = (i - 1 + urls.length) % urls.length; show(); })); bar.appendChild(cnt); bar.appendChild(mk('›', T('Keyingi'), function () { i = (i + 1) % urls.length; show(); })); bar.appendChild(mk('✕', T('Yopish'), close));
        ov.appendChild(img); ov.appendChild(bar); ov.addEventListener('click', close); img.addEventListener('click', function (e) { e.stopPropagation(); });
        document.addEventListener('keydown', key); document.body.appendChild(ov); show(); return ov;
    }

    function thumbs(urls) {
        var g = el('div', 'pe-thumbs');
        urls.forEach(function (u, idx) { var b = el('button', 'pe-thumb'); b.type = 'button'; b.setAttribute('aria-label', T('Foto-dalilni kattalashtirish') + ' ' + (idx + 1)); var im = el('img'); im.src = photoUrl(u); im.alt = ''; im.loading = 'lazy'; b.appendChild(im); b.onclick = function () { lightbox(urls, idx); }; g.appendChild(b); });
        return g;
    }

    function kv(label, value, cls) { var d = el('div', 'pe-kv' + (cls ? ' ' + cls : '')); d.appendChild(el('span', 'pe-kv-l', label)); d.appendChild(el('span', 'pe-kv-v', value)); return d; }
    function reasonLabel(r) { var f = REASONS.filter(function (x) { return x[0] === r; })[0]; return f ? T(f[1]) : ''; }
    function errBox() { var e = el('p', 'pe-err'); e.setAttribute('role', 'alert'); e.hidden = true; return e; }
    function showErr(box, msg) { box.textContent = msg; box.hidden = !msg; }

    // =========================================================
    // XARIDOR: «Qisman qabul qilish / Muammo bor» shakli
    // =========================================================
    /** @returns {HTMLElement} shakl (shartlar yuklangach to'ladi); opts.onDone(view) muvaffaqiyatda */
    function form(shipmentId, opts) {
        opts = opts || {};
        var root = el('div', 'pe pe-form'); root.dataset.pe = 'form';
        root.appendChild(el('div', 'pe-skel'));
        api('GET', '/orders/' + shipmentId + '/partial').then(function (v) {
            if (!v.terms) throw new Error(T("Bu yuk uchun qisman qabul mavjud emas"));
            if (v.disputeStatus !== 'NONE') throw new Error(T("Qisman qabul so'rovi allaqachon yuborilgan"));
            build(v.terms);
        }).catch(function (e) { root.replaceChildren(el('p', 'pe-err', e.message || T('Xatolik yuz berdi'))); });

        function build(terms) {
            root.replaceChildren();
            var total = terms.totalQuantity;
            var st = { accepted: '', reason: 'DAMAGED_IN_TRANSIT', files: [] };
            // 1) Jami miqdor
            var head = el('div', 'pe-total'); head.appendChild(el('span', 'pe-kv-l', T('Jami buyurtma miqdori'))); var totalV = el('b', 'pe-total-v', qtyText(toUnits(total))); totalV.id = 'pe-total'; head.appendChild(totalV); root.appendChild(head);
            // 2) Qabul qilingan miqdor (input + slider)
            var qWrap = el('label', 'pe-field'); qWrap.appendChild(el('span', 'pe-label', T('Haqiqiy qabul qilingan miqdor (kg)')));
            var q = el('input', 'pe-input'); q.type = 'number'; q.id = 'pe-qty'; q.inputMode = 'decimal'; q.min = '0'; q.max = String(total); q.step = '0.01'; q.placeholder = '0'; q.autocomplete = 'off'; qWrap.appendChild(q);
            var slider = el('input', 'pe-range'); slider.type = 'range'; slider.id = 'pe-range'; slider.min = '0'; slider.max = String(Math.floor(Number(total))); slider.step = String(Math.max(1, Math.round(Number(total) / 200))); slider.value = slider.max; slider.setAttribute('aria-label', T('Haqiqiy qabul qilingan miqdor (kg)'));
            qWrap.appendChild(slider); root.appendChild(qWrap);
            // 3) Real vaqtdagi hisob-kitob
            var box = el('div', 'pe-calc'); box.id = 'pe-calc'; box.setAttribute('aria-live', 'polite');
            var cFermer = kv(T("Fermerga o'tadigan summa"), '—', 'pe-kv-green'); cFermer.id = 'pe-fermer'; var cRefund = kv(T('Sizga qaytadigan summa'), '—', 'pe-kv-gold'); cRefund.id = 'pe-refund';
            var cRej = kv(T('Rad etilgan miqdor'), '—'); cRej.id = 'pe-rej';
            box.appendChild(cFermer); box.appendChild(cRefund); box.appendChild(cRej);
            var hold = el('p', 'pe-note'); hold.id = 'pe-hold'; hold.hidden = true; box.appendChild(hold);
            root.appendChild(box);
            // 4) Sabab + izoh
            var rWrap = el('label', 'pe-field'); rWrap.appendChild(el('span', 'pe-label', T('Sabab')));
            var sel = el('select', 'pe-input'); sel.id = 'pe-reason'; REASONS.forEach(function (r) { var o = el('option', '', T(r[1])); o.value = r[0]; sel.appendChild(o); }); rWrap.appendChild(sel); root.appendChild(rWrap);
            var cWrap = el('label', 'pe-field'); cWrap.appendChild(el('span', 'pe-label', T('Qisqa izoh')));
            var comment = el('textarea', 'pe-input pe-text'); comment.id = 'pe-comment'; comment.maxLength = 500; comment.placeholder = T("Masalan: 3 ta yashikdagi pomidorlar ezilgan"); cWrap.appendChild(comment); root.appendChild(cWrap);
            // 5) Foto-dalil: telefon kamerasi
            var pWrap = el('div', 'pe-field'); pWrap.appendChild(el('span', 'pe-label', T('Foto-dalil (kamida 1 ta, ko\'pi bilan {0} ta)', MAX_PHOTOS)));
            var file = el('input'); file.type = 'file'; file.id = 'pe-photos'; file.accept = 'image/*'; file.multiple = true; file.hidden = true; file.setAttribute('capture', 'environment');
            var cam = el('button', 'pe-btn pe-btn-wide'); cam.type = 'button'; cam.id = 'pe-camera'; cam.appendChild(el('span', '', '📷 ' + T('Rasmga olish / tanlash'))); cam.onclick = function () { file.click(); };
            var prev = el('div', 'pe-previews'); prev.id = 'pe-previews'; var cnt = el('p', 'pe-muted', T('Rasm tanlanmagan')); cnt.id = 'pe-photo-count';
            pWrap.appendChild(file); pWrap.appendChild(cam); pWrap.appendChild(prev); pWrap.appendChild(cnt); root.appendChild(pWrap);
            // 6) PIN
            var pinWrap = el('label', 'pe-field'); pinWrap.appendChild(el('span', 'pe-label', T('Qabul PIN-kodingiz')));
            var pin = el('input', 'pe-input pe-pin'); pin.type = 'text'; pin.id = 'pe-pin'; pin.inputMode = 'numeric'; pin.maxLength = 4; pin.autocomplete = 'one-time-code'; pin.placeholder = '••••'; pinWrap.appendChild(pin); root.appendChild(pinWrap);
            var err = errBox(); err.id = 'pe-error'; root.appendChild(err);
            var go = el('button', 'pe-btn pe-btn-primary pe-btn-wide'); go.type = 'button'; go.id = 'pe-submit'; go.appendChild(el('span', '', '⚠️ ' + T('Qisman qabul qilish (PIN bilan)'))); root.appendChild(go);
            root.appendChild(el('p', 'pe-muted', T("Pul fermer tasdiqlaguncha kafolat hisobida qoladi (24 soat). Fermer rozi bo'lmasa, moderator hal qiladi.")));

            function repaint() {
                var r = st.accepted === '' ? null : (function () { try { return calc(terms, st.accepted, st.reason); } catch (e) { return null; } })();
                cFermer.lastChild.textContent = r ? money(r.fermer) : '—'; cRefund.lastChild.textContent = r ? money(r.refund) : '—'; cRej.lastChild.textContent = r ? qtyText(r.rejectedUnits) : '—';
                hold.hidden = !(r && r.driverHold > 0n); if (r && r.driverHold > 0n) hold.textContent = T("Yo'lda buzilgan yuk: haydovchi yo'l haqining {0}% ({1}) moderator ko'rib chiqquncha muzlatiladi.", HOLD_RATE_PCT, money(r.driverHold));
                return r;
            }
            q.addEventListener('input', function () { st.accepted = q.value; var n = Number(q.value); if (isFinite(n)) slider.value = String(Math.min(n, Number(slider.max))); repaint(); });
            slider.addEventListener('input', function () { q.value = slider.value; st.accepted = q.value; repaint(); });
            sel.addEventListener('change', function () { st.reason = sel.value; repaint(); });
            pin.addEventListener('input', function () { pin.value = pin.value.replace(/\D/g, '').slice(0, 4); });
            function paintPhotos() {
                prev.replaceChildren();
                st.files.forEach(function (f, idx) {
                    var c = el('div', 'pe-prev'); var im = el('img'); im.alt = ''; var u = URL.createObjectURL(f); im.src = u; im.onload = function () { URL.revokeObjectURL(u); };
                    var x = el('button', 'pe-prev-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', T('Rasmni olib tashlash')); x.onclick = function () { st.files.splice(idx, 1); paintPhotos(); };
                    c.appendChild(im); c.appendChild(x); prev.appendChild(c);
                });
                cnt.textContent = st.files.length ? T('{0} ta rasm tanlandi', st.files.length) + ' (' + st.files.length + '/' + MAX_PHOTOS + ')' : T('Rasm tanlanmagan');
                cam.disabled = st.files.length >= MAX_PHOTOS;
            }
            file.addEventListener('change', function () {
                var add = Array.prototype.slice.call(file.files || []).filter(function (f) { return /^image\//.test(f.type) || !f.type; });
                st.files = st.files.concat(add).slice(0, MAX_PHOTOS); file.value = ''; showErr(err, ''); paintPhotos();
            });
            go.addEventListener('click', function () {
                showErr(err, '');
                var r = repaint();
                if (st.accepted === '' || !r) return showErr(err, T("Qabul qilingan miqdor 0 dan jami miqdordan kam bo'lishi kerak"));
                if (!st.files.length) return showErr(err, T('Foto-dalil majburiy: kamida 1 ta rasm yuklang'));
                if (!/^\d{4}$/.test(pin.value)) return showErr(err, T("PIN-kod 4 xonali raqam bo'lishi kerak"));
                var fd = new FormData(); fd.append('acceptedQuantity', st.accepted); fd.append('rejectionReason', st.reason); fd.append('pin', pin.value); if (comment.value.trim()) fd.append('comment', comment.value.trim());
                st.files.forEach(function (f) { fd.append('photos', f, f.name || 'photo.jpg'); });
                go.disabled = true; go.dataset.busy = '1';
                api('POST', '/orders/' + shipmentId + '/partial-accept', fd, true).then(function (v) { if (opts.onDone) opts.onDone(v); }).catch(function (e) { showErr(err, e.message); go.disabled = false; delete go.dataset.busy; });
            });
            root._submit = go; root._repaint = repaint;
        }
        return root;
    }

    // =========================================================
    // HOLAT KARTOCHKASI (fermer / market / haydovchi / moderator uchun)
    // =========================================================
    /** GET /orders/:id/partial: so'rov bo'lsa banner (fermer — Roziman/E'tiroz tugmalari bilan). opts.onChange() amaldan keyin */
    function status(shipmentId, opts) {
        opts = opts || {};
        var host = el('div', 'pe pe-status'); host.dataset.pe = 'status'; host.hidden = true;
        function load() {
            return api('GET', '/orders/' + shipmentId + '/partial').then(function (v) { render(v); }).catch(function () { host.hidden = true; });
        }
        function render(v) {
            host.replaceChildren(); if (v.disputeStatus === 'NONE') { host.hidden = true; return; }
            host.hidden = false; host.dataset.state = v.disputeStatus;
            var who = v.viewer;
            var title = v.disputeStatus === 'PARTIAL_PROPOSED' ? (who === 'FARMER' ? '⚠️ ' + T('Xaridor yukni qisman qabul qildi') : who === 'MARKET' ? '⏳ ' + T('Fermer javobi kutilmoqda') : '⏸ ' + T('Topshirish to\'xtatilgan: qisman qabul so\'rovi ko\'rib chiqilmoqda'))
                : v.disputeStatus === 'DISPUTED' ? '⚖️ ' + T("Bitim nizoli: moderator ko'rib chiqmoqda") : '✅ ' + T('Qisman qabul qilindi: pul taqsimlandi');
            var banner = el('div', 'pe-banner pe-banner-' + (v.disputeStatus === 'RESOLVED' ? 'ok' : 'warn')); banner.appendChild(el('b', '', title)); host.appendChild(banner);
            var grid = el('div', 'pe-grid');
            if (v.acceptedQuantity !== null) { grid.appendChild(kv(T('Qabul qilindi'), qtyText(toUnits(v.acceptedQuantity)))); grid.appendChild(kv(T('Rad etildi'), qtyText(toUnits(v.rejectedQuantity)) + (v.rejectionReason ? ' · ' + reasonLabel(v.rejectionReason) : ''))); }
            if (who !== 'DRIVER') { if (v.fermerPayout !== null) grid.appendChild(kv(T("Fermerga o'tadigan summa"), money(toCents(v.fermerPayout)), 'pe-kv-green')); if (v.buyerRefund !== null) grid.appendChild(kv(T('Xaridorga qaytadigan summa'), money(toCents(v.buyerRefund)), 'pe-kv-gold')); }
            if (v.driverPayout !== null && v.driverPayout !== undefined) grid.appendChild(kv(T("Haydovchiga (yo'l haqi)"), money(toCents(v.driverPayout))));
            if (v.driverHold) grid.appendChild(kv(T('Haydovchi ushlanmasi'), money(toCents(v.driverHold.amount)) + ' · ' + (v.driverHold.status === 'HELD' ? T('muzlatilgan') : v.driverHold.status === 'RELEASED' ? T("haydovchiga o'tkazildi") : T('xaridorga qaytarildi'))));
            host.appendChild(grid);
            if (v.rejectionComment) host.appendChild(el('p', 'pe-comment', '“' + v.rejectionComment + '”'));
            if (v.evidencePhotos && v.evidencePhotos.length && who !== 'DRIVER') { host.appendChild(el('div', 'pe-label', T('Foto-dalil'))); host.appendChild(thumbs(v.evidencePhotos)); }
            if (v.disputeStatus === 'PARTIAL_PROPOSED' && v.deadlineAt) { var left = new Date(v.deadlineAt) - Date.now(); var hrs = Math.max(0, Math.floor(left / 3600000)), mins = Math.max(0, Math.floor((left % 3600000) / 60000)); host.appendChild(el('p', 'pe-muted pe-deadline', T('Javob muddati: {0} soat {1} daqiqa', hrs, mins))); }
            if (v.disputeStatus === 'DISPUTED' && v.disputeNote) host.appendChild(el('p', 'pe-muted', T('Izoh') + ': ' + v.disputeNote));
            if (who === 'FARMER' && v.disputeStatus === 'PARTIAL_PROPOSED') host.appendChild(farmerActions(v));
        }
        function farmerActions(v) {
            var wrap = el('div', 'pe-actions'); var err = errBox();
            var yes = el('button', 'pe-btn pe-btn-primary'); yes.type = 'button'; yes.dataset.pe = 'confirm'; yes.appendChild(el('span', '', '✅ ' + T('Roziman, pulni yechish')));
            var no = el('button', 'pe-btn pe-btn-gold'); no.type = 'button'; no.dataset.pe = 'dispute'; no.appendChild(el('span', '', '⚖️ ' + T("E'tiroz bildirish")));
            var noteBox = el('div', 'pe-note-box'); noteBox.hidden = true;
            var note = el('textarea', 'pe-input pe-text'); note.maxLength = 500; note.placeholder = T("E'tiroz sababi (ixtiyoriy)"); note.dataset.pe = 'dispute-note';
            var send = el('button', 'pe-btn pe-btn-gold pe-btn-wide'); send.type = 'button'; send.dataset.pe = 'dispute-send'; send.appendChild(el('span', '', T('Moderatorga yuborish')));
            noteBox.appendChild(note); noteBox.appendChild(send);
            var busy = function (b) { yes.disabled = b; no.disabled = b; send.disabled = b; };
            var done = function (res) { busy(false); if (res && opts.onChange) opts.onChange(res); return load(); };
            yes.onclick = function () { showErr(err, ''); busy(true); api('POST', '/orders/' + shipmentId + '/partial-confirm').then(done).catch(function (e) { showErr(err, e.message); busy(false); }); };
            no.onclick = function () { noteBox.hidden = !noteBox.hidden; if (!noteBox.hidden) note.focus(); };
            send.onclick = function () { showErr(err, ''); busy(true); api('POST', '/orders/' + shipmentId + '/partial-dispute', { note: note.value.trim() || undefined }).then(done).catch(function (e) { showErr(err, e.message); busy(false); }); };
            wrap.appendChild(yes); wrap.appendChild(no); wrap.appendChild(noteBox); wrap.appendChild(err);
            return wrap;
        }
        host._load = load; load();
        return host;
    }

    // =========================================================
    // MODERATOR: nizoli bitimlar navbati
    // =========================================================
    function queue(opts) {
        opts = opts || {};
        var host = el('div', 'pe pe-queue'); host.dataset.pe = 'queue'; host.appendChild(el('div', 'pe-skel'));
        function load() {
            api('GET', '/admin/disputes').then(function (rows) {
                host.replaceChildren();
                if (!rows.length) return host.appendChild(el('p', 'pe-empty', T("Hal qilinadigan nizo yo'q")));
                rows.forEach(function (r) { host.appendChild(card(r)); });
            }).catch(function (e) { host.replaceChildren(el('p', 'pe-err', e.message)); });
        }
        function card(r) {
            var c = el('article', 'pe-qcard'); c.dataset.id = r.shipmentId;
            var h = el('div', 'pe-qhead'); h.appendChild(el('b', '', r.cargoName)); h.appendChild(el('span', 'pe-chip', r.needs === 'RESOLVE' ? T('Nizo') : T('Ushlanma'))); c.appendChild(h);
            c.appendChild(el('p', 'pe-muted', r.farmer.name + ' ↔ ' + r.market.name + (r.driver ? ' · ' + r.driver.name : '')));
            var g = el('div', 'pe-grid'); g.appendChild(kv(T('Jami'), qtyText(toUnits(r.totalQuantity)))); g.appendChild(kv(T('Qabul qilindi'), qtyText(toUnits(r.acceptedQuantity || 0)))); g.appendChild(kv(T('Rad etildi'), qtyText(toUnits(r.rejectedQuantity || 0)) + (r.rejectionReason ? ' · ' + reasonLabel(r.rejectionReason) : '')));
            if (r.totalProductAmount) g.appendChild(kv(T('Mahsulot summasi'), money(toCents(r.totalProductAmount)))); if (r.driverHold) g.appendChild(kv(T('Haydovchi ushlanmasi'), money(toCents(r.driverHold.amount)))); c.appendChild(g);
            if (r.rejectionComment) c.appendChild(el('p', 'pe-comment', '“' + r.rejectionComment + '”')); if (r.disputeNote) c.appendChild(el('p', 'pe-muted', T('Izoh') + ': ' + r.disputeNote));
            if (r.evidencePhotos.length) c.appendChild(thumbs(r.evidencePhotos));
            var f = el('div', 'pe-qform'); var pct, fault, note = el('input', 'pe-input'); note.placeholder = T('Moderator izohi'); note.maxLength = 500;
            if (r.needs === 'RESOLVE') {
                var pw = el('label', 'pe-field'); pw.appendChild(el('span', 'pe-label', T("Fermer ulushi (mahsulot summasidan, %)"))); pct = el('input', 'pe-input'); pct.type = 'number'; pct.min = '0'; pct.max = '100'; pct.step = '1'; pct.inputMode = 'numeric'; pct.dataset.pe = 'percent'; pct.value = r.totalQuantity && r.acceptedQuantity ? String(Math.round(Number(r.acceptedQuantity) / Number(r.totalQuantity) * 100)) : '50'; pw.appendChild(pct); f.appendChild(pw);
                var sum = el('p', 'pe-note'); var up = function () { var p = Number(pct.value); if (!(p >= 0 && p <= 100) || !r.totalProductAmount) { sum.textContent = ''; return; } var a = toCents(r.totalProductAmount), fer = (a * BigInt(Math.round(p)) * 2n + 100n) / 200n; sum.textContent = T("Fermerga: {0} · Xaridorga: {1}", money(fer), money(a - fer)); }; pct.addEventListener('input', up); up(); f.appendChild(sum);
            }
            if (r.driverHold) { var fw = el('label', 'pe-check'); fault = el('input'); fault.type = 'checkbox'; fault.dataset.pe = 'fault'; fw.appendChild(fault); fw.appendChild(el('span', '', T("Zarar haydovchi aybi bilan (ushlanma xaridorga qaytadi)"))); f.appendChild(fw); }
            f.appendChild(note); var err = errBox(); var go = el('button', 'pe-btn pe-btn-primary pe-btn-wide'); go.type = 'button'; go.dataset.pe = 'resolve'; go.appendChild(el('span', '', '⚖️ ' + T('Qarorni tasdiqlash'))); f.appendChild(go); f.appendChild(err); c.appendChild(f);
            go.onclick = function () {
                var body = {}; if (pct) body.farmerPercent = Math.round(Number(pct.value)); if (fault) body.driverFault = fault.checked; else if (r.needs === 'HOLD') body.driverFault = false; if (note.value.trim()) body.note = note.value.trim();
                go.disabled = true; showErr(err, '');
                api('POST', '/admin/disputes/' + r.shipmentId + '/resolve', body).then(function () { if (opts.onChange) opts.onChange(); load(); }).catch(function (e) { showErr(err, e.message); go.disabled = false; });
            };
            return c;
        }
        host._reload = load; load();
        return host;
    }

    window.PartialEscrow = {
        configure: function (c) { cfg = Object.assign(cfg, c); },
        form: form, status: status, queue: queue, lightbox: lightbox, calc: calc, toCents: toCents, fmtCents: fmtCents, REASONS: REASONS,
        /** Xaridor tugmasi: «⚠️ Qisman qabul qilish / Muammo bor» */
        button: function (onClick) { var b = el('button', 'pe-btn pe-btn-gold pe-btn-wide'); b.type = 'button'; b.dataset.pe = 'open'; b.appendChild(el('span', '', '⚠️ ' + T('Qisman qabul qilish / Muammo bor'))); b.onclick = onClick; return b; }
    };

    var lastSent = null;
    function syncLanguage() {
        var tok = cfg.getToken && cfg.getToken(); var lang = (window.I18N && window.I18N.lang) || 'uz';
        if (!tok || !cfg.apiBase || lastSent === lang + tok.slice(-8)) return;
        lastSent = lang + tok.slice(-8);
        api('PATCH', '/profile/language', { lang: lang }).catch(function () { lastSent = null; });
    }
    window.PartialEscrow.syncLanguage = syncLanguage;
    document.addEventListener('i18n:change', syncLanguage);
    document.addEventListener('auth:change', function () { setTimeout(syncLanguage, 400); });
    // Asosiy sayt: backend manzili va token app.js dan olinadi; kabinetda moderator (admin/dispetcher) tabi
    try {
        if (typeof API_URL !== 'undefined' && typeof storageGet === 'function') cfg = Object.assign(cfg, { apiBase: API_URL, getToken: function () { return storageGet(TOKEN_KEY); }, t: window.T });
        if (typeof LOCAL_TABS !== 'undefined' && typeof dashContent !== 'undefined' && typeof sectionTitle === 'function') {
            Object.assign(LOCAL_TABS, { pdisputes: function () {
                dashRenderId++;
                dashContent.replaceChildren(sectionTitle(T('Qisman qabul nizolari'), T("Foto-dalil va hisob-kitobni ko'rib, yakuniy foizni tasdiqlang")), window.PartialEscrow.queue());
            } });
        }
    } catch (e) { /* tg-app: kabinet yo'q */ }

})();
