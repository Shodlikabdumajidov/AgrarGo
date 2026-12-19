/* AgrarGo OTP: 6 (yoki 4–8) katakli kod kiritish. Asosiy sayt (index.html) va Telegram Mini App (tg-app.html) uchun umumiy.
 * Uslub: css/otp.css. Holatlar row.dataset.state: idle | error | success.
 *   var otp = AgrarOtp.mount(rowEl, { length: 6, label: function (k) {...}, stamp: 'TASDIQLANDI', onChange: fn(code), onComplete: fn(code) });
 *   otp.value() · otp.clear(focus) · otp.focus() · otp.boxes()
 *   otp.fail({ clear: true })  → domino qulashi + qizil holat; animatsiya tugagach Promise hal bo'ladi (clear:false: raqamlar qoladi)
 *   otp.pass()                 → yashil to'lqin + "✓ TASDIQLANDI" shtampi; to'lqin tugagach Promise hal bo'ladi
 * Telegram Mini App ichida Telegram.WebApp.HapticFeedback ishlatiladi (selectionChanged / notificationOccurred). */
(function () {
    'use strict';

    function buzz(kind) {
        var tg = window.Telegram && window.Telegram.WebApp, h = tg && tg.HapticFeedback;
        if (!h) return;
        try { if (kind === 'tick') h.selectionChanged(); else h.notificationOccurred(kind); } catch (e) { /* eski versiya */ }
    }
    function reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

    var CHECK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

    function mount(row, opts) {
        opts = opts || {};
        row.classList.add('otp-row');
        row.dataset.state = 'idle';
        var length = opts.length || 6, stamp = null, runId = 0;

        function boxes() { return Array.prototype.slice.call(row.querySelectorAll('.otp-box')); }
        function value() { return boxes().map(function (b) { return b.value; }).join(''); }
        function sync() {
            var all = boxes();
            all.forEach(function (b) { b.classList.toggle('filled', !!b.value); });
            var v = value();
            if (opts.onChange) opts.onChange(v);
            return v;
        }
        function build(n) {
            length = n || length;
            row.replaceChildren();
            for (var k = 0; k < length; k++) {
                var b = document.createElement('input');
                b.type = 'text'; b.className = 'otp-box'; b.inputMode = 'numeric'; b.maxLength = 1; b.pattern = '[0-9]*';
                b.autocomplete = k === 0 ? 'one-time-code' : 'off';
                b.setAttribute('aria-label', opts.label ? opts.label(k) : String(k + 1));
                b.dataset.i = String(k);
                b.style.setProperty('--i', String(k));
                row.appendChild(b);
            }
        }
        function reset() {
            runId++;
            if (stamp) { stamp.remove(); stamp = null; }
            row.dataset.state = 'idle';
        }
        function clear(focus) {
            reset();
            boxes().forEach(function (b) { b.value = ''; b.classList.remove('filled'); });
            if (opts.onChange) opts.onChange('');
            if (focus !== false) { var f = boxes()[0]; if (f) f.focus(); }
        }
        function fill(from, digits) {
            var all = boxes();
            for (var k = 0; k < digits.length && from + k < all.length; k++) all[from + k].value = digits[k];
            var next = all[Math.min(from + digits.length, all.length - 1)];
            if (next) next.focus();
            buzz('tick');
            if (sync().length === all.length && opts.onComplete) { var code = value(); setTimeout(function () { opts.onComplete(code); }, 120); }
        }

        row.addEventListener('input', function (e) {
            var box = e.target; if (!box.classList.contains('otp-box')) return;
            if (row.dataset.state !== 'idle') reset();
            var k = Number(box.dataset.i), digits = box.value.replace(/\D/g, '');
            box.value = '';
            if (digits) fill(k, digits.slice(0, boxes().length - k)); else sync();
        });
        row.addEventListener('keydown', function (e) {
            var all = boxes(), k = Number(e.target.dataset.i);
            if (e.key === 'Backspace' && !e.target.value && k > 0) { all[k - 1].value = ''; all[k - 1].focus(); sync(); e.preventDefault(); }
            else if (e.key === 'ArrowLeft' && k > 0) { all[k - 1].focus(); e.preventDefault(); }
            else if (e.key === 'ArrowRight' && k < all.length - 1) { all[k + 1].focus(); e.preventDefault(); }
        });
        row.addEventListener('paste', function (e) {
            e.preventDefault();
            var text = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\D/g, '');
            if (text) fill(0, text.slice(0, boxes().length));
        });
        // Faol katakdan keyingi bo'sh katakka o'tish: foydalanuvchi o'rtadagi katakni bosib adashmasin
        row.addEventListener('focusin', function (e) {
            var all = boxes(), first = all.findIndex(function (b) { return !b.value; });
            if (first > -1 && e.target.classList.contains('otp-box') && Number(e.target.dataset.i) > first && !e.target.value) all[first].focus();
        });

        function fail(o) {
            o = o || {};
            var id = ++runId, n = boxes().length;
            if (stamp) { stamp.remove(); stamp = null; }
            row.dataset.state = 'error';
            buzz('error');
            return wait(reduced() ? 350 : 520 + n * 60).then(function () {
                if (id !== runId) return;
                if (o.clear === false) { row.dataset.state = 'idle'; return; }
                clear(true);
            });
        }
        function pass() {
            var id = ++runId, n = boxes().length;
            row.dataset.state = 'success';
            buzz('success');
            if (stamp) stamp.remove();
            stamp = document.createElement('div');
            stamp.className = 'otp-stamp'; stamp.setAttribute('role', 'status');
            stamp.innerHTML = CHECK;
            var t = document.createElement('span'); t.textContent = opts.stamp || 'OK'; stamp.appendChild(t);
            row.appendChild(stamp);
            return wait(reduced() ? 400 : n * 70 + 1100).then(function () { return id === runId; });
        }

        build(length);
        return { build: build, boxes: boxes, value: value, clear: clear, focus: function () { var f = boxes()[0]; if (f) f.focus(); }, fail: fail, pass: pass, reset: reset, setStamp: function (s) { opts.stamp = s; } };
    }

    window.AgrarOtp = { mount: mount };
})();
