/*
 * Huquqiy modullar: Foydalanish shartlari (to'liq matn, versiya, aksept) va Cookie roziligi (banner + sozlamalar).
 * Matnlar i18n/src/56-legal.txt da (uz/ru/en). Offerta versiyasi backend/src/offer/offer.ts dagi CURRENT_OFFER_VERSION bilan bir xil bo'lishi shart.
 * API: window.Legal { openOffer(section), openCookieSettings(), needsAccept(user), ensureAccepted(user), setApi(fn), consentCheckbox(form) }
 *      window.AgrarCookies { get(), allowed('analytics'|'functional'), pref(key[, value]) }
 */
(function () {
    'use strict';
    var OFFER_VERSION = 'v1.0-2026', OFFER_DATE = '2026-12-10';
    var COOKIE_KEY = 'agrargo_cookie_consent_v1', PREF_REGION = 'agrargo_pref_region';
    var tr = function (k, a, b) { return typeof window.T === 'function' ? window.T(k, a, b) : String(k).replace('{0}', a).replace('{1}', b); };
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

    // ---------------- OFFERTA MATNI (9 bo'lim) ----------------
    var SECTIONS = [
        { id: 'general', title: '1. Umumiy qoidalar va qonunchilik asosi', p: [
            "Ushbu hujjat O'zbekiston Respublikasi Fuqarolik kodeksining 369-moddasi (Ofertaga taklif etish. Ommaviy oferta) va 370-moddasi (Aksept), «Elektron tijorat to'g'risida»gi O'zbekiston Respublikasi Qonuni (O'RQ-792-son, 2022-yil 29-sentabr) hamda «Iste'molchilarning huquqlarini himoya qilish to'g'risida»gi Qonun (221-I-son, 1996-yil 26-aprel) talablariga muvofiq ishlab chiqilgan rasmiy ommaviy oferta hisoblanadi.",
            "Foydalanuvchi platformada ro'yxatdan o'tish tugmasini bosishi, «Foydalanish shartlariga roziman» belgisini qo'yishi yoki platforma xizmatlaridan amalda foydalanishi Fuqarolik kodeksining 370-moddasiga ko'ra ofertaning to'liq va shartsiz aksepti (qabul qilinishi) hisoblanadi."] },
        { id: 'terms', title: '2. Asosiy tushunchalar', list: true, p: [
            "Platforma (AgrarGo) — qishloq xo'jaligi mahsulotlari savdosi, yuk tashish logistikasi, tara ijarasi va xavfsiz to'lov xizmatlarini taqdim etuvchi elektron platforma (veb-sayt va Telegram Mini App).",
            "Fermer / Ishlab chiqaruvchi — platformada qishloq xo'jaligi mahsulotini sotuvga qo'yuvchi foydalanuvchi.",
            "Xaridor (Market / Ulgurji savdogar) — mahsulotni platforma orqali xarid qiluvchi foydalanuvchi.",
            "Haydovchi / Logistika ijrochisi — yukni tashishni amalga oshiruvchi foydalanuvchi.",
            "Hududiy Agent — platforma nomidan hududda mahsulotni qabul qilish, tekshirish va hujjatlashtirishda ishtirok etuvchi vakil.",
            "Kafolatli to'lov hisob — xaridor to'lagan mablag'ni bitim shartlari bajarilguncha ushlab turish uchun mo'ljallangan hisob (hozircha sinov/demo rejimida simulyatsiya qilinadi).",
            "Pre-Harvest (Forvard buyurtma) — hosil yig'ilishidan oldin kelishilgan narxda avans to'lab mahsulotni oldindan bron qilish.",
            "Tara ijarasi — standart yashik va poddonlarni garov (depozit) evaziga vaqtincha ijaraga olish xizmati.",
            "QR-Markirovka Pasporti — partiyaning Brutto/Tara/Netto vazni, navi va tarozi ma'lumotlarini o'z ichiga olgan QR-kodli elektron pasport."] },
        { id: 'subject', title: '3. Platforma xizmatlari predmeti', p: [
            "AgrarGo qishloq xo'jaligi mahsulotlarini ishlab chiqaruvchi va xaridor o'rtasida vositachilarsiz elektron savdo, yuk tashish logistikasi, standartlashtirilgan qadoq (tara) ijarasi va to'lov hisob-kitobi xizmatlarini taqdim etadi. Hozirgi sinov/demo rejimida to'lovlar va Kafolatli to'lov hisob-kitobi simulyatsiya qilinadi."] },
        { id: 'metrology', title: '4. Standartlashtirish, metrologiya va sifat talablari', p: [
            "Platformada barcha o'lchovlar faqat Xalqaro birliklar tizimi (kg, tonna, mm — GOST 8.417) asosida yuritiladi.",
            "Sotuvchi mahsulotning Brutto va Netto vazni, navdorligi (Oliy, 1-nav, 2-nav) hamda tarozi qiyoslash ma'lumotlari (O'z DSt 8.003:2005) to'g'riligi uchun javobgardir."] },
        { id: 'payments', title: "5. To'lovlar va Kafolatli to'lov (xavfsiz bitim) tartibi", p: [
            "Sinov/demo rejimida to'lovlar va Kafolatli to'lov hisob-kitobi simulyatsiya qilinadi: haqiqiy pul mablag'lari ko'chirilmaydi va haqiqiy to'lov provayderi ulanmagan. Haqiqiy to'lov provayderi ulangach, xaridor to'lagan mablag' mahsulot kelishilgan sifat va vaznda yetkazib berilgunga qadar Kafolatli to'lov hisobida saqlanadi.",
            "Pre-Harvest (oldindan bron qilish): xaridor kelishilgan summaning 10%–30% miqdorida avans kiritadi, qoldiq summa yuk ortilganda to'lanadi. Fors-major holatlaridan tashqari sotuvchi aybi bilan mahsulot yetkazilmasa, avans xaridorga 100% qaytariladi."] },
        { id: 'tare', title: "6. Tara (yashik va poddon) ijarasi qoidalari (GOST 17812-72 / GOST 21133-87)", p: [
            "Ijaraga olingan standart tara uchun garov (depozit) ijara davomida muzlatiladi (sinov rejimida simulyatsiya qilinadi). Tara butun holatda qaytarilganda garov summasi 100% qaytariladi. Tara shikastlangan yoki yo'qolgan deb belgilansa, garov summasi to'liq ushlab qolinadi va tara provayderiga o'tadi; zarar miqdoriga qarab qisman hisob-kitob qilish hozircha mavjud emas."] },
        { id: 'duties', title: "7. Tomonlarning huquq, majburiyatlari va javobgarligi", list: true, p: [
            "Foydalanuvchi platformaga kiritgan ma'lumotlarning (mahsulot, vazn, nav, hujjatlar, manzil) haqqoniyligi uchun javobgardir.",
            "Tomonlar yukni kelishilgan muddatda ortish, tashish va qabul qilish majburiyatini oladilar.",
            "Foydalanuvchilar platforma qoidalariga rioya etishi, boshqa foydalanuvchilarga zarar yetkazuvchi harakatlardan o'zini tiyishi shart.",
            "Qoidalar buzilganda platforma xizmatdan foydalanish huquqini cheklashi yoki to'xtatishi mumkin."] },
        { id: 'privacy', title: "8. Shaxsga doir ma'lumotlarni himoya qilish", p: [
            "Foydalanuvchining shaxsiy ma'lumotlariga ishlov berish «Shaxsga doir ma'lumotlar to'g'risida»gi O'zbekiston Respublikasi Qonuni (O'RQ-547-son, 2019-yil 2-iyul, 18 va 21-moddalar) talablariga qat'iy rioya qilgan holda amalga oshiriladi.",
            "Cookie fayllaridan foydalanish tartibi va tanlov imkoniyati «Cookie sozlamalari» oynasida berilgan."] },
        { id: 'disputes', title: '9. Nizolarni hal etish va fors-major', p: [
            "Nizolar avvalo muzokaralar va platforma arbitraji (foto/video dalillar va QR-pasport asosida), kelishuvga erishilmaganda esa O'zbekiston Respublikasi qonunchiligiga muvofiq sud tartibida hal etiladi.",
            "Tomonlar o'z nazoratidan tashqaridagi favqulodda va oldini olib bo'lmaydigan holatlar (fors-major) yuz berganda majburiyatlarni bajarmaganlik uchun javobgar bo'lmaydi; bunday holat tegishli dalillar bilan tasdiqlanishi kerak."] }
    ];

    var api = null; // (method, path, body) => Promise; host (app.js / tg-app.js) beradi
    function setApi(fn) { api = fn; }
    function getApi() { return api || window.__legalApi || null; }

    // ---------------- Umumiy modal ----------------
    var openModal = null;
    function closeModal() { if (openModal) { openModal.remove(); openModal = null; document.documentElement.classList.remove('lg-lock'); } }
    function modal(title, sub, bodyNode, footNode, cls) {
        closeModal();
        var ov = el('div', 'lg-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
        var card = el('div', ['lg-card', cls || ''].join(' '));
        var head = el('div', 'lg-head');
        var ht = el('div', 'lg-head-t'); ht.appendChild(el('h2', '', title)); if (sub) ht.appendChild(el('p', '', sub)); head.appendChild(ht);
        var x = el('button', 'lg-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', tr('Yopish')); x.onclick = closeModal; head.appendChild(x);
        card.appendChild(head); card.appendChild(bodyNode); if (footNode) card.appendChild(footNode);
        ov.appendChild(card);
        ov.addEventListener('mousedown', function (e) { if (e.target === ov && !ov.dataset.locked) closeModal(); });
        document.body.appendChild(ov); openModal = ov; document.documentElement.classList.add('lg-lock');
        return ov;
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openModal && !openModal.dataset.locked) closeModal(); });

    // ---------------- OFFERTA OYNASI ----------------
    /** section: bo'lim id (masalan 'privacy'); opts.accept: { onDone } — yangi versiyani qayta tasdiqlash rejimi */
    function openOffer(section, opts) {
        opts = opts || {};
        var body = el('div', 'lg-body');
        var toc = el('nav', 'lg-toc'); toc.setAttribute('aria-label', tr('Mundarija'));
        var text = el('article', 'lg-text');
        SECTIONS.forEach(function (s) {
            var a = el('button', 'lg-toc-b', tr(s.title)); a.type = 'button';
            a.onclick = function () { var t = text.querySelector('#lg-s-' + s.id); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
            toc.appendChild(a);
            var sec = el('section', 'lg-sec'); sec.id = 'lg-s-' + s.id;
            sec.appendChild(el('h3', '', tr(s.title)));
            if (s.list) { var ul = el('ul', ''); s.p.forEach(function (p) { ul.appendChild(el('li', '', tr(p))); }); sec.appendChild(ul); }
            else s.p.forEach(function (p) { sec.appendChild(el('p', '', tr(p))); });
            text.appendChild(sec);
        });
        body.appendChild(toc); body.appendChild(text);
        var foot = null;
        if (opts.accept) {
            foot = el('div', 'lg-foot');
            var msg = el('p', 'lg-msg'); msg.setAttribute('role', 'alert');
            var ok = el('button', 'lg-btn lg-btn-primary', tr('Qabul qilaman')); ok.type = 'button';
            ok.onclick = async function () {
                var call = getApi(); if (!call) return; ok.disabled = true; msg.textContent = '';
                try { await call('POST', '/offer/accept', { version: OFFER_VERSION, accept: true, context: opts.accept.context || 'RE_ACCEPT' }); closeModal(); toast(tr('Offerta qabul qilindi')); if (opts.accept.onDone) opts.accept.onDone(); }
                catch (e) { msg.textContent = (e && e.status === 409) ? tr("Offerta matni yangilangan. Sahifani yangilab, qayta urinib ko'ring.") : tr("Offertani qabul qilib bo'lmadi. Qayta urinib ko'ring."); ok.disabled = false; }
            };
            foot.appendChild(msg); foot.appendChild(ok);
        }
        var ov = modal(tr('AgrarGo Foydalanish shartlari'), tr('Versiya: {0}', OFFER_VERSION) + ' · ' + tr('Kuchga kirgan sana: {0}', OFFER_DATE), body, foot, 'lg-offer');
        if (opts.accept) ov.dataset.locked = '1'; // yangi versiyani ko'rmasdan yopib bo'lmaydi (✕ — keyinroq)
        if (opts.accept) { var xb = ov.querySelector('.lg-x'); xb.onclick = function () { closeModal(); }; }
        if (section) setTimeout(function () { var t = text.querySelector('#lg-s-' + section); if (t) t.scrollIntoView({ block: 'start' }); }, 30);
    }

    // ---------------- Aksept holati ----------------
    function needsAccept(u) {
        if (!u) return false;
        if (typeof u.offerRequired === 'boolean') return u.offerRequired;
        return !(u.offerAccepted && u.offerVersion === OFFER_VERSION);
    }
    var prompting = false;
    function promptAccept(ctx) {
        if (prompting || !getApi()) return; prompting = true;
        var body = el('div', 'lg-body lg-body-s');
        body.appendChild(el('p', 'lg-lead', tr("Foydalanish shartlari yangi versiyasi ({0}) chiqdi. Platformadan foydalanishni davom ettirish uchun uni o'qib chiqing va qayta tasdiqlang.", OFFER_VERSION)));
        var foot = el('div', 'lg-foot');
        var read = el('button', 'lg-btn', tr('Offerta bilan tanishish')); read.type = 'button';
        read.onclick = function () { openOffer(null, { accept: { context: ctx || 'RE_ACCEPT', onDone: function () { prompting = false; } } }); };
        foot.appendChild(read);
        var ov = modal(tr('Offerta yangilandi'), tr('Versiya: {0}', OFFER_VERSION), body, foot, 'lg-small');
        ov.dataset.locked = '1';
        ov.querySelector('.lg-x').onclick = function () { prompting = false; closeModal(); };
    }
    function ensureAccepted(user, ctx) { if (needsAccept(user)) promptAccept(ctx || 'LOGIN'); }

    // Server 403 OFFER_REQUIRED qaytarsa (birinchi e'lon / bitim / to'lov) — aksept oynasi ochiladi
    if (window.fetch && !window.__lgFetch) {
        window.__lgFetch = true;
        var orig = window.fetch.bind(window);
        window.fetch = function () {
            return orig.apply(null, arguments).then(function (res) {
                if (res.status === 403) res.clone().json().then(function (j) { if (j && j.code === 'OFFER_REQUIRED') promptAccept('ACTION'); }).catch(function () { /* */ });
                return res;
            });
        };
    }

    // ---------------- Ro'yxatdan o'tish checkboxi ----------------
    var CONSENT_FORMS = ['register-form', 'register-driver-form', 'register-market-form', 'register-consumer-form'];
    var PH1 = '\u0001', PH2 = '\u0002';
    function consentCheckbox(form) {
        if (!form || form.querySelector('.lg-consent')) return;
        var btn = form.querySelector('.auth-submit'); if (!btn) return;
        var wrap = el('div', 'lg-consent');
        var lab = el('label', 'lg-consent-l');
        var cb = el('input'); cb.type = 'checkbox'; cb.className = 'lg-consent-cb'; cb.setAttribute('data-offer-cb', '1');
        var txt = el('span', 'lg-consent-t');
        var err = el('p', 'lg-consent-err'); err.hidden = true; err.setAttribute('role', 'alert');
        function paint() {
            txt.replaceChildren();
            var parts = tr("Men {0} va {1} shartlari bilan tanishdim va ularni to'liq qabul qilaman.", PH1, PH2).split(/(\u0001|\u0002)/);
            parts.forEach(function (p) {
                if (p === PH1 || p === PH2) {
                    var a = el('a', 'lg-link', p === PH1 ? tr('Foydalanish shartlari') : tr('Maxfiylik siyosati')); a.href = '#'; a.setAttribute('data-lg', p === PH1 ? 'offer' : 'privacy');
                    a.onclick = function (e) { e.preventDefault(); e.stopPropagation(); openOffer(p === PH1 ? null : 'privacy'); };
                    txt.appendChild(a);
                } else if (p) txt.appendChild(document.createTextNode(p));
            });
            err.textContent = tr('Davom etish uchun offerta shartlarini qabul qiling.');
        }
        paint(); lab.appendChild(cb); lab.appendChild(txt); wrap.appendChild(lab); wrap.appendChild(err);
        btn.parentNode.insertBefore(wrap, btn);
        function sync() { btn.disabled = !cb.checked; err.hidden = true; }
        cb.addEventListener('change', sync); sync();
        // Belgilanmagan holda yuborishga yo'l qo'ymaydi (Enter bilan ham)
        form.addEventListener('submit', function (e) { if (!cb.checked) { e.preventDefault(); e.stopImmediatePropagation(); err.hidden = false; } }, true);
        form.addEventListener('reset', function () { setTimeout(function () { cb.checked = false; sync(); }, 0); });
        document.addEventListener('i18n:change', paint);
    }
    function initConsent() { CONSENT_FORMS.forEach(function (id) { consentCheckbox(document.getElementById(id)); }); }

    // ---------------- COOKIE ----------------
    function readConsent() {
        try { var o = JSON.parse(localStorage.getItem(COOKIE_KEY)); if (o && o.v === 1) return o; } catch (e) { /* */ }
        return null;
    }
    function writeConsent(c) {
        var rec = { v: 1, necessary: true, analytics: !!c.analytics, functional: !!c.functional, at: new Date().toISOString() };
        try { localStorage.setItem(COOKIE_KEY, JSON.stringify(rec)); } catch (e) { /* */ }
        try {
            var val = encodeURIComponent(['n=1', 'a=' + (rec.analytics ? 1 : 0), 'f=' + (rec.functional ? 1 : 0), 'v=1'].join('&'));
            var parts = [[COOKIE_KEY, val].join('='), 'path=/', 'max-age=31536000', 'SameSite=Lax'];
            if (location.protocol === 'https:') parts.push('Secure');
            document.cookie = parts.join('; ');
        } catch (e) { /* */ }
        if (!rec.functional) { try { localStorage.removeItem(PREF_REGION); } catch (e) { /* */ } } // rozilik qaytarilsa afzalliklar o'chadi
        document.dispatchEvent(new CustomEvent('agrargo:cookie-consent', { detail: rec }));
        return rec;
    }
    var AgrarCookies = {
        get: readConsent,
        allowed: function (cat) { if (cat === 'necessary') return true; var c = readConsent(); return !!(c && c[cat]); },
        /** Funksional afzallik (faqat rozilik bo'lsa saqlanadi) */
        pref: function (key, val) {
            try {
                if (val === undefined) return this.allowed('functional') ? localStorage.getItem('agrargo_pref_' + key) : null;
                if (this.allowed('functional')) localStorage.setItem('agrargo_pref_' + key, String(val));
            } catch (e) { /* */ }
            return null;
        }
    };
    window.AgrarCookies = AgrarCookies;

    var banner = null;
    function hideBanner() { if (banner) { banner.remove(); banner = null; } }
    function showBanner() {
        hideBanner();
        banner = el('div', 'lg-ck'); banner.setAttribute('role', 'region'); banner.setAttribute('aria-label', 'Cookie');
        banner.appendChild(el('p', 'lg-ck-t', tr("🍪 Sayt ishlashi uchun zarur ma'lumotlar (kirish tokeni, til, savat) brauzeringizda saqlanadi, roziligingiz bilan esa tanlagan hududingiz ham eslab qolinadi. Hozircha analitika skripti ishlatilmaydi («Shaxsga doir ma'lumotlar to'g'risida»gi Qonun, O'RQ-547).")));
        var row = el('div', 'lg-ck-r');
        var all = el('button', 'lg-btn lg-btn-primary', tr('Barchasini qabul qilish')); all.type = 'button';
        all.onclick = function () { writeConsent({ analytics: true, functional: true }); hideBanner(); };
        var nec = el('button', 'lg-btn lg-btn-ghost', tr('Faqat zaruriylari')); nec.type = 'button';
        nec.onclick = function () { writeConsent({ analytics: false, functional: false }); hideBanner(); };
        var set = el('button', 'lg-ck-link', tr('Sozlamalar')); set.type = 'button'; set.onclick = openCookieSettings;
        row.appendChild(all); row.appendChild(nec); row.appendChild(set); banner.appendChild(row);
        document.body.appendChild(banner);
    }
    function openCookieSettings() {
        var cur = readConsent() || { analytics: false, functional: false };
        var body = el('div', 'lg-body lg-body-s');
        body.appendChild(el('p', 'lg-lead', tr("Shaxsga doir ma'lumotlar to'g'risidagi Qonun (O'RQ-547-son, 2019-yil 2-iyul) talablariga muvofiq sizga tanlov huquqi beriladi. Tanlovingizni istalgan vaqtda footerdagi «Cookie sozlamalari» havolasi orqali o'zgartirishingiz yoki qaytarib olishingiz mumkin.")));
        var state = { analytics: !!cur.analytics, functional: !!cur.functional };
        function row(title, desc, key) {
            var r = el('div', 'lg-cat'); var t = el('div', 'lg-cat-t'); t.appendChild(el('b', '', tr(title))); t.appendChild(el('span', '', tr(desc))); r.appendChild(t);
            if (!key) { r.appendChild(el('span', 'lg-on', tr('Doim yoqilgan'))); }
            else {
                var sw = el('button', 'lg-sw'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-label', tr(title));
                var paint = function () { sw.setAttribute('aria-checked', String(state[key])); sw.classList.toggle('on', state[key]); };
                sw.onclick = function () { state[key] = !state[key]; paint(); }; paint(); r.appendChild(sw);
            }
            return r;
        }
        body.appendChild(row('Zaruriy Cookie fayllar', "Avtorizatsiya tokeni, til (uz/ru/en), savat va xavfsizlik uchun. Doim yoqilgan, o'chirib bo'lmaydi. Eslatma: sahifa ko'rinishi uchun uslub, shrift va ikonkalar uchinchi tomon CDN serverlaridan yuklanadi.", null));
        body.appendChild(row('Tahliliy (Analytics) Cookie fayllar', "Hozircha analitika skripti ulanmagan, shuning uchun bu tanlov hech qanday ma'lumot yig'maydi. Kelajakda ulansa, faqat roziligingiz bilan ishlaydi.", 'analytics'));
        body.appendChild(row('Funksional va afzallik Cookie fayllari', 'Faqat oxirgi tanlangan hududni eslab qolish uchun (brauzeringizda saqlanadi).', 'functional'));
        var foot = el('div', 'lg-foot lg-foot-row');
        var all = el('button', 'lg-btn', tr('Barchasini qabul qilish')); all.type = 'button';
        all.onclick = function () { writeConsent({ analytics: true, functional: true }); done(); };
        var save = el('button', 'lg-btn lg-btn-primary', tr('Saqlash')); save.type = 'button';
        save.onclick = function () { writeConsent(state); done(); };
        function done() { closeModal(); hideBanner(); toast(tr('Cookie sozlamalari saqlandi')); }
        foot.appendChild(all); foot.appendChild(save);
        modal(tr('Cookie sozlamalari'), null, body, foot, 'lg-small');
    }

    function toast(msg) {
        var t = el('div', 'lg-toast', msg); t.setAttribute('role', 'status'); document.body.appendChild(t);
        setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 2600);
    }

    // Funksional afzallik: oxirgi tanlangan hudud (faqat rozilik bo'lsa)
    document.addEventListener('change', function (e) {
        var s = e.target; if (s && s.matches && s.matches('select[data-regions]') && s.value) AgrarCookies.pref('region', s.value);
    });
    document.addEventListener('focusin', function (e) {
        var s = e.target; if (s && s.matches && s.matches('select[data-regions]') && !s.value) {
            var v = AgrarCookies.pref('region'); if (v && Array.prototype.some.call(s.options, function (o) { return o.value === v; })) s.value = v;
        }
    });

    function init() {
        initConsent();
        if (!readConsent()) showBanner();
        document.addEventListener('i18n:change', function () { if (banner) showBanner(); });
        if (location.hash === '#offer') openOffer(); else if (location.hash === '#privacy') openOffer('privacy');
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

    window.Legal = { openOffer: openOffer, openCookieSettings: openCookieSettings, needsAccept: needsAccept, ensureAccepted: ensureAccepted, setApi: setApi, consentCheckbox: consentCheckbox, version: OFFER_VERSION };
})();
