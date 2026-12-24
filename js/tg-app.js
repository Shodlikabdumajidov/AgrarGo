/* ===== AgrarGo — Telegram Mini App (/tg-app) =====
 * Mobile-first, Soft Claymorphism, O'zbek tili standarti (UZ / RU / EN). window.Telegram.WebApp: ready(), expand(), MainButton, BackButton, initData.
 * Avtorizatsiya: POST /telegram/webapp/auth { initData } (server HMAC-SHA256 imzoni tekshiradi) → JWT. Telegram tashqarisida — telefon/parol bilan kirish.
 * 4 bo'lim: Bozor · Yuklar (haydovchi: bidding + Live-Location) · Bitimlar (jonli xarita + PIN/Escrow) · Kabinet (balans, reyting, narxlar, til).
 */
(function () {
    'use strict';

    // Production backend (asosiy sayt bilan bir xil). Faqat localhost'da window.AGRARGO_API bilan almashtiriladi: boshqa manzilga initData yuborish xavfi yo'q.
    var API = (['localhost', '127.0.0.1'].indexOf(location.hostname) !== -1 && window.AGRARGO_API) || 'https://agrargo-backend.onrender.com';
    var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
    var T = window.T || function (k) { var a = Array.prototype.slice.call(arguments, 1); return String(k).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); };
    var S = { token: null, user: null, tab: 'market', maps: [], backStack: [], mainHandler: null, gps: { watch: null, shipmentId: null, last: 0 }, market: { q: '', cat: '', items: null }, loadsTimer: null };
    var $ = function (id) { return document.getElementById(id); };
    if (window.FarmerEase) window.FarmerEase.configure({ apiBase: API, t: T, source: 'tg', getToken: function () { return S.token; } });
    if (window.DealFlow) window.DealFlow.configure({ apiBase: API, t: T, getToken: function () { return S.token; }, toast: function (m) { toast(m); } });
    if (window.Batches) window.Batches.configure({ apiBase: API, t: T, getToken: function () { return S.token; }, toast: function (m) { toast(m); }, needLogin: function () { toast(T("Partiyaga qo'shilish uchun fermer sifatida kiring")); } });
    if (window.ManualPay) window.ManualPay.configure({ apiBase: API, getToken: function () { return S.token; }, t: T });
    if (window.PartialEscrow) window.PartialEscrow.configure({ apiBase: API, getToken: function () { return S.token; }, t: T });
    if (window.Metrology) window.Metrology.configure({ apiBase: API, t: T, openModal: function (title, sub, node) { openSheet(function (card, close) { card.appendChild(el('h3', '', title)); card.appendChild(el('p', 'tg-muted', sub)); card.appendChild(node); var ok = el('button', 'tg-btn tg-btn-block', T('Yopish')); ok.type = 'button'; ok.style.marginTop = '.8rem'; ok.onclick = close; card.appendChild(ok); }); } });
    var phCfg = { apiBase: API, getToken: function () { return S.token; }, t: T, toast: function (m) { toast(m); }, openModal: function (title, sub, node) { openSheet(function (card, close) { card.appendChild(el('h3', '', title)); card.appendChild(el('p', 'tg-muted', sub)); card.appendChild(node); var ok = el('button', 'tg-btn tg-btn-block', T('Yopish')); ok.type = 'button'; ok.style.marginTop = '.8rem'; ok.onclick = close; card.appendChild(ok); }); } };
    if (window.PreHarvest) window.PreHarvest.configure(phCfg);
    if (window.RegionalAgent) window.RegionalAgent.configure({ apiBase: API, getToken: function () { return S.token; }, t: T });

    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }
    function svg(path, extra) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.innerHTML = path; if (extra) s.setAttribute('class', extra); return s; }
    var ICON = {
        market: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
        truck: '<path d="M2 6h11v10H2z"/><path d="M13 9h4l3 3v4h-7z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
        pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
        user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
        plus: '<path d="M12 5v14M5 12h14"/>', camera: '<path d="M4 8h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>', leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c3-5 6-8 11-10"/>',
        shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>', nav: '<path d="M12 3l7 18-7-4-7 4z"/>'
    };

    // ---------- Umumiy yordamchilar ----------
    function lang() { return (window.I18N && I18N.lang) || 'uz'; }
    function money(n) { return Number(n || 0).toLocaleString('ru-RU') + " " + T("so'm"); }
    function kg(n) { return Number(n || 0).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' kg'; }
    function errMsg(e) { return (e && e.messages && e.messages[0]) || (e && e.message) || T('Xatolik yuz berdi'); }
    var toastTimer = null;
    function toast(msg) { var t = $('tg-toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3200); if (tg && tg.HapticFeedback) { try { tg.HapticFeedback.notificationOccurred('success'); } catch (e) { /* */ } } }
    function haptic(kind) { if (tg && tg.HapticFeedback) { try { tg.HapticFeedback.notificationOccurred(kind); } catch (e) { /* */ } } }

    async function api(method, path, body, opts) {
        opts = opts || {};
        var headers = {}; if (body !== undefined && !opts.form) headers['Content-Type'] = 'application/json';
        if (S.token && !opts.anon) headers.Authorization = 'Bearer ' + S.token;
        var res;
        try { res = await fetch(API + path, { method: method, headers: headers, body: body === undefined ? undefined : opts.form ? body : JSON.stringify(body) }); }
        catch (e) { throw { status: 0, messages: [T("Serverga ulanib bo'lmadi. Internetni tekshiring.")] }; }
        var data = null; try { data = await res.json(); } catch (e) { /* bo'sh javob */ }
        if (!res.ok) {
            if (res.status === 401 && S.token && !opts.anon) { sessionStorage.removeItem('tg_token'); S.token = null; }
            var m = data && data.message; throw { status: res.status, messages: Array.isArray(m) ? m : m ? [m] : [T('Xatolik yuz berdi')] };
        }
        return data;
    }

    // ---------- Telegram: MainButton / BackButton ----------
    var Main = {
        set: function (text, fn, opt) {
            opt = opt || {};
            this.clear();
            S.mainHandler = fn;
            if (tg && tg.MainButton) {
                try { tg.MainButton.setParams({ text: text, color: '#0B7A0A', text_color: '#ffffff', is_visible: true, is_active: !opt.disabled }); tg.MainButton.onClick(fn); } catch (e) { /* eski versiya */ }
            }
            var b = $('tg-main-btn'); b.textContent = text; b.disabled = !!opt.disabled; b.onclick = fn;
            $('tg-main').hidden = !!(tg && tg.MainButton && tg.MainButton.isVisible);
            if (!(tg && tg.MainButton)) $('tg-main').hidden = false;
        },
        clear: function () {
            if (tg && tg.MainButton) { try { if (S.mainHandler) tg.MainButton.offClick(S.mainHandler); tg.MainButton.hide(); } catch (e) { /* */ } }
            S.mainHandler = null; $('tg-main').hidden = true; $('tg-main-btn').onclick = null;
        },
        progress: function (on) { if (tg && tg.MainButton) { try { on ? tg.MainButton.showProgress() : tg.MainButton.hideProgress(); } catch (e) { /* */ } } $('tg-main-btn').disabled = !!on; }
    };
    function syncBack() {
        var show = S.backStack.length > 0;
        $('tg-back').hidden = !show;
        if (tg && tg.BackButton) { try { show ? tg.BackButton.show() : tg.BackButton.hide(); } catch (e) { /* */ } }
    }
    function pushBack(fn) { S.backStack.push(fn); syncBack(); }
    function popBack() { var fn = S.backStack.pop(); syncBack(); if (fn) fn(); }
    $('tg-back').addEventListener('click', popBack);
    if (tg && tg.BackButton) { try { tg.BackButton.onClick(popBack); } catch (e) { /* */ } }

    // ---------- Pastki oyna (sheet) ----------
    function openSheet(build, onClose) {
        var card = $('tg-sheet-card'); card.replaceChildren();
        var close = function () { $('tg-sheet').hidden = true; Main.clear(); if (onClose) onClose(); };
        build(card, function () { var i = S.backStack.indexOf(closeBack); if (i !== -1) S.backStack.splice(i, 1); syncBack(); close(); });
        function closeBack() { close(); }
        pushBack(closeBack);
        $('tg-sheet').hidden = false;
        $('tg-sheet').querySelector('[data-close]').onclick = function () { var i = S.backStack.indexOf(closeBack); if (i !== -1) S.backStack.splice(i, 1); syncBack(); close(); };
    }

    // ---------- Kirish ----------
    function fieldLabel(text, input) { var l = el('label', 'tg-label'); l.appendChild(el('span', '', text)); l.appendChild(input); return l; }
    function input(type, ph, extra) { var i = el('input', 'tg-input'); i.type = type; if (ph) i.placeholder = ph; if (extra) Object.keys(extra).forEach(function (k) { i[k] = extra[k]; }); return i; }

    function showLogin(note, phone) {
        S.backStack.length = 0; syncBack(); clearInterval(S.otpTimer);
        S.user = null; $('tg-tabs').hidden = true; $('tg-who').hidden = true; Main.clear(); stopMaps();
        var v = $('tg-view'); v.replaceChildren();
        var box = el('div', 'tg-login');
        var hero = el('div', 'tg-hero'); hero.appendChild(el('h2', '', T('AgrarGo ilovasiga kirish'))); hero.appendChild(el('p', 'tg-muted', note || T('Telefon raqam va parol bilan kiring')));
        box.appendChild(hero);
        var card = el('form', 'tg-card tg-col'); card.id = 'tg-login-form'; card.noValidate = true;
        var ph = input('tel', '+998901234567', { autocomplete: 'tel', inputMode: 'tel', id: 'tg-phone', value: phone || '+998' }); var pw = input('password', '••••••••', { autocomplete: 'current-password', id: 'tg-pass' });
        var msg = el('p', 'tg-muted'); msg.id = 'tg-login-msg'; msg.setAttribute('role', 'alert');
        var go = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Kirish')); go.type = 'submit'; go.id = 'tg-login-go';
        card.appendChild(fieldLabel(T('Telefon raqam'), ph)); card.appendChild(fieldLabel(T('Parol'), pw)); card.appendChild(msg); card.appendChild(go);
        var fg = el('button', 'tg-link', T('Parolni unutdingizmi?')); fg.type = 'button'; fg.onclick = function () { showForgot(ph.value); }; card.appendChild(fg);
        var sms = el('button', 'tg-btn tg-btn-block', T('SMS kod bilan kirish')); sms.type = 'button'; sms.id = 'tg-sms-login'; sms.onclick = function () { showForgot(ph.value, 'login'); }; card.appendChild(sms);
        card.addEventListener('submit', async function (e) {
            e.preventDefault(); go.disabled = true; msg.textContent = '';
            try { var r = await api('POST', '/auth/login', { phone: ph.value.trim(), password: pw.value }, { anon: true }); S.token = r.accessToken; sessionStorage.setItem('tg_token', S.token); S.user = r.user; enter(); }
            catch (err) { msg.textContent = errMsg(err); haptic('error'); }
            go.disabled = false;
        });
        box.appendChild(card); v.appendChild(box);
        if (tg) { var hint = el('p', 'tg-muted', T("Akkauntni Telegram'ga ulash uchun botda /start bosing.")); hint.style.textAlign = 'center'; box.appendChild(hint); }
    }

    // ---------- Parolni tiklash: Telegram/SMS kodi (6 katak, js/otp.js + css/otp.css) ----------
    function normPhone(v) { var d = String(v || '').replace(/\D/g, ''); if (d.length === 9) d = '998' + d; return d ? '+' + d : ''; }
    function maskPhone(p) { return String(p).replace(/^(\+998)(\d{2})\d{3}(\d{2})(\d{2})$/, '$1 $2 *** $3 $4'); }
    function mmss(sec) { return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
    function openBot(url) { if (tg && typeof tg.openTelegramLink === 'function' && /^https:\/\/t\.me\//.test(url)) { try { tg.openTelegramLink(url); return; } catch (e) { /* */ } } window.open(url, '_blank', 'noopener'); }
    /** Kirishdan oldingi ekran qobig'i: sarlavha + pastki panellarsiz; Orqaga tugmasi (Telegram BackButton ham) parent'ga qaytaradi */
    function authScreen(title, sub, parent) {
        S.user = null; $('tg-tabs').hidden = true; $('tg-who').hidden = true; Main.clear(); stopMaps(); clearInterval(S.otpTimer);
        S.backStack.length = 0; if (parent) pushBack(parent); else syncBack();
        var v = $('tg-view'); v.replaceChildren(); var box = el('div', 'tg-login');
        var hero = el('div', 'tg-hero'); hero.appendChild(el('h2', '', title)); if (sub) hero.appendChild(el('p', 'tg-muted', sub)); box.appendChild(hero); v.appendChild(box);
        window.scrollTo(0, 0); return box;
    }

    function showForgot(prefill, mode) {
        var sms = mode === 'login';
        var box = authScreen(sms ? T('SMS kod bilan kirish') : T('Parolni tiklash'), sms ? T('Telefon raqamingizni kiriting: parolsiz kirish uchun kod yuboramiz.') : T('Telefon raqamingizga tasdiqlash kodi yuboramiz.'), function () { showLogin(null, prefill); });
        var card = el('form', 'tg-card tg-col'); card.noValidate = true;
        var ph = input('tel', '+998901234567', { autocomplete: 'tel', inputMode: 'tel', id: 'tg-forgot-phone', value: prefill || '+998' });
        var msg = el('p', 'tg-muted'); msg.setAttribute('role', 'alert');
        var go = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Kod yuborish')); go.type = 'submit';
        card.appendChild(fieldLabel(T('Telefon raqam'), ph)); card.appendChild(msg); card.appendChild(go);
        card.addEventListener('submit', async function (e) {
            e.preventDefault(); msg.textContent = '';
            var phone = normPhone(ph.value);
            if (!/^\+998\d{9}$/.test(phone)) { msg.textContent = T('Telefon raqamni +998XXXXXXXXX formatida kiriting'); haptic('error'); return; }
            go.disabled = true;
            try { var d = sms ? await api('POST', '/auth/otp/login/send', { phone: phone }, { anon: true }) : await api('POST', '/auth/send-otp', { phone: phone, purpose: 'RESET' }, { anon: true }); showOtp(phone, d, mode); return; }
            catch (err) { msg.textContent = errMsg(err); haptic('error'); }
            go.disabled = false;
        });
        box.appendChild(card); setTimeout(function () { ph.focus(); }, 60);
    }

    function showOtp(phone, d, mode) {
        var sms = mode === 'login';
        var len = d.otpLength || 6, viaTg = d.delivery === 'telegram' || d.delivery === 'telegram_link' || d.channel === 'telegram';
        var hint = viaTg ? T('{0} raqami uchun Telegram botdan olgan {1} xonali kodni kiriting.', maskPhone(phone), len) : T('{0} raqamiga yuborilgan {1} xonali kodni kiriting.', maskPhone(phone), len);
        var box = authScreen(T('Kodni tasdiqlang'), hint, function () { showForgot(phone, mode); });
        var card = el('form', 'tg-card tg-col tg-otp'); card.noValidate = true;
        if (d.devCode) card.appendChild(el('p', 'tg-chip tg-chip-gold', T('Simulyatsiya: SMS kodi {0}', d.devCode)));
        if (d.botUrl) { var bot = el('button', 'tg-btn tg-btn-block', T('Telegram botdan kod olish')); bot.type = 'button'; bot.onclick = function () { openBot(d.botUrl); }; card.appendChild(bot); }
        if (viaTg) card.appendChild(el('p', 'tg-muted', d.delivery === 'telegram_link' ? T("Botda «Start» bosing, so'ng «Raqamni yuborish» tugmasi bilan raqamingizni tasdiqlang: kod shu chatga keladi.") : d.delivery === 'telegram' ? T('Kod Telegram botga yuborildi. Telegramni oching va kodni shu yerga kiriting.') : T("Kod Telegram botga yuboriladi (akkauntingiz botga ulangan bo'lishi kerak).")));
        var row = el('div'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', T('Tasdiqlash kodi'));
        var msg = el('p', 'tg-muted tg-otp-msg'); msg.setAttribute('role', 'alert');
        var go = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Tasdiqlash')); go.type = 'submit';
        var re = el('button', 'tg-btn tg-btn-block', ''); re.type = 'button'; re.disabled = true;
        card.appendChild(row); card.appendChild(msg); card.appendChild(go); card.appendChild(re); box.appendChild(card);
        var busy = false;
        var otp = window.AgrarOtp.mount(row, { length: len, label: function (k) { return T('{0}-raqam', k + 1); }, stamp: T('Tasdiqlandi'), onChange: function () { msg.textContent = ''; }, onComplete: function () { verify(); } });
        function timer(sec) {
            var until = Date.now() + sec * 1000; clearInterval(S.otpTimer);
            function tick() { var left = Math.max(0, Math.ceil((until - Date.now()) / 1000)); if (!card.isConnected) return clearInterval(S.otpTimer); re.disabled = left > 0; re.textContent = left > 0 ? T('Kodni qayta yuborish: {0}', mmss(left)) : T('Kodni qayta yuborish'); if (!left) clearInterval(S.otpTimer); }
            tick(); S.otpTimer = setInterval(tick, 1000);
        }
        timer(d.resendAfterSeconds || 60);
        async function verify() {
            if (busy) return;
            var code = otp.value();
            if (code.length !== len) { msg.textContent = T("Kodni to'liq kiriting ({0} ta raqam).", len); otp.fail({ clear: false }); return; }
            busy = true; go.disabled = true; msg.textContent = '';
            try {
                if (sms) { var lr = await api('POST', '/auth/otp/login', { phone: phone, code: code }, { anon: true }); await otp.pass(); S.token = lr.accessToken; sessionStorage.setItem('tg_token', S.token); S.user = lr.user; enter(); return; }
                var r = await api('POST', '/auth/verify-otp', { phone: phone, code: code, purpose: 'RESET' }, { anon: true });
                await otp.pass(); showNewPass(phone, r.resetToken); return;
            } catch (err) { msg.textContent = errMsg(err); otp.fail(); }
            busy = false; go.disabled = false;
        }
        card.addEventListener('submit', function (e) { e.preventDefault(); verify(); });
        re.onclick = async function () {
            re.disabled = true; msg.textContent = '';
            try { var nd = sms ? await api('POST', '/auth/otp/login/send', { phone: phone }, { anon: true }) : await api('POST', '/auth/send-otp', { phone: phone, purpose: 'RESET' }, { anon: true }); timer(nd.resendAfterSeconds || 60); otp.clear(true); toast(nd.message || T('Kod qayta yuborildi')); }
            catch (err) { msg.textContent = errMsg(err); haptic('error'); timer(5); }
        };
        setTimeout(function () { otp.focus(); }, 80);
    }

    function showNewPass(phone, token) {
        var box = authScreen(T("Yangi parol o'rnating"), T('Kod tasdiqlandi. Endi yangi parol tanlang.'), function () { showLogin(null, phone); });
        var card = el('form', 'tg-card tg-col'); card.noValidate = true;
        var p1 = input('password', T('Kamida 8 ta belgi'), { autocomplete: 'new-password', id: 'tg-np1' }), p2 = input('password', T('Yana bir bor kiriting'), { autocomplete: 'new-password', id: 'tg-np2' });
        var msg = el('p', 'tg-muted'); msg.setAttribute('role', 'alert');
        var go = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Parolni yangilash')); go.type = 'submit';
        card.appendChild(fieldLabel(T('Yangi parol'), p1)); card.appendChild(fieldLabel(T('Yangi parolni takrorlang'), p2)); card.appendChild(msg); card.appendChild(go);
        card.addEventListener('submit', async function (e) {
            e.preventDefault(); msg.textContent = '';
            if (p1.value !== p2.value) { msg.textContent = T('Parollar mos kelmadi'); haptic('error'); return; }
            go.disabled = true;
            try { await api('POST', '/auth/reset-password', { resetToken: token, newPassword: p1.value }, { anon: true }); haptic('success'); showLogin(T('Parol yangilandi. Yangi parol bilan kiring.'), phone); return; }
            catch (err) { msg.textContent = errMsg(err); haptic('error'); }
            go.disabled = false;
        });
        box.appendChild(card); setTimeout(function () { p1.focus(); }, 60);
    }

    /** initData imzolangan, lekin Telegram akkaunti AgrarGo'ga ulanmagan */
    function showUnlinked(info) {
        S.user = null; $('tg-tabs').hidden = true; Main.clear();
        var v = $('tg-view'); v.replaceChildren();
        var box = el('div', 'tg-login');
        var hero = el('div', 'tg-hero'); hero.appendChild(el('h2', '', T('Akkaunt ulanmagan'))); hero.appendChild(el('p', 'tg-muted', T("Salom{0}! Telegram'ni AgrarGo akkauntingizga ulash uchun telefon raqamingizni ulashing.", info && info.firstName ? ', ' + info.firstName : '')));
        box.appendChild(hero);
        var card = el('div', 'tg-card tg-col');
        var ol = el('ol', 'tg-steps'); [T("«Telefon raqamni ulashish» tugmasini bosing"), T("Raqam AgrarGo'da ro'yxatdan o'tgan bo'lishi kerak"), T('Ulangach ilova avtomatik ochiladi')].forEach(function (s) { ol.appendChild(el('li', '', s)); });
        card.appendChild(ol); box.appendChild(card);
        var share = function () {
            var done = false;
            var poll = setInterval(async function () { if (done) return clearInterval(poll); try { var r = await authInit(); if (r && r.linked) { done = true; clearInterval(poll); } } catch (e) { /* */ } }, 3000);
            setTimeout(function () { clearInterval(poll); }, 120000);
            if (tg && typeof tg.requestContact === 'function') { try { tg.requestContact(function () { /* bot ulaydi; poll tekshiradi */ }); return; } catch (e) { /* */ } }
            toast(T("Botga qayting va /start ni bosing"));
        };
        Main.set(T('📱 Telefon raqamni ulashish'), share);
        var alt = el('button', 'tg-btn tg-btn-block', T('Parol bilan kirish')); alt.type = 'button'; alt.onclick = function () { showLogin(); };
        box.appendChild(alt); v.appendChild(box);
    }

    async function authInit() {
        var r = await api('POST', '/telegram/webapp/auth', { initData: tg.initData }, { anon: true });
        if (r.linked) { S.token = r.accessToken; sessionStorage.setItem('tg_token', S.token); S.user = r.user; enter(); }
        return r;
    }

    // ---------- Kirgandan keyin ----------
    var TABS = [['market', 'market', 'Bozor'], ['add', 'plus', "E'lon"], ['orders', 'pin', 'Buyurtmalar'], ['logistics', 'truck', 'Logistika'], ['me', 'user', 'Profil']];
    var TAB_ALIAS = { deals: 'orders', loads: 'logistics', profile: 'me' }; // eski nomlar va bot tugmalari (#market, #add, #orders)
    function tabFromHash() { var h = String(location.hash || '').replace(/^#/, '').split('/')[0]; h = TAB_ALIAS[h] || h; return TABS.some(function (t) { return t[0] === h; }) ? h : null; }
    function enter() {
        var u = S.user;
        if (window.Legal) { window.Legal.setApi(function (m, p, b) { return api(m, p, b); }); window.Legal.ensureAccepted(u, 'LOGIN'); } $('tg-who').hidden = false; paintWho();
        var nav = $('tg-tabs'); nav.replaceChildren();
        TABS.forEach(function (t) {
            var b = el('button', 'tg-tab'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = t[0]; b.id = 'tab-' + t[0];
            b.appendChild(svg(ICON[t[1]])); b.appendChild(el('span', '', T(t[2]))); b.onclick = function () { go(t[0]); }; nav.appendChild(b);
        });
        nav.hidden = false;
        go(tabFromHash() || TAB_ALIAS[sessionStorage.getItem('tg_tab')] || sessionStorage.getItem('tg_tab') || 'market');
        openPassportFromHash();
        if (window.PartialEscrow) window.PartialEscrow.syncLanguage();
    }
    /** Header: 40x40 ixcham avatar tugma — rolning bosh harfi; bosilsa Kabinet ochiladi, to'liq ism aria-label da */
    function paintWho() {
        var b = $('tg-who'), u = S.user; if (!b || !u) return;
        var rl = T(roleLabel(u.role)); b.textContent = (Array.from(String(rl).trim())[0] || '?').toUpperCase();
        b.setAttribute('aria-label', u.fullName + ' · ' + rl); b.title = u.fullName + ' · ' + rl; b.onclick = function () { go('me'); };
    }
    function roleLabel(r) { return { FARMER: 'Fermer', DRIVER: 'Haydovchi', MARKET: 'Market', ADMIN: 'Admin', DISPATCHER: 'Dispetcher', CONSUMER: 'Xaridor', AGRO_SUPPLIER: 'Sotuvchi' }[r] || r; }

    function stopMaps() { S.maps.forEach(function (m) { try { m.destroy(); } catch (e) { /* */ } }); S.maps = []; clearInterval(S.loadsTimer); }
    function go(tab) {
        if (!S.user) return;
        tab = TAB_ALIAS[tab] || tab; if (!TABS.some(function (t) { return t[0] === tab; })) tab = 'market';
        S.tab = tab; sessionStorage.setItem('tg_tab', tab);
        S.backStack.length = 0; syncBack(); stopMaps(); Main.clear(); $('tg-sheet').hidden = true;
        document.querySelectorAll('.tg-tab').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === tab)); });
        (function () { var nav = document.getElementById('tg-tabs'); if (nav) nav.style.setProperty('--i', String(Math.max(0, TABS.findIndex(function (t) { return t[0] === tab; })))); })();
        var v = $('tg-view'); v.replaceChildren(el('div', 'tg-skel'), el('div', 'tg-skel'));
        window.scrollTo(0, 0);
        ({ market: renderMarket, add: renderAdd, orders: renderOrders, logistics: renderLoads, me: renderMe })[tab]();
    }

    function head(title, sub) { var f = document.createDocumentFragment(); var h = el('div', 'tg-h'); h.appendChild(el('h2', '', title)); f.appendChild(h); if (sub) f.appendChild(el('p', 'tg-sub', sub)); return f; }
    function empty(text) { return el('div', 'tg-empty', text); }
    function failed(retry) { var d = el('div', 'tg-empty'); d.appendChild(el('p', '', T("Ma'lumotni yuklab bo'lmadi"))); var b = el('button', 'tg-btn', T('Qayta urinish')); b.type = 'button'; b.onclick = retry; d.appendChild(b); return d; }
    function chip(text, tone) { return el('span', 'tg-chip' + (tone ? ' tg-chip-' + tone : ''), text); }
    // ---------- Holat shtampi: OTP'dagi "✓ TASDIQLANDI" bilan bir xil mikro-animatsiya (scale 1.2 → 1, ~200ms; css: .tg-chip-stamp, .tg-stamp-flash) ----------
    var CHECK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
    /** Amal tugagach yangilangan ro'yxatda shu id'li kartochka holat chipi shtamp bilan almashadi */
    function markStamp(id) { S.stampId = String(id); }
    function statusChip(id, text, tone) {
        var c = chip(text, tone);
        if (S.stampId && String(id) === S.stampId) {
            S.stampId = null;
            var ico = svg(CHECK); ico.setAttribute('stroke-width', '3'); c.insertBefore(ico, c.firstChild);
            c.classList.add('tg-chip-stamp');
            if (tone && tone !== 'gold') { c.classList.remove('tg-chip-' + tone); c.classList.add('tg-chip-gold'); requestAnimationFrame(function () { requestAnimationFrame(function () { c.classList.remove('tg-chip-gold'); c.classList.add('tg-chip-' + tone); }); }); } // oltin → yashil
        }
        return c;
    }
    /** Ekran markazida qisqa shtamp (xarid, PIN, topshirish muvaffaqiyati) */
    function flashStamp(text) {
        var f = el('div', 'tg-stamp-flash'); f.setAttribute('role', 'status');
        var ico = svg(CHECK); ico.setAttribute('stroke-width', '3'); f.appendChild(ico); f.appendChild(el('span', '', text));
        document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1300);
    }
    var STATUS = { OPEN: ['Ochiq', 'gold'], LOADING: ['Yuklanmoqda', 'gold'], IN_TRANSIT: ["Yo'lda", 'green'], DELIVERED: ['Yetkazildi', 'green'], PARTIALLY_COMPLETED: ['Qisman qabul qilindi', 'gold'], CANCELLED: ['Bekor qilindi', 'red'] };

    // =========================================================
    // 1-TAB: BOZOR
    // =========================================================
    var CATS = [['', 'Barchasi'], ['Sabzavot', 'Sabzavot'], ['Meva', 'Meva'], ['Poliz', 'Poliz'], ['Don', 'Don']];

    // ---------- Bosh blok: personajlar karuseli ("Rolni tanlang") ----------
    var HERO = [
        { key: 'farmer', name: 'Fermer', img: 'images/showcase/farmer.webp', lead: "Hosilingizni to'g'ridan-to'g'ri", grad: 'xaridorga soting', sub: "Vositachisiz, o'z narxingizda soting: do'konlar e'loningizni darhol ko'radi, pul esa kafolatli to'lov bilan himoyalanadi.", cta: 'Hosilimni sotish',
          go: function () { if (S.user.role === 'FARMER') openPostSheet(); else go('market'); } },
        { key: 'driver', name: 'Haydovchi', img: 'images/showcase/driver.webp', lead: "Bo'sh yo'lingizni", grad: 'daromadga aylantiring', sub: "Yo'nalishingizdagi tayyor yuklarni toping, o'z narxingizni taklif qiling va yo'l haqini kafolatli oling.", cta: "Yuk topish / Haydovchi bo'lish",
          go: function () { go('logistics'); } },
        { key: 'market', name: 'Market egasi', img: 'images/showcase/market.webp', lead: 'Yangi hosilni fermerdan', grad: 'bevosita xarid qiling', sub: "Sifatli mahsulotni to'g'ri narxda toping, tasdiqlash kodi bilan qabul qiling — pulingiz yuk topshirilguncha kafolat hisobida xavfsiz.", cta: 'Xarid qilish',
          go: function () { var q = $('tg-q'); if (q) { q.scrollIntoView({ block: 'center' }); q.focus(); } } }
    ];
    var heroIdx = { v: -1 };
    function heroCard() {
        if (heroIdx.v < 0) heroIdx.v = Math.max(0, HERO.findIndex(function (r) { return (S.user.role === 'DRIVER' && r.key === 'driver') || (S.user.role === 'MARKET' && r.key === 'market') || (S.user.role === 'FARMER' && r.key === 'farmer'); }));
        var sec = el('section', 'tg-card tg-rh'); sec.id = 'tg-hero'; sec.setAttribute('aria-roledescription', 'carousel'); sec.setAttribute('aria-label', T('Rolni tanlang'));
        var cs = el('div', 'cs'); var stage = el('div', 'cs-stage'); var cards = [];
        HERO.forEach(function (r, i) {
            var c = el('div', 'cs-card'); c.dataset.i = String(i); c.setAttribute('role', 'button'); c.setAttribute('aria-label', T(r.name));
            var disc = el('i', 'cs-disc'); disc.setAttribute('aria-hidden', 'true'); c.appendChild(disc); var im = el('img', 'cs-img'); im.src = r.img; im.alt = ''; im.width = 900; im.height = 750; im.decoding = 'async'; im.draggable = false; c.appendChild(im);
            stage.appendChild(c); cards.push(c);
        });
        cs.appendChild(stage); sec.appendChild(cs);
        var title = el('h2', 'tg-rh-title'); title.id = 'tg-hero-title'; var sub = el('p', 'tg-rh-sub'); sub.id = 'tg-hero-sub';
        var act = el('div', 'tg-rh-actions'); var cta = el('button', 'tg-btn tg-btn-primary tg-btn-block'); cta.type = 'button'; cta.id = 'tg-hero-cta'; cta.appendChild(el('span')); cta.onclick = function () { HERO[heroIdx.v].go(); };
        var how = el('button', 'tg-btn tg-btn-ghost tg-btn-block', T('Tizim qanday ishlaydi?')); how.type = 'button'; how.id = 'tg-hero-how';
        how.onclick = function () { openSheet(function (card, close) { card.appendChild(el('h3', '', T('Tizim qanday ishlaydi?'))); card.appendChild(el('p', 'tg-muted', T("Pul Kafolat hisobida ushlab turiladi va yuk yetkazilgach PIN-kod bilan fermerga o'tadi."))); var ok = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Yopish')); ok.type = 'button'; ok.onclick = close; ok.style.marginTop = '.8rem'; card.appendChild(ok); }); };
        var pr = el('button', 'tg-btn tg-btn-ghost tg-btn-block', '📈 ' + T('Bugungi bozor narxlari')); pr.type = 'button'; pr.id = 'tg-hero-prices'; pr.onclick = function () { if (window.TGMore) window.TGMore.show('prices'); };
        var ob = el('button', 'tg-btn tg-btn-ghost tg-btn-block', '🎧 ' + T("Telefon orqali e'lon berish")); ob.type = 'button'; ob.id = 'tg-hero-op'; ob.onclick = openOperatorSheet;
        var hp = el('button', 'tg-btn tg-btn-ghost tg-btn-block', '📞 ' + T("Yordam / Qo'ng'iroq qilish")); hp.type = 'button'; hp.id = 'tg-hero-help'; hp.onclick = function () { try { window.open('tel:+998781400909', '_self'); } catch (e) { location.href = 'tel:+998781400909'; } };
        var trust = el('p', 'tg-hero-trust'); trust.textContent = '🛡 ' + T('Pul yuk yetkazilgach sizning kartangizga yoki naqd holda omborda beriladi.'); var op = el('p', 'tg-hero-trust'); op.textContent = '🎧 ' + T('Savolingiz bormi? Operator yordam beradi.'); var free = el('p', 'tg-hero-trust tg-hero-free'); free.textContent = "✅ " + T("E'lon joylash — bepul");
        act.appendChild(cta); act.appendChild(pr); act.appendChild(how); act.appendChild(ob); act.appendChild(hp); act.appendChild(trust); act.appendChild(op); act.appendChild(free); var btw = el('div', 'bt-wrap tg-bt'); btw.id = 'tg-batches'; btw.hidden = true; if (window.Batches) window.Batches.mount(btw, { max: 3 }); sec.appendChild(title); sec.appendChild(sub); sec.appendChild(btw); sec.appendChild(act);
        function fit() { // sarlavha 24px va 2 qatordan oshmasin (uzun matnda 18px gacha kichrayadi)
            var fs = 24; title.style.fontSize = fs + 'px';
            while (fs > 18 && Math.round(title.scrollHeight / (fs * 1.25)) > 2) { fs -= 1; title.style.fontSize = fs + 'px'; }
        }
        function paint() {
            var n = HERO.length, r = HERO[heroIdx.v];
            cs.dataset.dir = heroIdx.prev != null && ((heroIdx.v < heroIdx.prev && !(heroIdx.prev === n - 1 && heroIdx.v === 0)) || (heroIdx.prev === 0 && heroIdx.v === n - 1)) ? 'back' : 'fwd'; cards.forEach(function (c, i) { var rel = (i - heroIdx.v + n) % n; c.classList.toggle('is-on', rel === 0); c.setAttribute('aria-current', String(rel === 0)); });
            cs.dataset.role = r.key; title.textContent = T(r.lead) + ' ' + T(r.grad); sub.textContent = T(r.sub); cta.firstChild.textContent = T(r.cta); if (sec.isConnected) fit();
        }
        function setRole(i) { i = ((i % HERO.length) + HERO.length) % HERO.length; if (i === heroIdx.v) return; heroIdx.prev = heroIdx.v; heroIdx.v = i; paint(); haptic('success'); }
        // Chap yarmi — oldingi, o'ng yarmi — keyingi; har 4 s da avto-almashish, bosish/surishda taymer noldan boshlanadi
        var paused = false, holdT = null; sec.addEventListener('touchstart', function () { paused = true; clearTimeout(holdT); }, { passive: true }); ['touchend', 'touchcancel'].forEach(function (ev) { sec.addEventListener(ev, function () { clearTimeout(holdT); holdT = setTimeout(function () { paused = false; }, 2500); }, { passive: true }); }); sec.addEventListener('mouseenter', function () { paused = true; }); sec.addEventListener('mouseleave', function () { paused = false; }); sec.addEventListener('focusin', function () { paused = true; }); sec.addEventListener('focusout', function () { paused = false; });
        var timer = null, reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        function restart() { clearInterval(timer); if (!reduce) timer = setInterval(function () { if (!sec.isConnected) { clearInterval(timer); return; } if (!document.hidden && !paused) setRole(heroIdx.v + 1); }, 9500); }
        function step(d) { setRole(heroIdx.v + d); restart(); }
        stage.addEventListener('click', function (e) { var r = stage.getBoundingClientRect(); step(e.clientX < r.left + r.width / 2 ? -1 : 1); });
        var tx = 0, ty = 0, track = false;
        stage.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; tx = t.clientX; ty = t.clientY; track = true; }, { passive: true });
        stage.addEventListener('touchend', function (e) { if (!track) return; track = false; var t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty; if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) step(dx < 0 ? 1 : -1); }, { passive: true });
        sec._paint = paint; sec._fit = fit; paint(); restart(); setTimeout(function () { if (sec.isConnected) fit(); }, 60); return sec;
    }
    async function renderMarket() {
        var v = $('tg-view'); v.replaceChildren();
        var h = el('div', 'tg-h'); h.appendChild(el('h2', '', T('Bozor')));
        if (S.user.role === 'FARMER') { var add = el('button', 'tg-btn tg-btn-gold', ''); add.type = 'button'; add.id = 'tg-add'; add.appendChild(svg(ICON.plus)); add.appendChild(el('span', '', T("E'lon joylash"))); add.onclick = openPostSheet; h.appendChild(add); }
        v.appendChild(h); v.appendChild(el('p', 'tg-sub', T("Yangi uzilgan meva-sabzavotlar: to'g'ridan-to'g'ri fermerdan"))); v.appendChild(heroCard());
        var sw = el('div', 'tg-search'); var q = input('search', T('Mahsulot yoki fermer nomi...'), { id: 'tg-q', value: S.market.q, maxLength: 80, autocomplete: 'off' }); sw.appendChild(q); v.appendChild(sw);
        var chips = el('div', 'tg-chips'); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', T('Kategoriya'));
        CATS.forEach(function (c) { var b = el('button', 'tg-fc', T(c[1])); b.type = 'button'; b.dataset.cat = c[0]; b.setAttribute('aria-pressed', String(S.market.cat === c[0])); b.onclick = function () { S.market.cat = c[0]; chips.querySelectorAll('.tg-fc').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.cat === c[0])); }); if (tg && tg.HapticFeedback) { try { tg.HapticFeedback.selectionChanged(); } catch (e) { /* */ } } try { b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (e) { /* */ } load(); }; chips.appendChild(b); });
        v.appendChild(chips);
        var list = el('div', 'tg-grid'); list.id = 'tg-list'; v.appendChild(list);
        if (window.TGAbout) v.appendChild(window.TGAbout.build({ api: api, openSheet: openSheet, toast: toast, haptic: haptic, role: S.user && S.user.role, region: S.user && ((S.user.farmer || S.user.driver || S.user.market || {}).region) }));
        var timer = null; q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { S.market.q = q.value.trim(); load(); }, 300); });
        async function load() {
            list.replaceChildren(el('div', 'tg-skel'), el('div', 'tg-skel'));
            try {
                var r = await api('GET', '/marketplace?limit=20&sort=newest' + (S.market.q ? '&q=' + encodeURIComponent(S.market.q) : '') + (S.market.cat ? '&category=' + encodeURIComponent(S.market.cat) : ''), undefined, { anon: true });
                S.market.items = r.items; paintList(list, r.items);
            } catch (e) { list.replaceChildren(failed(load)); }
        }
        load();
    }
    function productCard(p) {
        var c = el('article', 'tg-card tg-prod'); c.dataset.id = p.id;
        var ph = p.photos && p.photos[0], fig = el('div', 'tg-prod-fig');
        if (ph) { var img = el('img', 'tg-photo'); img.alt = p.name; img.loading = 'lazy'; img.decoding = 'async'; img.onload = function () { img.classList.add('is-in'); }; img.onerror = function () { img.replaceWith(photoPh(p)); }; img.src = /^https?:/.test(ph) ? ph : API + ph; if (img.complete && img.naturalWidth) img.classList.add('is-in'); fig.appendChild(img); } else fig.appendChild(photoPh(p));
        var su = window.FarmerEase ? window.FarmerEase.SaleUnit.describe(p) : null;
        fig.appendChild(el('span', 'tg-prod-price', su ? money(p.unitPrice) + '/' + window.FarmerEase.SaleUnit.unitName(su.key) : money(p.pricePerKg) + '/kg')); c.appendChild(fig);
        var b = el('div', 'tg-col tg-prod-body');
        b.appendChild(el('h3', 'tg-prod-name', p.name));
        b.appendChild(el('div', 'tg-muted', (p.farmer && (p.farmer.farmName || p.farmer.fullName) || '') + ' · ' + (p.farmer ? p.farmer.region : '')));
        if (p.agent && window.RegionalAgent) b.appendChild(window.RegionalAgent.badge(p.agent));
        if (window.Metrology) { var mtb = window.Metrology.badges(p); if (mtb) b.appendChild(mtb); }
        if (window.PreHarvest) { var phb = window.PreHarvest.badge(p); if (phb) b.appendChild(phb); }
        if (p.passportCode && window.Metrology) { var qrb = el('button', 'tg-btn tg-btn-block tg-qr', '▦ ' + T("QR-pasportni ko'rish")); qrb.type = 'button'; qrb.onclick = function () { window.Metrology.openPassport({ passportCode: p.passportCode, name: p.name }); }; b.appendChild(qrb); }
        if (su) b.appendChild(el('div', 'tg-muted', su.unitKg + ' · ' + money(p.pricePerKg) + '/kg'));
        var meta = el('div', 'tg-row'); meta.appendChild(chip(T('Mavjud') + ': ' + (su ? su.qty + ' (' + su.kg + ')' : kg(p.quantityKg)), 'green')); if (p.farmer && p.farmer.isVerified) meta.appendChild(chip(T('Tasdiqlangan'), 'gold')); b.appendChild(meta);
        if (S.user.role === 'MARKET') { var buy = el('button', 'tg-btn tg-btn-primary tg-btn-block', ''); buy.type = 'button'; buy.dataset.buy = p.id; buy.appendChild(svg(ICON.shield)); if (p.isPreHarvest && window.PreHarvest) buy.appendChild(window.PreHarvest.bookLabel(p)); else buy.appendChild(el('span', '', T('Sotib olish (Escrow)'))); buy.onclick = function () { openBuySheet(p); }; b.appendChild(buy); }
        if (window.Batches) { var prl = window.Batches.priceLines(p); if (prl) b.appendChild(prl); } // qadoq bo'yicha narxlar
        c.appendChild(b); return c;
    }
    function photoPh(p) { var d = el('div', 'tg-photo tg-photo-ph'); d.setAttribute('aria-hidden', 'true'); if (p && window.FarmerEase) { var a = window.FarmerEase.ProductArt.img(p, 'fe-art'); d.appendChild(a); d.style.padding = '0'; d.style.overflow = 'hidden'; } else d.appendChild(svg(ICON.leaf)); return d; }
    function paintList(list, items) { if (!items.length) return list.replaceChildren(empty(T("E'lonlar topilmadi"))); list.replaceChildren.apply(list, items.map(function (p, i) { var c = productCard(p); c.style.setProperty('--i', String(Math.min(i, 7))); return c; })); }

    function openBuySheet(p) {
        openSheet(function (card, close) {
            card.appendChild(el('h3', '', T('Sotib olish (Escrow)')));
            card.appendChild(el('div', 'tg-title', p.name)); card.appendChild(el('p', 'tg-muted', (function () { var d = window.FarmerEase && window.FarmerEase.SaleUnit.describe(p); return (d ? d.price + ' (' + d.unitKg + ') · ' : '') + money(p.pricePerKg) + '/kg · ' + T('Mavjud') + ': ' + (d ? d.qty + ' (' + d.kg + ')' : kg(p.quantityKg)); })()));
            var qty = input('number', '0', { id: 'tg-qty', inputMode: 'decimal', min: 1, max: Number(p.quantityKg), step: 'any' }); card.appendChild(fieldLabel(T('Miqdor (kg)'), qty));
            var sum = el('div', 'tg-card'); sum.style.marginTop = '.8rem'; var total = el('div', 'tg-price', '—'); sum.appendChild(el('div', 'tg-muted', T("Mahsulot summasi (yetkazish va xizmat haqi alohida hisoblanadi)"))); sum.appendChild(total); card.appendChild(sum);
            var kinds = (window.Batches ? window.Batches.KINDS : []).filter(function (k) { return Number(p[k[0]]) > 0; }), codes = { priceBagPerKg: 'BAG', priceCratePerKg: 'CRATE', priceStdCratePerKg: 'STANDARD_CRATE' }, kindSel = null;
            function unitPrice() { var f = kindSel && kinds.filter(function (k) { return codes[k[0]] === kindSel.value; })[0]; return f ? Number(p[f[0]]) : Number(p.pricePerKg); }
            if (kinds.length > 1) { kindSel = el('select', 'tg-input'); kinds.forEach(function (k) { var o = el('option', '', T(k[1]) + ' — ' + money(p[k[0]]) + '/kg'); o.value = codes[k[0]]; kindSel.appendChild(o); }); kindSel.addEventListener('change', function () { qty.dispatchEvent(new Event('input')); }); card.appendChild(fieldLabel(T('Qadoq turi'), kindSel)); }
            var info = el('p', 'tg-muted', T("Pul Kafolat hisobida ushlab turiladi va yuk yetkazilgach PIN-kod bilan fermerga o'tadi.")); card.appendChild(info);
            if (window.FarmerEase) {
                card.appendChild(window.FarmerEase.Beta.note());
                var sp = el('div'); sp.style.height = '5rem'; sp.setAttribute('aria-hidden', 'true'); card.appendChild(sp); // pastki tugma ostida qolmasin
                window.FarmerEase.Views.record(p.id); // bazada sanaladi (interfeysda ko'rsatilmaydi)
            }
            var fn = async function () {
                var n = Number(qty.value); if (!(n > 0) || n > Number(p.quantityKg)) { toast(T("Miqdorni to'g'ri kiriting")); return; }
                Main.progress(true);
                try { await api('POST', '/bookings', kindSel ? { productId: p.id, quantityKg: n, packagingKind: kindSel.value } : { productId: p.id, quantityKg: n }); haptic('success'); flashStamp(T('Tasdiqlandi')); toast(T("Buyurtma yuborildi. Fermer tasdiqlagach Bitimlar bo'limida Kafolat hisobiga to'laysiz.")); close(); }
                catch (e) { toast(errMsg(e)); haptic('error'); }
                Main.progress(false);
            };
            qty.addEventListener('input', function () { var n = Number(qty.value); total.textContent = n > 0 ? money(n * unitPrice()) : '—'; Main.set(T('Sotib olish (Escrow)'), fn, { disabled: !(n > 0) }); });
            Main.set(T('Sotib olish (Escrow)'), fn, { disabled: true });
            setTimeout(function () { qty.focus(); }, 60);
        });
    }

    function openOperatorSheet() {
        if (!window.FarmerEase) return;
        openSheet(function (card) {
            card.appendChild(el('h3', '', T("Telefon orqali e'lon berish")));
            card.appendChild(window.FarmerEase.operatorForm({ prefillPhone: S.user && S.user.phone }));
        });
    }
    function openPostSheet() {
        openSheet(function (card, close) {
            card.appendChild(el('h3', '', T("E'lon joylash")));
            postForm(card, function () { close(); renderMarket(); }, false);
        });
    }
    /** E'lon formasi (sheet ichida ham, «E'lon» tabida ham): Brutto − Tara = Netto avtomatik, 2 qatlamli sodda UX */
    function postForm(card, done, inline, prefill) {
        {
            var name = input('text', T('Masalan: Pomidor'), { id: 'tg-p-name', maxLength: 100 });
            var cat = el('select', 'tg-select'); cat.id = 'tg-p-cat'; CATS.slice(1).concat([['Boshqa', 'Boshqa']]).forEach(function (c) { var o = el('option', '', T(c[1])); o.value = c[0]; cat.appendChild(o); });
            var q = input('number', '1000', { id: 'tg-p-qty', inputMode: 'decimal', min: 1 }); var pr = input('number', '3000', { id: 'tg-p-price', inputMode: 'decimal', min: 1 });
            var photo = input('file', '', { id: 'tg-p-photo', accept: 'image/*', multiple: true }); photo.setAttribute('capture', 'environment');
            var prev = el('div', 'tg-muted', T('Rasm tanlanmagan'));
            photo.addEventListener('change', function () { prev.textContent = photo.files.length ? T('{0} ta rasm tanlandi', photo.files.length) : T('Rasm tanlanmagan'); });
            var cam = el('button', 'tg-btn tg-btn-block', ''); cam.type = 'button'; cam.appendChild(svg(ICON.camera)); cam.appendChild(el('span', '', T('Kameradan rasm olish'))); cam.onclick = function () { photo.click(); };
            var unit = el('select', 'tg-select'); unit.id = 'tg-p-unit';
            [['kg', 'kg'], ['yashik', T('yashik') + ' (≈15–20 kg)'], ['qop', T('qop') + ' (≈40–50 kg)']].forEach(function (u) { var o = el('option', '', u[1]); o.value = u[0]; unit.appendChild(o); });
            var uk = input('number', '20', { id: 'tg-p-unitkg', inputMode: 'decimal', min: 1, max: 2000, step: 'any' });
            var qLbl = fieldLabel(T('Miqdor (kg)'), q), prLbl = fieldLabel(T("Narx (so'm/kg)"), pr), ukLbl = fieldLabel('', uk); ukLbl.hidden = true;
            var boxed = function () { return window.FarmerEase && window.FarmerEase.SaleUnit.isBox(unit.value); };
            unit.addEventListener('change', function () {
                var b = boxed(), n = b ? T(unit.value) : '';
                qLbl.firstChild.textContent = b ? T('Soni ({0})', n) : T('Miqdor (kg)'); prLbl.firstChild.textContent = b ? T("Narx (so'm/{0})", n) : T("Narx (so'm/kg)");
                ukLbl.hidden = !b; if (b) { ukLbl.firstChild.textContent = T('1 {0} necha kg?', n); uk.value = window.FarmerEase.SaleUnit.defaultKg(unit.value); }
            });
            if (window.FarmerEase) { var opb = el('button', 'tg-btn tg-btn-block', '🎧 ' + T("Telefon orqali e'lon berish")); opb.type = 'button'; opb.onclick = openOperatorSheet; opb.style.marginBottom = '.6rem'; card.appendChild(opb); }
            [fieldLabel(T('Mahsulot nomi'), name), fieldLabel(T('Toifa'), cat), fieldLabel(T('Birlik'), unit), qLbl, ukLbl, prLbl].forEach(function (x) { x.style.marginBottom = '.6rem'; card.appendChild(x); });
            // Qadoq turi va qadoq bo'yicha narxlar (ixtiyoriy). QR-pasport faqat standart yashikda
            var pk = el('fieldset', 'tg-pack'); pk.id = 'tg-p-pack'; pk.appendChild(el('legend', 'tg-sec', T('Qadoq turi va narxi') + ' (' + T('ixtiyoriy') + ')'));
            var pkind = el('select', 'tg-select'); pkind.id = 'tg-p-pkind'; pkind.setAttribute('aria-label', T('Qadoq turi'));
            [['', T('Qadoq tanlanmagan')], ['BAG', T('Oddiy qop')], ['CRATE', T('Oddiy yashik')], ['STANDARD_CRATE', T('Standart yashik')]].forEach(function (o) { var op = el('option', '', o[1]); op.value = o[0]; pkind.appendChild(op); });
            pk.appendChild(pkind);
            var pkIn = {};
            [['priceBagPerKg', "Oddiy qopda (so'm/kg)", '4000'], ['priceCratePerKg', "Oddiy yashikda (so'm/kg)", '4200'], ['priceStdCratePerKg', "Standart yashikda (so'm/kg)", '4400']].forEach(function (r) {
                var inp = input('number', r[2], { id: 'tg-p-' + r[0], inputMode: 'decimal', min: 0, step: 'any' }); pkIn[r[0]] = inp; var l = fieldLabel(T(r[1]), inp); l.style.marginTop = '.4rem'; pk.appendChild(l);
            });
            pk.appendChild(el('p', 'tg-muted', T("QR-pasport faqat standart yashikdagi e'lonlar uchun beriladi.")));
            card.appendChild(pk);
            if (prefill) { // «Oldingi e'lonni takrorlash»: maydonlar oldingi e'londan, rasmlar qayta yuklanmaydi
                name.value = prefill.name || ''; if (prefill.category) cat.value = prefill.category; q.value = prefill.quantityKg != null ? Number(prefill.quantityKg) : ''; pr.value = prefill.pricePerKg != null ? Number(prefill.pricePerKg) : '';
                pkind.value = prefill.packagingKind || ''; Object.keys(pkIn).forEach(function (k) { if (prefill[k] != null) pkIn[k].value = Number(prefill[k]); });
            }
            photo.hidden = true; card.appendChild(photo); card.appendChild(cam); card.appendChild(prev);
            card.appendChild(el('p', 'tg-muted', T("Ixtiyoriy — rasm yuklamasangiz ham bo'ladi, xohlasangiz keyinroq Telegram'dan yuborasiz.")));
            // Hududiy Agent: tasdiqlangan agentga «Dehqon nomidan joylash» kaliti (sheet tepasida)
            // Standartlashtirish va Metrologiya Pasporti (nav, qadoq, Brutto/Tara/Netto, tarozi)
            var metro = null;
            if (window.Metrology) { metro = window.Metrology.formBlock({ onNet: function (n) { if (n !== null) q.value = n; } }); card.insertBefore(metro, photo); }
            var ph = null, tr = null;
            if (window.PreHarvest) { ph = window.PreHarvest.formBlock(); card.insertBefore(ph.node, photo); if (window.Tare) { tr = window.Tare.rentBlock(); card.insertBefore(tr.node, photo); } }
            var agentPanel = null;
            if (window.RegionalAgent) window.RegionalAgent.listingPanel({ form: card, getAmount: function () { return { qty: Number(q.value), price: Number(pr.value) }; } }).then(function (pnl) { if (pnl) { agentPanel = pnl; card.insertBefore(pnl, card.children[inline ? 0 : 1] || null); } });
            var fn = async function () {
                if (name.value.trim().length < 2 || !(Number(q.value) > 0) || !(Number(pr.value) > 0)) { toast(T("Nom, miqdor va narxni to'ldiring")); return; }
                if (agentPanel && agentPanel.validate()) { toast(agentPanel.validate()); return; }
                if (metro && metro.validate()) { toast(metro.validate()); return; }
                if (ph && ph.validate()) { toast(ph.validate()); return; }
                if (tr && tr.validate()) { toast(tr.validate()); return; }
                Main.progress(true);
                try {
                    var body = { name: name.value.trim(), category: cat.value, quantityKg: Number(q.value), pricePerKg: Number(pr.value) };
                    if (boxed()) { var bu = Number(uk.value); if (!(bu >= 1 && bu <= 2000)) { toast(T('1 {0} necha kg?', T(unit.value))); Main.progress(false); return; } Object.assign(body, window.FarmerEase.SaleUnit.payload(unit.value, Number(q.value), bu, Number(pr.value))); }
                    if (metro) { Object.assign(body, metro.value()); if (metro.netKg() !== null) { body.quantityKg = metro.netKg(); delete body.saleUnit; delete body.unitWeightKg; delete body.unitPrice; } }
                    if (pkind.value) body.packagingKind = pkind.value;
                    Object.keys(pkIn).forEach(function (k) { if (Number(pkIn[k].value) > 0) body[k] = Number(pkIn[k].value); });
                    if (ph) Object.assign(body, ph.value());
                    if (agentPanel && agentPanel.managedFarmerId()) body.managedFarmerId = agentPanel.managedFarmerId();
                    var p = await api('POST', '/products', body);
                    for (var i = 0; i < Math.min(photo.files.length, 5); i++) { var fd = new FormData(); fd.append('file', photo.files[i]); await api('POST', '/products/' + p.id + '/photos', fd, { form: true }); }
                    if (tr && tr.enabled()) { try { await tr.submit(); } catch (e) { toast(errMsg(e)); } }
                    haptic('success'); toast(T("E'lon joylandi")); done();
                } catch (e) { toast(errMsg(e)); haptic('error'); }
                Main.progress(false);
            };
            Main.set(T("E'lon joylash"), fn);
        }
    }

    // =========================================================
    // 2-TAB: E'LON (faqat Fermer) — inline forma
    // =========================================================
    function renderAdd(prefill) {
        if (prefill && prefill.type) prefill = null; // brauzer hodisasi emas
        var v = $('tg-view'); v.replaceChildren();
        v.appendChild(head(T("E'lon joylash"), T("Mahsulotingizni bir necha qadamda soting: Brutto − Tara = Netto avtomatik hisoblanadi")));
        if (S.user.role !== 'FARMER') {
            var c = el('div', 'tg-card tg-col'); c.appendChild(el('h3', '', T("E'lon faqat fermerlar uchun"))); c.appendChild(el('p', 'tg-muted', T("Mahsulot sotish uchun Fermer akkaunti kerak. Siz bozordan mahsulot topib, buyurtma bera olasiz.")));
            var b = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Mahsulotlar bozori')); b.type = 'button'; b.onclick = function () { go('market'); }; c.appendChild(b); v.appendChild(c); return;
        }
        var card = el('div', 'tg-card tg-col'); card.id = 'tg-post'; v.appendChild(card);
        postForm(card, function () { go('market'); }, true, prefill);
        var mine = el('div'); mine.id = 'tg-mine'; v.appendChild(mine); renderMyListings(mine);
    }
    /** «Mening e'lonlarim»: takliflar soni va eng yuqori taklif (ko'rishlar soni ko'rsatilmaydi), QR-pasport, «Oldingi e'lonni takrorlash» */
    async function renderMyListings(box) {
        box.appendChild(el('h3', 'tg-sec', T("Mening e'lonlarim")));
        var list = el('div', 'tg-grid'); box.appendChild(list); list.appendChild(el('div', 'tg-skel'));
        try {
            var items = await api('GET', '/products'); items = Array.isArray(items) ? items : (items && items.items) || [];
            if (!items.length) return list.replaceChildren(empty(T("Hali e'lon yo'q")));
            var rep = el('button', 'tg-btn tg-btn-block', '🔁 ' + T("Oldingi e'lonni takrorlash")); rep.type = 'button'; rep.dataset.repeat = '1';
            rep.onclick = function () { renderAdd(items[0]); window.scrollTo({ top: 0, behavior: 'smooth' }); };
            var nodes = [rep];
            items.slice(0, 20).forEach(function (p) {
                var c = el('article', 'tg-card'); c.dataset.listing = p.id;
                var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', p.name)); r.appendChild(chip(T(({ ACTIVE: 'Faol', SOLD_OUT: 'Sotilgan', CLOSED: 'Yopilgan' })[p.status] || p.status || 'Faol'), 'green')); c.appendChild(r);
                c.appendChild(el('div', 'tg-muted', kg(p.quantityKg) + ' · ' + money(p.pricePerKg) + '/kg'));
                if (window.Batches) {
                    window.Batches.KINDS.forEach(function (k) { if (Number(p[k[0]]) > 0) c.appendChild(el('div', 'tg-muted', T(k[1]) + ': ' + money(p[k[0]]) + '/kg')); });
                    var ofl = window.Batches.offersLine(p.offerCount, p.topOfferPricePerKg); if (ofl) c.appendChild(ofl);
                }
                if (p.passportCode && window.Metrology) { var q = el('button', 'tg-btn', '▦ ' + T('QR-pasport') + ' ' + p.passportCode); q.type = 'button'; q.style.marginTop = '.4rem'; q.onclick = function () { window.Metrology.openPassport({ passportCode: p.passportCode }); }; c.appendChild(q); }
                nodes.push(c);
            });
            list.replaceChildren.apply(list, nodes);
        } catch (e) { list.replaceChildren(failed(function () { renderAdd(); })); }
    }

    // =========================================================
    // 2-TAB: YUKLAR VA BIDDING (haydovchi) / Mening yuklarim
    // =========================================================
    async function renderLoads() {
        var v = $('tg-view'); v.replaceChildren();
        if (S.user.role !== 'DRIVER') return renderMyShipments(v);
        v.appendChild(head(T('Yuklar va bidding'), T("Atrofdagi faol yuklar: narx taklif qiling yoki qabul qiling")));
        v.appendChild(livePanel());
        var list = el('div', 'tg-grid'); list.id = 'tg-loads'; v.appendChild(list);
        async function load() {
            list.replaceChildren(el('div', 'tg-skel'), el('div', 'tg-skel'));
            try {
                var items = await api('GET', '/shipments/available');
                if (!items.length) return list.replaceChildren(empty(T("Hozircha ochiq yuk yo'q")));
                list.replaceChildren.apply(list, items.map(loadCard));
            } catch (e) { list.replaceChildren(failed(load)); }
        }
        load();
    }
    function loadCard(s) {
        var c = el('article', 'tg-card'); c.dataset.id = s.id;
        var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', s.cargoName)); r.appendChild(chip(kg(s.weightKg), 'gold')); c.appendChild(r);
        c.appendChild(el('div', 'tg-muted', s.origin.region + ' → ' + s.destination.region + (s.price ? ' · ' + Math.round(s.price.distanceKm) + ' km' : '')));
        if (s.price) { var k = el('div', 'tg-row'); k.style.margin = '.5rem 0'; k.appendChild(el('span', 'tg-muted', T('Tavsiya etilgan narx'))); k.appendChild(el('span', 'tg-price', money(s.price.deliveryFee))); c.appendChild(k); }
        var act = el('div', 'tg-row');
        var bid = el('button', 'tg-btn tg-btn-gold', T('Narx taklif qilish')); bid.type = 'button'; bid.dataset.bid = s.id; bid.style.flex = '1'; bid.onclick = function () { openBidSheet(s); };
        var acc = el('button', 'tg-btn tg-btn-primary', T('Qabul qilish')); acc.type = 'button'; acc.style.flex = '1'; acc.onclick = async function () { acc.disabled = true; try { await api('POST', '/shipments/' + s.id + '/accept', {}); toast(T('Yuk qabul qilindi')); renderLoads(); } catch (e) { toast(errMsg(e)); haptic('error'); acc.disabled = false; } };
        act.appendChild(bid); act.appendChild(acc); c.appendChild(act); return c;
    }
    async function openBidSheet(s) {
        openSheet(function (card, close) {
            card.appendChild(el('h3', '', T('Narx taklif qilish')));
            card.appendChild(el('div', 'tg-title', s.cargoName)); card.appendChild(el('p', 'tg-muted', s.origin.region + ' → ' + s.destination.region + ' · ' + kg(s.weightKg)));
            var calc = el('div', 'tg-kv'); card.appendChild(calc);
            var rec = s.price ? Number(s.price.deliveryFee) : 0;
            [[T('Tavsiya'), rec ? money(rec) : '—'], [T('Masofa'), s.price ? Math.round(s.price.distanceKm) + ' km' : '—']].forEach(function (x) { var d = el('div'); d.appendChild(el('b', '', x[0])); d.appendChild(el('span', '', x[1])); calc.appendChild(d); });
            var range = el('div', 'tg-muted'); range.style.margin = '.5rem 0'; card.appendChild(range);
            var price = input('number', '0', { id: 'tg-bid', inputMode: 'numeric', min: 1000, step: 1000, value: rec || '' });
            var note = input('text', T('Izoh (ixtiyoriy)'), { id: 'tg-bid-note', maxLength: 300 });
            card.appendChild(fieldLabel(T("Sizning narxingiz (so'm)"), price)); var nb = fieldLabel(T('Izoh'), note); nb.style.marginTop = '.6rem'; card.appendChild(nb);
            // Haydovchi taklifi kafolat hisobidagi yo'l haqining 70%–100% oralig'ida bo'ladi (server ham shuni tekshiradi)
            var maxP = rec, minP = Math.ceil(rec * 0.7 / 1000) * 1000;
            range.textContent = rec ? T("Tavsiya oralig'i: {0} – {1}", money(minP), money(maxP)) : T("Xaridor to'lovi hali kafolatlanmagan");
            var fn = async function () {
                var n = Math.round(Number(price.value)); if (!(n >= 1000)) { toast(T("Narxni kiriting (kamida 1000 so'm)")); return; }
                if (n < minP || n > maxP) { toast(T("Taklif {0} – {1} oralig'ida bo'lishi kerak", money(minP), money(maxP))); return; }
                Main.progress(true);
                try { await api('POST', '/shipments/' + s.id + '/bids', { price: n, note: note.value.trim() || undefined }); haptic('success'); toast(T('Taklifingiz yuborildi')); close(); }
                catch (e) { toast(errMsg(e)); haptic('error'); }
                Main.progress(false);
            };
            Main.set(T('Taklifni yuborish'), fn);
        });
    }

    /** Live-Location boshqaruv paneli: holat + Telegram yo'riqnomasi + ilova GPS (navigator.geolocation) */
    function livePanel() {
        var box = el('div', 'tg-card tg-live'); box.id = 'tg-live';
        box.appendChild(el('h3', '', T('📍 Jonli joylashuv')));
        var state = el('div', 'tg-muted', T('Yuklanmoqda...')); state.id = 'tg-live-state'; box.appendChild(state);
        var steps = el('ol', 'tg-steps'); [T('Telegram chatida 📎 → Joylashuv'), T('«Jonli joylashuvni ulashish» → 8 soat'), T("Yoki quyidagi tugma bilan ilovadan GPS yuboring")].forEach(function (s) { steps.appendChild(el('li', '', s)); }); box.appendChild(steps);
        var gps = el('div', 'tg-gps'); gps.appendChild(el('span', 'tg-muted', T('Ilovadan GPS yuborish'))); var tgl = el('button', 'tg-btn', T('Yoqish')); tgl.type = 'button'; tgl.id = 'tg-gps-toggle'; gps.appendChild(tgl); box.appendChild(gps);
        api('GET', '/tracking/active').then(function (act) {
            if (!act.length) { state.textContent = T("Hozir yo'ldagi yukingiz yo'q. Yuk yo'lga chiqqach botdan yo'riqnoma keladi."); tgl.disabled = true; return; }
            var a = act[0]; var st = a.live.status; state.replaceChildren(); state.appendChild(chip(st === 'LIVE' ? T('Jonli') : st === 'SIGNAL_LOST' ? T('Aloqa uzildi') : T('Signal kutilmoqda'), st === 'LIVE' ? 'green' : st === 'SIGNAL_LOST' ? 'red' : 'gold'));
            state.appendChild(document.createTextNode(' ' + a.cargoName));
            if (st === 'SIGNAL_LOST') { var w = el('div', 'tg-muted', T("Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi")); state.appendChild(w); }
            var on = S.gps.watch !== null; tgl.textContent = on ? T("To'xtatish") : T('Yoqish');
            tgl.onclick = function () { if (S.gps.watch !== null) { stopGps(); tgl.textContent = T('Yoqish'); toast(T("GPS yuborish to'xtatildi")); } else if (startGps(a.id)) { tgl.textContent = T("To'xtatish"); toast(T('GPS yuborilmoqda')); } };
        }).catch(function () { state.textContent = T("Ma'lumotni yuklab bo'lmadi"); });
        return box;
    }
    function startGps(shipmentId) {
        if (!navigator.geolocation) { toast(T('Brauzer GPS ni qo\'llamaydi')); return false; }
        S.gps.shipmentId = shipmentId;
        S.gps.watch = navigator.geolocation.watchPosition(function (pos) {
            var now = Date.now(); if (now - S.gps.last < 10000) return; S.gps.last = now;
            var c = pos.coords; var body = { lat: c.latitude, lng: c.longitude, timestamp: new Date(pos.timestamp || now).toISOString() };
            if (Number.isFinite(c.speed) && c.speed >= 0) body.speedKmh = Math.min(300, Math.round(c.speed * 3.6 * 10) / 10); if (Number.isFinite(c.accuracy)) body.accuracyM = c.accuracy;
            api('POST', '/shipments/' + S.gps.shipmentId + '/location', body).catch(function () { /* keyingi nuqta yuboriladi */ });
        }, function () { toast(T('GPS ruxsati berilmadi')); stopGps(); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
        return true;
    }
    function stopGps() { if (S.gps.watch !== null && navigator.geolocation) navigator.geolocation.clearWatch(S.gps.watch); S.gps.watch = null; }

    async function renderMyShipments(v) {
        v.appendChild(head(T('Yuklarim'), T("Buyurtmalaringiz bo'yicha yuk tashish holati")));
        var list = el('div', 'tg-grid'); v.appendChild(list);
        try {
            var items = await api('GET', '/shipments/mine');
            if (!items.length) return list.replaceChildren(empty(T("Hozircha yuklar yo'q")));
            list.replaceChildren.apply(list, items.map(function (s) {
                var c = el('article', 'tg-card'); var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', s.cargoName)); var st = STATUS[s.status] || [s.status, '']; r.appendChild(statusChip(s.id, T(st[0]), st[1])); c.appendChild(r);
                c.appendChild(el('div', 'tg-muted', s.origin.region + ' → ' + s.destination.region + ' · ' + kg(s.weightKg))); return c;
            }));
        } catch (e) { list.replaceChildren(failed(function () { go('logistics'); })); }
    }

    // =========================================================
    // 3-TAB: FAOL BITIMLAR VA JONLI XARITA (Tracking & Escrow)
    // =========================================================
    async function renderDeals(embedded) {
        var v = $('tg-view'); if (!embedded) v.replaceChildren();
        v.appendChild(embedded ? el('h3', 'tg-sec', T('Faol bitimlar')) : head(T('Faol bitimlar'), T("Yo'ldagi yuklarni jonli kuzating, yetib kelganda PIN-kod bilan tasdiqlang")));
        if (embedded) v.appendChild(el('p', 'tg-sub', T("Yo'ldagi yuklarni jonli kuzating, yetib kelganda PIN-kod bilan tasdiqlang")));
        var wrap = el('div'); v.appendChild(wrap);
        try {
            var role = S.user.role; var jobs = [api('GET', '/tracking/active')];
            if (role === 'MARKET') jobs.push(api('GET', '/bookings/mine')); if (role !== 'MARKET') jobs.push(api('GET', '/shipments/mine'));
            var res = await Promise.all(jobs); var active = res[0], other = res[1] || [];
            var any = false;
            if (role === 'MARKET') {
                var pending = other.filter(function (b) { return b.status === 'APPROVED' && !(b.deal && b.deal.stagedPayment) && b.payment && ['PENDING', 'PAYMENT_REVIEW', 'PAYMENT_REJECTED'].indexOf(b.payment.status) !== -1; });
                pending.forEach(function (b) { any = true; wrap.appendChild(payCard(b)); });
            } else {
                other.filter(function (s) { return s.status === 'LOADING'; }).forEach(function (s) { any = true; wrap.appendChild(loadingCard(s)); });
            }
            active.forEach(function (a, i) { any = true; wrap.appendChild(dealCard(a, i === 0)); });
            if (!any) wrap.appendChild(empty(T("Hozir faol bitim yo'q")));
        } catch (e) { wrap.replaceChildren(failed(function () { go('orders'); })); }
    }

    // =========================================================
    // 3-TAB: BUYURTMALAR — bronlar (Pre-Harvest), Tara kalkulyatori, QR-pasport, faol bitimlar
    // =========================================================
    var BK = { PENDING: ['Kutilmoqda', 'gold'], APPROVED: ['Tasdiqlandi', 'green'], REJECTED: ['Rad etildi', 'red'], CANCELLED: ['Bekor qilindi', 'red'] };
    function bookingCard(b, reload) {
        var c = el('article', 'tg-card'); var pr = b.product || {};
        var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', pr.name || '—')); var st = BK[b.status] || [b.status, '']; r.appendChild(statusChip(b.id, T(st[0]), st[1])); c.appendChild(r);
        c.appendChild(el('div', 'tg-muted', T('{0} × {1}/kg = {2}', kg(b.quantityKg), money(b.pricePerKg), money(Number(b.quantityKg) * Number(b.pricePerKg)))));
        var who = S.user.role === 'FARMER' ? (b.market && b.market.companyName) : (pr.farmer && (pr.farmer.farmName || (pr.farmer.user && pr.farmer.user.fullName)));
        if (who) c.appendChild(el('div', 'tg-muted', who));
        if (S.user.role === 'FARMER' && b.market && b.market.trust) { var dpc = el('div', 'tg-muted', '✔ ' + T("Bo'nak to'lagan: {0} marta", b.market.trust.depositPaidCount)); dpc.setAttribute('data-deposit-paid', String(b.market.trust.depositPaidCount)); c.appendChild(dpc); }
        var meta = el('div', 'tg-row'); meta.style.margin = '.4rem 0';
        if (pr.isPreHarvest) meta.appendChild(chip('🌱 ' + T('Pre-Harvest') + (b.payment && b.payment.advancePercent ? ' · ' + T('Avans {0}%', b.payment.advancePercent) : ''), 'gold'));
        if (pr.qualityGrade) meta.appendChild(chip(pr.qualityGrade, 'green'));
        if (meta.children.length) c.appendChild(meta);
        if (pr.isPreHarvest && pr.expectedHarvestDate) c.appendChild(el('div', 'tg-muted', T('Kutilayotgan hosil sanasi') + ': ' + String(pr.expectedHarvestDate).slice(0, 10)));
        if (b.status === 'PENDING') {
            var act = el('div', 'tg-row'); act.style.gap = '.5rem';
            var mk = function (label, path, tone) { var x = el('button', 'tg-btn' + (tone ? ' tg-btn-primary' : ''), T(label)); x.type = 'button'; x.style.flex = '1';
                x.onclick = async function () { x.disabled = true; try { await api('PATCH', '/bookings/' + b.id + '/' + path); haptic('success'); markStamp(b.id); flashStamp(T('Tasdiqlandi')); toast(T('Bajarildi')); reload(); } catch (e) { toast(errMsg(e)); haptic('error'); x.disabled = false; } }; act.appendChild(x); };
            if (S.user.role === 'FARMER') { mk('Tasdiqlash', 'approve', true); mk('Rad etish', 'reject', false); } else if (S.user.role === 'MARKET') mk('Bekor qilish', 'cancel', false);
            c.appendChild(act);
        }
        if (b.status === 'APPROVED' && window.DealFlow) { var dp = window.DealFlow.panel(b, { role: S.user.role }); if (dp) c.appendChild(dp); }
        return c;
    }
    async function renderBookings(box) {
        var role = S.user.role; if (role !== 'MARKET' && role !== 'FARMER') return;
        box.appendChild(el('h3', 'tg-sec', T('Bronlar')));
        var list = el('div', 'tg-grid'); box.appendChild(list);
        async function load() {
            list.replaceChildren(el('div', 'tg-skel'));
            try {
                var r = await api('GET', role === 'FARMER' ? '/bookings/incoming' : '/bookings/mine'); var items = Array.isArray(r) ? r : (r && r.items) || [];
                if (!items.length) return list.replaceChildren(empty(T("Hozircha bronlar yo'q")));
                list.replaceChildren.apply(list, items.slice(0, 20).map(function (b) { return bookingCard(b, load); }));
            } catch (e) { list.replaceChildren(failed(load)); }
        }
        await load();
    }
    function toolsRow() {
        var row = el('div', 'tg-tools');
        if (window.Tare) { var t = el('button', 'tg-btn'); t.type = 'button'; t.appendChild(el('span', '', '🧮 ' + T('Tara kalkulyatori')));
            t.onclick = function () { openSheet(function (card, close) { card.appendChild(el('h3', '', T('Tara Ijarasi'))); card.appendChild(el('p', 'tg-muted', T("Yashik soni va muddatni kiriting: ijara va garov puli avtomatik hisoblanadi"))); card.appendChild(window.Tare.calcBlock().node);
                if (S.user.role === 'FARMER') { var rq = el('button', 'tg-btn tg-btn-primary tg-btn-block', T("Ijara so'rovi yuborish")); rq.type = 'button'; rq.style.marginTop = '.8rem'; rq.onclick = function () { close(); window.Tare.openRent(); }; card.appendChild(rq); }
                var ok = el('button', 'tg-btn tg-btn-block', T('Yopish')); ok.type = 'button'; ok.style.marginTop = '.6rem'; ok.onclick = close; card.appendChild(ok); }); };
            row.appendChild(t); }
        if (window.Metrology) { var q = el('button', 'tg-btn'); q.type = 'button'; q.appendChild(el('span', '', '▦ ' + T('QR-pasport')));
            q.onclick = function () { openSheet(function (card, close) { card.appendChild(el('h3', '', T("QR-Markirovka Pasporti"))); card.appendChild(el('p', 'tg-muted', T("Yorliqdagi pasport kodini kiriting (masalan: AGR-STD-2026-4812)")));
                var code = input('text', 'AGR-STD-2026-XXXX', { id: 'tg-pass-code', maxLength: 24, autocapitalize: 'characters', autocomplete: 'off' }); card.appendChild(fieldLabel(T('Pasport kodi'), code));
                var go2 = function () { var v = code.value.trim().toUpperCase(); if (!/^[A-Z0-9-]{8,24}$/.test(v)) { toast(T("Pasport kodini to'g'ri kiriting")); return; } close(); window.Metrology.openPassport({ passportCode: v }); };
                Main.set(T("Pasportni ko'rish"), go2); code.addEventListener('keydown', function (e) { if (e.key === 'Enter') go2(); }); }); };
            row.appendChild(q); }
        return row;
    }
    async function renderOrders() {
        var v = $('tg-view'); v.replaceChildren();
        v.appendChild(head(T('Buyurtmalar'), T("Bronlar, Pre-Harvest avanslar va faol bitimlar")));
        var tools = toolsRow(); if (tools.children.length) v.appendChild(tools);
        var bk = el('div'); v.appendChild(bk); await renderBookings(bk);
        await renderDeals(true);
    }
    // QR yoki bot havolasi: #passport/AGR-STD-... pasportni ochadi
    function openPassportFromHash() { var m = /^#passport\/([A-Za-z0-9-]{8,24})$/.exec(location.hash || ''); if (m && window.Metrology) window.Metrology.openPassport({ passportCode: m[1].toUpperCase() }); }
    window.addEventListener('hashchange', function () { if (!S.user) return; var t = tabFromHash(); if (t && t !== S.tab) go(t); else openPassportFromHash(); });
    function payCard(b) {
        var c = el('article', 'tg-card'); c.dataset.booking = b.id;
        var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', b.product.name)); r.appendChild(chip(T("Kafolat hisobiga to'lash kerak"), 'gold')); c.appendChild(r);
        var total = b.breakdown && b.breakdown.totalPrice ? b.breakdown.totalPrice : b.totalPrice;
        c.appendChild(el('div', 'tg-muted', kg(b.quantityKg) + ' · ' + b.farmer.farmName)); var k = el('div', 'tg-row'); k.style.margin = '.5rem 0'; k.appendChild(el('span', 'tg-muted', T("To'lov summasi"))); k.appendChild(el('span', 'tg-price', money(total))); c.appendChild(k);
        var btn = el('button', 'tg-btn tg-btn-primary tg-btn-block', ''); btn.type = 'button'; btn.dataset.pay = b.id; btn.appendChild(svg(ICON.shield)); btn.appendChild(el('span', '', T("Kafolat hisobiga to'lash")));
        var st = b.payment && b.payment.status;
        if (st === 'PAYMENT_REVIEW') { r.lastChild.replaceWith(chip(T("To'lov ko'rib chiqilmoqda"), 'gold')); c.appendChild(el('div', 'tg-muted', T("Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi."))); return c; }
        if (st === 'PAYMENT_REJECTED') c.appendChild(el('div', 'tg-muted', T("To'lov tasdiqlanmadi, iltimos chekni qayta tekshirib yuboring")));
        var manualPay = async function () {
            btn.disabled = true;
            try {
                var f = window.ManualPay ? await window.ManualPay.load(b.id, { onDone: function () { haptic('success'); } }) : null;
                if (!f) return false;
                openSheet(function (card, close) { card.appendChild(el('h3', '', T("To'lovni amalga oshirish"))); card.appendChild(f); var ok = el('button', 'tg-btn tg-btn-block', T('Yopish')); ok.type = 'button'; ok.style.marginTop = '.8rem'; ok.onclick = close; card.appendChild(ok); }, function () { go('orders'); });
                return true;
            } catch (e) { toast(errMsg(e)); return true; } finally { btn.disabled = false; }
        };
        btn.onclick = async function () { if (await manualPay()) return; btn.disabled = true; try { await api('POST', '/payments/init', { bookingId: b.id }); haptic('success'); markStamp(b.id); flashStamp(T('Tasdiqlandi')); toast(T("Pul Kafolat hisobida ushlab turiladi")); go('orders'); } catch (e) { toast(errMsg(e)); haptic('error'); btn.disabled = false; } };
        c.appendChild(btn); return c;
    }
    /** Xaridor: «Qisman qabul qilish / Muammo bor» — pastki oyna; Telegram MainButton shaklni yuboradi */
    function openPartialSheet(a) {
        openSheet(function (card, close) {
            card.appendChild(el('h3', '', T('Qisman qabul qilish / Muammo bor'))); card.appendChild(el('p', 'tg-muted', a.cargoName + ' · ' + a.origin.region + ' → ' + a.destination.region));
            var f = window.PartialEscrow.form(a.id, { onDone: function () { haptic('success'); toast(T("Qisman qabul so'rovi yuborildi. Fermer javobi kutilmoqda.")); close(); go('orders'); } });
            f.style.marginTop = '.7rem'; card.appendChild(f);
            Main.set(T('Qisman qabul qilish (PIN bilan)'), function () { var b = f._submit; if (b && !b.disabled) b.click(); else toast(T('Shartlar yuklanmoqda...')); });
        });
    }

    function pinInput(onValid) {
        var pin = input('text', '••••', { id: 'tg-pin-' + Math.random().toString(36).slice(2, 6), inputMode: 'numeric', maxLength: 4, autocomplete: 'one-time-code' }); pin.className += ' tg-pin-in'; pin.dataset.pin = '1';
        pin.addEventListener('input', function () { pin.value = pin.value.replace(/\D/g, '').slice(0, 4); onValid(pin.value.length === 4 ? pin.value : null); });
        return pin;
    }
    /** PIN-kod Telegram botga ham yuboriladi; bot ulanmagan bo'lsa «Telegramni ulash» havolasi chiqadi */
    function tgPinNote() {
        var box = el('div', 'tg-muted');
        api('GET', '/profile/telegram').then(function (st) {
            if (!st || !st.enabled) return;
            if (st.linked) { box.textContent = '✅ ' + T('PIN-kodlar Telegram botdagi chatingizga ham yuboriladi'); return; }
            box.textContent = T('PIN-kod Telegramga kelishi uchun botni ulang') + ' ';
            var b = el('button', 'tg-btn tg-btn-block', T('Telegram botni ulash')); b.type = 'button';
            b.onclick = async function () { b.disabled = true; try { var l = await api('POST', '/profile/telegram/link'); if (tg && tg.openTelegramLink) tg.openTelegramLink(l.url); else window.open(l.url, '_blank', 'noopener'); } catch (e) { toast(errMsg(e)); } b.disabled = false; };
            box.appendChild(b);
        }).catch(function () {});
        return box;
    }
    function loadingCard(s) {
        var c = el('article', 'tg-card'); c.dataset.shipment = s.id;
        var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', s.cargoName)); r.appendChild(chip(T('Yuklanmoqda'), 'gold')); c.appendChild(r);
        c.appendChild(el('div', 'tg-muted', s.origin.region + ' → ' + s.destination.region + ' · ' + kg(s.weightKg)));
        if (S.user.role === 'DRIVER' && s.pin && s.pin.pickup) { c.appendChild(el('div', 'tg-muted', T('Yuklash PIN-kodingiz (fermerga ayting)'))); c.appendChild(el('div', 'tg-pin', s.pin.pickup)); c.appendChild(tgPinNote()); }
        if (S.user.role === 'DRIVER' && s.bookingId && window.DealFlow) c.appendChild(window.DealFlow.mountById(s.bookingId, { role: 'DRIVER' })); // yuklash dalili (bosqichli bitim)
        if (S.user.role === 'FARMER') {
            c.appendChild(tgPinNote());
            c.appendChild(el('div', 'tg-muted', T("Yuklashdan oldin haydovchidan 4 xonali PIN-kodni so'rang"))); var btn = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('PIN bilan yuklashni tasdiqlash')); btn.type = 'button'; btn.disabled = true;
            var fn = async function (pin) { btn.disabled = true; Main.progress(true); try { await api('POST', '/shipments/' + s.id + '/confirm-pickup', { pin: pin }); haptic('success'); markStamp(s.id); flashStamp(T('Tasdiqlandi')); toast(T("Yuk yo'lga chiqdi")); Main.clear(); go('orders'); } catch (e) { toast(errMsg(e)); haptic('error'); btn.disabled = false; } Main.progress(false); };
            var cur = null; var pinEl = pinInput(function (p) { cur = p; btn.disabled = !p; if (p) Main.set(T('✅ PIN bilan tasdiqlash'), function () { fn(cur); }); else Main.clear(); }); btn.onclick = function () { if (cur) fn(cur); };
            c.appendChild(pinEl); c.appendChild(btn);
        }
        return c;
    }
    function dealCard(a, expanded) {
        var c = el('article', 'tg-card'); c.dataset.shipment = a.id;
        var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', a.cargoName)); r.appendChild(statusChip(a.id, T("Yo'lda"), 'green')); c.appendChild(r);
        c.appendChild(el('div', 'tg-muted', a.origin.region + ' → ' + a.destination.region + ' · ' + kg(a.weightKg) + (a.driver ? ' · ' + a.driver.name + ' (' + a.driver.plate + ')' : '')));
        var mapHost = el('div'); mapHost.style.marginTop = '.7rem'; c.appendChild(mapHost);
        function openMap() { var m = new window.LiveTrackingMap(mapHost, { shipmentId: a.id, apiBase: API, getToken: function () { return S.token; }, t: T, height: 260 }); S.maps.push(m); m.start(); }
        if (expanded) openMap(); else { var open = el('button', 'tg-btn tg-btn-block', T('Xaritada kuzatish')); open.type = 'button'; open.dataset.map = a.id; open.onclick = function () { open.remove(); openMap(); }; mapHost.appendChild(open); }
        // Qisman qabul qilish va foto-dalil: xaridor tugmasi, hamma ishtirokchilarga holat kartochkasi (fermer — Roziman / E'tiroz)
        if (window.PartialEscrow) {
            var pe = window.PartialEscrow.status(a.id, { onChange: function () { go('orders'); } }); pe.style.marginTop = '.8rem'; c.appendChild(pe);
            if (S.user.role === 'MARKET' && a.deliveryPin) {
                var peb = window.PartialEscrow.button(function () { openPartialSheet(a); }); peb.style.marginTop = '.8rem'; c.appendChild(peb);
            }
        }
        if (S.user.role === 'MARKET' && a.deliveryPin) { var box = el('div', 'tg-card'); box.style.margin = '.8rem 0 0'; box.appendChild(el('div', 'tg-muted', T('Qabul PIN-kodingiz (yuk yetib kelganda haydovchiga ayting)'))); box.appendChild(el('div', 'tg-pin', a.deliveryPin)); box.appendChild(tgPinNote()); c.appendChild(box); }
        if (S.user.role === 'DRIVER') {
            var hint = el('div', 'tg-muted', T("Yuk yetib kelganda marketdan 4 xonali qabul PIN-kodini oling")); hint.style.marginTop = '.8rem'; c.appendChild(hint);
            var btn = el('button', 'tg-btn tg-btn-primary tg-btn-block', ''); btn.type = 'button'; btn.disabled = true; btn.dataset.deliver = a.id; btn.appendChild(svg(ICON.shield)); btn.appendChild(el('span', '', T("Yetkazdim — kafolatli to'lovni yechish")));
            var cur = null; var go2 = async function (pin) {
                btn.disabled = true; Main.progress(true);
                try { await api('POST', '/shipments/' + a.id + '/deliver', { pin: pin }); haptic('success'); markStamp(a.id); flashStamp(T('Yetkazildi')); toast(T("Yuk topshirildi. Kafolatli to'lov puli chiqarildi.")); Main.clear(); go('orders'); }
                catch (e) { toast(errMsg(e)); haptic('error'); btn.disabled = false; }
                Main.progress(false);
            };
            var pinEl = pinInput(function (p) { cur = p; btn.disabled = !p; if (p) Main.set(T("✅ PIN bilan tasdiqlash (Escrow)"), function () { go2(cur); }); else Main.clear(); });
            btn.onclick = function () { if (cur) go2(cur); };
            pinEl.style.marginTop = '.5rem'; c.appendChild(pinEl); c.appendChild(btn);
        }
        return c;
    }

    // =========================================================
    // 4-TAB: KABINET VA BOZOR NARXLARI
    // =========================================================
    async function renderMe() {
        var v = $('tg-view'); v.replaceChildren(); var u = S.user;
        v.appendChild(head(T('Profil')));
        var prof = el('div', 'tg-card tg-col'); var r = el('div', 'tg-row'); r.appendChild(el('div', 'tg-title', u.fullName)); r.appendChild(chip(T(roleLabel(u.role)), 'green')); prof.appendChild(r); prof.appendChild(el('div', 'tg-muted', u.phone || ''));
        var kv = el('div', 'tg-kv'); kv.id = 'tg-kv'; prof.appendChild(kv); v.appendChild(prof);
        if (window.TGMore) v.appendChild(window.TGMore.hubCard());
        function kvAdd(label, value, id) { var d = el('div'); d.appendChild(el('b', '', label)); var s = el('span', '', value); if (id) s.id = id; d.appendChild(s); kv.appendChild(d); return s; }
        var bal = kvAdd(balanceLabel(u.role), '…', 'tg-balance'); var rate = kvAdd(T('Oylik reyting'), '…', 'tg-rating');
        balance(u).then(function (t) { bal.textContent = t; }).catch(function () { bal.textContent = '—'; });
        if (['FARMER', 'DRIVER', 'MARKET'].indexOf(u.role) !== -1) api('GET', '/leaderboard/me').then(function (m) { rate.textContent = m.rank ? '#' + m.rank + ' · ' + m.value + ' ' + (m.unit === 'km' ? 'km' : T('tonna')) : T("Hali natija yo'q"); }).catch(function () { rate.textContent = '—'; }); else rate.textContent = '—';

        var pc = el('div', 'tg-card'); pc.appendChild(el('h3', '', T('Bugungi bozor narxlari'))); pc.appendChild(el('p', 'tg-muted', T("Bozorlar bo'yicha o'rtacha narx (so'm/kg)"))); var pl = el('div'); pl.id = 'tg-prices'; pl.appendChild(el('div', 'tg-skel')); pc.appendChild(pl); v.appendChild(pc);
        api('GET', '/market-prices').then(function (rows) {
            var by = {}; rows.forEach(function (x) { var k = x.productName; (by[k] = by[k] || []).push(x); });
            var names = Object.keys(by).sort().slice(0, 12); pl.replaceChildren();
            if (!names.length) return pl.appendChild(empty(T("Narxlar hali kiritilmagan")));
            names.forEach(function (n) {
                var arr = by[n], avg = Math.round(arr.reduce(function (s, x) { return s + Number(x.priceToday); }, 0) / arr.length), prev = Math.round(arr.reduce(function (s, x) { return s + Number(x.priceYesterday); }, 0) / arr.length);
                var row = el('div', 'tg-price-row'); row.appendChild(el('span', '', n)); var right = el('span'); var d = avg - prev; var tr = el('span', d > 0 ? 'tg-up' : d < 0 ? 'tg-down' : 'tg-flat', (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '• ')); right.appendChild(tr); right.appendChild(el('b', '', Number(avg).toLocaleString('ru-RU'))); row.appendChild(right); pl.appendChild(row);
            });
        }).catch(function () { pl.replaceChildren(failed(function () { go('me'); })); });

        if (window.Tare) {
            var trBtn = el('button', 'tg-btn tg-btn-block'); trBtn.type = 'button'; trBtn.style.marginBottom = '.9rem';
            trBtn.appendChild(el('span', '', '📦 ' + T('Tara Ijarasi'))); trBtn.appendChild(window.Tare.newPill(true, true));
            trBtn.onclick = function () { openSheet(function (card, close) { card.appendChild(el('h3', '', T('Tara Ijarasi'))); card.appendChild(window.Tare.panel(S.user)); var ok = el('button', 'tg-btn tg-btn-block', T('Yopish')); ok.type = 'button'; ok.style.marginTop = '.8rem'; ok.onclick = close; card.appendChild(ok); }); };
            v.appendChild(trBtn);
        }
        if (u.role === 'FARMER' && window.RegionalAgent) { var agWrap = el('div'); agWrap.id = 'tg-agent'; agWrap.style.marginBottom = '.9rem'; agWrap.appendChild(window.RegionalAgent.cabinet({ onOpenShipments: function () { go('orders'); } })); v.appendChild(agWrap); }

        // Bildirishnomalar: Telegram bot orqali (bron, to'lov, yuk holati)
        var nc = el('div', 'tg-card tg-col'); nc.appendChild(el('h3', '', T('Bildirishnomalar'))); var nst = el('p', 'tg-muted', '…'); nc.appendChild(nst); var nbtn = el('button', 'tg-btn tg-btn-block'); nbtn.type = 'button'; nbtn.hidden = true; nc.appendChild(nbtn); v.appendChild(nc);
        function paintTg(info) {
            nbtn.hidden = false; nbtn.onclick = null;
            if (!info.enabled) { nst.textContent = T("Telegram bot hozircha sozlanmagan"); nbtn.hidden = true; return; }
            if (info.linked) { nst.textContent = '✅ ' + T("Telegram ulangan: bron, to'lov va yuk xabarlari botga keladi"); nbtn.textContent = T('Telegramni uzish'); nbtn.onclick = async function () { nbtn.disabled = true; try { paintTg(await api('DELETE', '/profile/telegram')); } catch (e) { toast(errMsg(e)); } nbtn.disabled = false; }; }
            else { nst.textContent = T("Telegram ulanmagan: xabarnomalarni olish uchun botni ulang"); nbtn.textContent = T('Telegramni ulash'); nbtn.onclick = async function () { nbtn.disabled = true; try { var l = await api('POST', '/profile/telegram/link'); if (tg && tg.openTelegramLink) tg.openTelegramLink(l.url); else window.open(l.url, '_blank', 'noopener'); } catch (e) { toast(errMsg(e)); } nbtn.disabled = false; }; }
        }
        api('GET', '/profile/telegram').then(paintTg).catch(function () { nst.textContent = '—'; });

        if (window.Legal) {
            var lc = el('div', 'tg-card tg-col'); lc.appendChild(el('h3', '', T('Foydalanish shartlari')));
            var ost = el('p', 'tg-muted', '…'); lc.appendChild(ost);
            api('GET', '/offer/status').then(function (o) { ost.textContent = o && !o.required ? '✅ ' + T('Offerta qabul qilingan') + ' · ' + (o.acceptedVersion || '') : '⚠️ ' + T('Offerta qabul qilinmagan'); if (o && o.required) { var ab = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Offertani qabul qilish')); ab.type = 'button'; ab.onclick = function () { window.Legal.ensureAccepted(Object.assign({}, S.user, { offerRequired: true }), 'ACTION'); }; lc.appendChild(ab); } }).catch(function () { ost.textContent = ''; });
            [['Foydalanish shartlari', function () { window.Legal.openOffer(); }], ['Maxfiylik siyosati', function () { window.Legal.openOffer('privacy'); }], ['Cookie sozlamalari', function () { window.Legal.openCookieSettings(); }]].forEach(function (x) { var b = el('button', 'tg-btn tg-btn-block', T(x[0])); b.type = 'button'; b.onclick = x[1]; lc.appendChild(b); });
            v.appendChild(lc);
        }
        var tc = el('div', 'tg-card'); tc.appendChild(el('h3', '', T('Mavzu'))); var tg2 = el('div', 'tg-lang'); tg2.style.marginTop = '.6rem'; tg2.id = 'tg-theme';
        [['light', "Yorug'"], ['dark', "Qora"]].forEach(function (l) { var b = el('button', 'tg-seg', T(l[1])); b.type = 'button'; b.dataset.theme = l[0]; b.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === l[0])); b.onclick = function () { setTheme(l[0]); tg2.querySelectorAll('.tg-seg').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.theme === l[0])); }); }; tg2.appendChild(b); });
        tc.appendChild(tg2); v.appendChild(tc);

        var lc = el('div', 'tg-card'); lc.appendChild(el('h3', '', T('Til'))); var lg = el('div', 'tg-lang'); lg.style.marginTop = '.6rem';
        [['uz', "O'zbekcha"], ['ru', 'Русский'], ['en', 'English']].forEach(function (l) { var b = el('button', 'tg-seg', l[1]); b.type = 'button'; b.dataset.lang = l[0]; b.setAttribute('aria-pressed', String(lang() === l[0])); b.onclick = function () { if (window.I18N) I18N.setLang(l[0]); }; lg.appendChild(b); });
        lc.appendChild(lg); v.appendChild(lc);
        if (!(tg && tg.initData)) { var out = el('button', 'tg-btn tg-btn-block', T('Chiqish')); out.type = 'button'; out.onclick = function () { sessionStorage.removeItem('tg_token'); S.token = null; showLogin(); }; v.appendChild(out); }
    }
    function balanceLabel(role) { return role === 'DRIVER' ? T('Ishlab topilgan') : role === 'FARMER' ? T("Hisobga tushgan") : T("Kafolat hisobida"); }
    async function balance(u) {
        if (u.role === 'DRIVER') { var s = await api('GET', '/shipments/mine'); return money(s.filter(function (x) { return x.status === 'DELIVERED'; }).reduce(function (a, x) { return a + (x.agreedDeliveryFee || (x.price && x.price.deliveryFee) || 0); }, 0)); }
        var p = await api('GET', '/payments');
        if (u.role === 'FARMER') return money(p.filter(function (x) { return x.status === 'RELEASED'; }).reduce(function (a, x) { return a + Number(x.farmerShare !== undefined ? x.farmerShare : x.amount || 0); }, 0));
        return money(p.filter(function (x) { return x.status === 'HELD'; }).reduce(function (a, x) { return a + Number(x.totalPrice !== undefined ? x.totalPrice : x.amount || 0); }, 0));
    }

    // Qo'shimcha bo'limlar (js/tg-more.js: Xizmatlar) uchun ochiq yordamchilar
    window.TGApp = { S: S, api: api, go: go, pushBack: pushBack, openSheet: openSheet, toast: toast, haptic: haptic, money: money, chip: chip, empty: empty, failed: failed };
    if (window.TGMore) window.TGMore.init(window.TGApp);

    // ---------- Til o'zgarganda joriy bo'lim qayta chiziladi ----------
    document.addEventListener('i18n:change', function () {
        if (!S.user) { if ($('tg-login-form')) showLogin(); return; }
        if (window.PartialEscrow) window.PartialEscrow.syncLanguage();
        var tabs = $('tg-tabs'); tabs.querySelectorAll('.tg-tab').forEach(function (b, i) { b.querySelector('span').textContent = T(TABS[i][2]); });
        paintWho();
        if ($('tg-sheet').hidden) go(S.tab);
        if (document.documentElement.lang !== lang()) document.documentElement.lang = lang();
    });

    // ---------- Mavzu: standart — Yorug' (#F7F5EE); qora rejim faqat foydalanuvchi Kabinetdan o'zi tanlasa ----------
    function savedTheme() { try { return localStorage.getItem('tg_theme') === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; } }
    function applyTheme(th) {
        document.documentElement.dataset.theme = th;
        var c = th === 'dark' ? '#0f172a' : '#F7F5EE';
        var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', c);
        if (tg) { try { if (tg.setHeaderColor) tg.setHeaderColor(c); if (tg.setBackgroundColor) tg.setBackgroundColor(c); } catch (e) { /* eski versiya */ } }
    }
    function setTheme(th) { try { localStorage.setItem('tg_theme', th); } catch (e) { /* maxfiy rejim */ } applyTheme(th); }
    applyTheme(savedTheme()); // Telegram'ning qora temasi e'tiborga olinmaydi

    // ---------- Ishga tushirish ----------
    async function boot() {
        if (window.I18N && I18N.init) I18N.init();
        if (tg) {
            try { tg.ready(); tg.expand(); if (tg.disableVerticalSwipes) tg.disableVerticalSwipes(); } catch (e) { /* eski versiya */ }
            // Birinchi tashrif: Telegram foydalanuvchi tili emas — standart O'zbekcha (foydalanuvchi o'zi tanlagan til saqlanadi)
        }
        S.token = sessionStorage.getItem('tg_token');
        if (tg && tg.initData) {
            try { var r = await authInit(); if (!r.linked) showUnlinked(r.telegramUser); return; }
            catch (e) { if (e.status === 401) { showLogin(T("Telegram imzosi yaroqsiz yoki eskirgan. Ilovani Telegram'dan qayta oching.")); return; } if (S.token && S.user) return; showLogin(errMsg(e)); return; }
        }
        if (S.token) { try { var me = await api('GET', '/profile'); S.user = me.user || me; if (!S.user.role) throw new Error('x'); enter(); return; } catch (e) { S.token = null; } }
        showLogin();
    }
    window.TgApp = { state: S, go: go, boot: boot, api: api };
    boot();
})();
