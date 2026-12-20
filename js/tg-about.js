/* ===== Telegram Mini App: «AgrarGo haqida» bloki (landing pastki qismining mobil ko'rinishi) + "Yuqoriga chiqish" tugmasi =====
 * Bozor ro'yxati tagida: Muammo/Yechim, Qadamlar (akkordeon), Tariflar (yon tomonga yopishuvchi kartalar), Natijalar (sanash).
 * Matnlar landing bilan bir xil o'zbekcha kalitlar — i18n (T) ularni uz/ru/en ga tarjima qiladi. */
(function () {
    'use strict';
    var T = function (k) { return window.T ? window.T(k) : k; };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

    var PS = {
        bad: { t: "An'anaviy Bozor Muammolari", i: [["Monopolvositalar:", " Dehqon yerida yetishtirgan hosilini olib-sotarlarga arzon berishga majbur."], ["Shaffof bo'lmagan narxlar:", " Real talab va narxlardan dehqonning vaqtida xabari bo'lmaydi."], ["Ombor yo'qligi:", " Narx past paytda mahsulotni saqlolmay arzon sotish yoki buzib qo'yish."]] },
        good: { t: 'AgrarGo Raqamli Yechimi', i: [["To'g'ridan-to'g'ri B2B savdo:", " Vositachilarsiz adolatli narxdagi savdo zanjiri."], ["Real vaqt ma'lumotlari:", " Bozor narxlari va talab dinamikasini onlayn kuzatish."], ["Ombor xavfsizligi:", " Hosilni omborga joylab, yuqori narxda sotish orqali yuqori daromad."]] }
    };
    var STEPS = {
        farmer: [["Ro'yxatdan o'ting", "Telefon raqam bilan bepul ro'yxatdan o'ting va xo'jalik ma'lumotlarini kiriting."], ["E'lon joylang", "Mahsulot turi, miqdori va narxini kiriting. Do'konlar e'loningizni darhol ko'radi."], ["Bronni tasdiqlang", "Market bron qilgach tasdiqlang: yuk tashish buyurtmasi avtomatik yaratiladi."], ["Pulni oling", "Yuk yetkazilgach Escrow'da saqlangan mablag' hisobingizga o'tadi."]],
        driver: [["Profilni to'ldiring", "Transport turi, davlat raqami, yuk sig'imi va faoliyat hududini kiriting."], ["Yukni tanlang", "To'lovi Escrow'da kafolatlangan yuklar ro'yxatidan o'zingizga mosini oling."], ["Yo'lga chiqing", "GPS kuzatuv va ELD jurnali harakatingizni avtomatik yozib boradi."], ["Yetkazing", "Yukni topshiring: yetkazish tasdiqlanadi va hamma tomonga xabar boradi."]],
        market: [["Katalogdan tanlang", "Fermerlarning e'lonlarini kategoriya, hudud va narx bo'yicha filtrlang."], ["Bron qiling", "Kerakli miqdorni band qiling: narx bron paytida qotiriladi."], ["Escrow'ga to'lang", "Pul yuk yetkazilguncha xavfsiz saqlanadi: fermer ham, siz ham himoyadasiz."], ["Qabul qiling", "Yukni xaritada kuzating, qabul qilib tasdiqlang va fikringizni qoldiring."]]
    };
    var ROLES = [['farmer', 'Fermer'], ['driver', 'Haydovchi'], ['market', 'Market']];
    var TARIFFS = [
        { n: 'Bron yuki', d: "Fermerdan marketgacha to'g'ridan-to'g'ri reys.", f: ["Narx haydovchi bilan shaffof kelishiladi", "Escrow orqali kafolatlangan to'lov", "GPS kuzatuv va ELD jurnali", "Telegram xabarnomalar"], b: "Narx so'rash" },
        { n: 'Omborxona yuki', d: "Omborxonadan marketga: saralangan va shtrix-kodli mahsulot.", f: ["Xizmat haqi buyurtma summasidan foiz sifatida", "Sifat nazorati, saralash va qadoqlash", "Dispetcher yuklab tasdiqlaydi", "Escrow, GPS va ELD birga"], b: "Narx so'rash", hot: 'Eng mashhur' },
        { n: 'Korporativ', d: "Tarmoq do'konlari va doimiy buyurtmalar uchun.", f: ["Individual shartlar va hajm chegirmalari", "Doimiy shartnoma va takroriy buyurtma", "Shaxsiy menejer", "Hisobot va integratsiya"], b: "Bog'lanish" }
    ];
    var STATS = [['150+', 'Faol Fermerlar'], ['45+', 'ELD Transporterlar'], ['30%', 'Tejalgan Xarajatlar'], ['12 Tonna', 'Kunlik Yetkazish']];

    function head(tag, title, sub) { var h = el('div', 'ab-head'); h.appendChild(el('span', 'ab-tag', T(tag))); h.appendChild(el('h3', 'ab-h', T(title))); if (sub) h.appendChild(el('p', 'ab-sub', T(sub))); return h; }

    function problem() {
        var s = el('section', 'ab-sec'); s.appendChild(head('Muammo va Yechim', 'Nega AgrarGo sektor uchun inqilobiy?', 'Eski tizim keltiradigan zararlar va biz joriy etayotgan zamonaviy raqamli afzalliklar.'));
        ['bad', 'good'].forEach(function (k) {
            var d = PS[k], c = el('article', 'ab-cap ab-' + k), hd = el('div', 'ab-cap-h'); hd.appendChild(el('span', 'ab-cap-k', T(k === 'bad' ? 'Muammo' : 'Yechim'))); hd.appendChild(el('h4', '', T(d.t))); c.appendChild(hd);
            var ul = el('ul', 'ab-list'); d.i.forEach(function (it) { var li = el('li'); li.appendChild(el('b', '', T(it[0]))); li.appendChild(document.createTextNode(T(it[1]))); ul.appendChild(li); }); c.appendChild(ul); s.appendChild(c);
        });
        return s;
    }
    function how() {
        var s = el('section', 'ab-sec'); s.appendChild(head('Qadamlar', 'Tizim qanday ishlaydi?', "O'z rolingizni tanlang: har biri uchun jarayon 4 ta sodda qadamdan iborat."));
        var chips = el('div', 'ab-chips'), list = el('ol', 'ab-steps'), cur = 'farmer';
        function paint() {
            Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.r === cur)); });
            list.replaceChildren();
            STEPS[cur].forEach(function (st, i) {
                var li = el('li', 'ab-step' + (i === 0 ? ' is-open' : '')); li.setAttribute('role', 'button'); li.tabIndex = 0; li.setAttribute('aria-expanded', String(i === 0));
                li.appendChild(el('span', 'ab-num', '0' + (i + 1))); li.appendChild(el('span', 'ab-st', T(st[0]))); li.appendChild(el('p', 'ab-sp', T(st[1])));
                var open = function () { Array.prototype.forEach.call(list.children, function (x) { var o = x === li; x.classList.toggle('is-open', o); x.setAttribute('aria-expanded', String(o)); }); };
                li.addEventListener('click', open); li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
                list.appendChild(li);
            });
        }
        ROLES.forEach(function (r) { var b = el('button', 'ab-chip', T(r[1])); b.type = 'button'; b.dataset.r = r[0]; b.onclick = function () { cur = r[0]; paint(); }; chips.appendChild(b); });
        paint(); s.appendChild(chips); s.appendChild(list); return s;
    }
    function tariffs() {
        var s = el('section', 'ab-sec'); s.appendChild(head('Logistika Tariflari', "Shaffof tariflar, yashirin to'lovlarsiz", "Yuk tashish turini tanlang. Aniq narx masofa, yuk og'irligi va mavsumga qarab hisoblanadi."));
        var row = el('div', 'ab-snap');
        TARIFFS.forEach(function (t) {
            var c = el('article', 'ab-tar' + (t.hot ? ' is-hot' : '')); if (t.hot) c.appendChild(el('span', 'ab-hot', T(t.hot)));
            c.appendChild(el('h4', '', T(t.n))); c.appendChild(el('p', 'ab-sub', T(t.d)));
            var ul = el('ul', 'ab-list ab-tick'); t.f.forEach(function (f) { ul.appendChild(el('li', '', T(f))); }); c.appendChild(ul);
            var b = el('a', 'ab-btn', T(t.b)); b.href = 'https://t.me/agrargobot'; b.setAttribute('role', 'button'); c.appendChild(b); row.appendChild(c);
        });
        s.appendChild(row); return s;
    }
    function stats() {
        var s = el('section', 'ab-sec'); s.appendChild(head('Natijalar', "Raqamlarda AgrarGo Ta'siri", "Hududiy agrar logistikani raqamlashtirish ko'rsatkichlari."));
        var g = el('div', 'ab-stats'), nums = [];
        STATS.forEach(function (st, i) { var c = el('div', 'ab-stat'); c.dataset.i = String(i); var n = el('b', 'ab-n', st[0]); c.appendChild(n); c.appendChild(el('span', '', T(st[1]))); g.appendChild(c); nums.push(n); });
        s.appendChild(g);
        function count(n) {
            if (n.__c) return; n.__c = true; var txt = n.textContent, m = txt.match(/\d+/); if (!m || reduce) return;
            var end = +m[0], t0 = performance.now();
            (function step(now) { var k = Math.min(1, (now - t0) / 1400), e = 1 - Math.pow(1 - k, 3); n.textContent = txt.replace(m[0], String(Math.round(end * e))); if (k < 1) requestAnimationFrame(step); else n.textContent = txt; })(t0);
        }
        if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { count(e.target); io.unobserve(e.target); } }); }, { threshold: .6 }); nums.forEach(function (n) { io.observe(n); }); }
        return s;
    }
    function build() { var w = el('div', 'ab'); w.id = 'tg-about'; [problem, how, tariffs, stats].forEach(function (f) { w.appendChild(f()); }); return w; }

    // ---------- Yuqoriga chiqish tugmasi (barcha ekran o'lchamlarida) ----------
    function mountTop() {
        if (document.getElementById('tg-top-btn')) return;
        var b = el('button', 'tg-up'); b.type = 'button'; b.id = 'tg-top-btn'; b.setAttribute('aria-label', T('Yuqoriga chiqish'));
        b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
        document.body.appendChild(b);
        b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });
        var on = false, tick = false;
        function upd() { tick = false; var s = (window.scrollY || document.documentElement.scrollTop || 0) > Math.max(500, window.innerHeight * .7); if (s !== on) { on = s; b.classList.toggle('is-on', s); } }
        window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
    }
    window.TGAbout = { build: build, mountTop: mountTop };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountTop); else mountTop();
})();
