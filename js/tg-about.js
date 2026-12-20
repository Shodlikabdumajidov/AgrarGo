/* ===== Telegram Mini App: «AgrarGo haqida» bloki (landing pastki qismining mobil ko'rinishi) + "Yuqoriga chiqish" tugmasi =====
 * Bozor ro'yxati tagida: Muammo/Yechim, Qadamlar (akkordeon), Ob-havo, Tariflar (yon tomonga yopishuvchi kartalar), Natijalar (sanash), Hamkorlar, Fikrlar (jonli + sharh qoldirish), FAQ.
 * Matnlar landing bilan bir xil o'zbekcha kalitlar — i18n (T) ularni uz/ru/en ga tarjima qiladi. */
(function () {
    'use strict';
    var T = function (k) { var a = Array.prototype.slice.call(arguments, 1); if (window.T) return window.T.apply(null, [k].concat(a)); return String(k).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); };
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

    var PS = {
        bad: { t: "An'anaviy Bozor Muammolari", i: [["Monopolvositalar:", " Dehqon yerida yetishtirgan hosilini olib-sotarlarga arzon berishga majbur."], ["Shaffof bo'lmagan narxlar:", " Real talab va narxlardan dehqonning vaqtida xabari bo'lmaydi."], ["Ombor yo'qligi:", " Narx past paytda mahsulotni saqlolmay arzon sotish yoki buzib qo'yish."]] },
        good: { t: 'AgrarGo Raqamli Yechimi', i: [["To'g'ridan-to'g'ri B2B savdo:", " Vositachilarsiz adolatli narxdagi savdo zanjiri."], ["Real vaqt ma'lumotlari:", " Bozor narxlari va talab dinamikasini onlayn kuzatish."], ["Ombor xavfsizligi:", " Hosilni omborga joylab, yuqori narxda sotish orqali yuqori daromad."]] }
    };
    var STEPS = {
        farmer: [["Ro'yxatdan o'ting", "Telefon raqam bilan bepul ro'yxatdan o'ting va xo'jalik ma'lumotlarini kiriting."], ["E'lon joylang", "Mahsulot turi, miqdori va narxini kiriting. Do'konlar e'loningizni darhol ko'radi."], ["Bronni tasdiqlang", "Market bron qilgach tasdiqlang: yuk tashish buyurtmasi avtomatik yaratiladi."], ["Pulni oling", "Yuk yetkazilgach Kafolat hisobida saqlangan mablag' hisobingizga o'tadi."]],
        driver: [["Profilni to'ldiring", "Transport turi, davlat raqami, yuk sig'imi va faoliyat hududini kiriting."], ["Yukni tanlang", "To'lovi Kafolat hisobida kafolatlangan yuklar ro'yxatidan o'zingizga mosini oling."], ["Yo'lga chiqing", "GPS kuzatuv va ELD jurnali harakatingizni avtomatik yozib boradi."], ["Yetkazing", "Yukni topshiring: yetkazish tasdiqlanadi va hamma tomonga xabar boradi."]],
        market: [["Katalogdan tanlang", "Fermerlarning e'lonlarini kategoriya, hudud va narx bo'yicha filtrlang."], ["Bron qiling", "Kerakli miqdorni band qiling: narx bron paytida qotiriladi."], ["Kafolat hisobiga to'lang", "Pul yuk yetkazilguncha xavfsiz saqlanadi: fermer ham, siz ham himoyadasiz."], ["Qabul qiling", "Yukni xaritada kuzating, qabul qilib tasdiqlang va fikringizni qoldiring."]]
    };
    var ROLES = [['farmer', 'Fermer'], ['driver', 'Haydovchi'], ['market', 'Market']];
    var TARIFFS = [
        { n: "To'g'ridan-to'g'ri yuk", d: "Fermerdan marketgacha to'g'ridan-to'g'ri reys.", f: ["Narx haydovchi bilan shaffof kelishiladi", "Kafolatli to'lov (yuk yetgach pul sizga beriladi)", "GPS kuzatuv va ELD jurnali", "Telegram xabarnomalar"], b: "Narx so'rash" },
        { n: 'Ombordan yetkazish', d: "Omborxonadan marketga: saralangan va shtrix-kodli mahsulot.", f: ["Xizmat haqi buyurtma summasidan foiz sifatida", "Sifat nazorati, saralash va qadoqlash", "Dispetcher yuklab tasdiqlaydi", "Kafolatli to'lov, GPS va ELD birga"], b: "Narx so'rash", hot: 'Eng mashhur' },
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

    // ---------- Ob-havo (Open-Meteo; tarmoq bo'lmasa keshdan / zaxira ma'lumotdan) ----------
    var WX_COORDS = { 'Toshkent shahri': [41.31, 69.24], 'Toshkent viloyati': [41.47, 69.58], 'Andijon': [40.78, 72.34], 'Buxoro': [39.77, 64.42], "Farg'ona": [40.38, 71.78], 'Jizzax': [40.12, 67.83], 'Namangan': [41.0, 71.67], 'Navoiy': [40.1, 65.37], 'Qashqadaryo': [38.86, 65.79], "Qoraqalpog'iston": [42.46, 59.61], 'Samarqand': [39.65, 66.96], 'Sirdaryo': [40.49, 68.78], 'Surxondaryo': [37.22, 67.28], 'Xorazm': [41.55, 60.63] };
    function kind(c) {
        if (c >= 95) return { k: 'storm', e: '⛈️', t: 'Momaqaldiroq' };
        if (c >= 85 || (c >= 71 && c <= 77)) return { k: 'snow', e: '❄️', t: 'Qor' };
        if ((c >= 80 && c <= 82) || (c >= 61 && c <= 67)) return { k: 'rain', e: '🌧️', t: "Yomg'ir" };
        if (c >= 51 && c <= 57) return { k: 'rain', e: '🌦️', t: "Mayda yomg'ir" };
        if (c === 45 || c === 48) return { k: 'fog', e: '🌫️', t: 'Tuman' };
        if (c === 3) return { k: 'cloud', e: '☁️', t: 'Bulutli' };
        if (c === 1 || c === 2) return { k: 'part', e: '⛅', t: 'Qisman bulutli' };
        return { k: 'clear', e: '☀️', t: 'Ochiq' };
    }
    function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function fallback(region) {
        var HIGH = [4, 8, 15, 22, 28, 34, 36, 34, 29, 21, 13, 6], now = new Date(), days = [];
        var off = { 'Surxondaryo': 3, 'Qashqadaryo': 2, 'Buxoro': 2, "Qoraqalpog'iston": -2, 'Samarqand': -1, "Farg'ona": 1, 'Jizzax': 1, 'Navoiy': 1, 'Sirdaryo': 1 }[region] || 0;
        for (var i = 0; i < 5; i++) { var d = new Date(now.getTime() + i * 864e5), hi = HIGH[d.getMonth()] + off + [0, 1, -1, 2, 0][i]; days.push({ date: d.toISOString().slice(0, 10), code: 1, tmax: hi, tmin: hi - 11, precip: 0, snow: 0, wind: 14 }); }
        return days;
    }
    async function loadWx(region) {
        var key = 'agrargo_wx_' + region, cached = null;
        try { cached = JSON.parse(store(key)); } catch (e) { /* */ }
        if (cached && Date.now() - cached.at < 3 * 3600e3 && navigator.onLine !== false) return { days: cached.days, source: 'live' };
        var c = WX_COORDS[region] || WX_COORDS['Toshkent shahri'];
        try {
            var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, 7000);
            var res = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + c[0] + '&longitude=' + c[1] + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_speed_10m_max&timezone=Asia%2FTashkent&forecast_days=5&wind_speed_unit=kmh', { signal: ctl.signal });
            clearTimeout(to); if (!res.ok) throw new Error('http');
            var j = await res.json(), d = j.daily; if (!d || !d.time) throw new Error('bad');
            var days = d.time.map(function (t, i) { return { date: t, code: d.weather_code[i], tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i], precip: d.precipitation_sum[i] || 0, snow: d.snowfall_sum[i] || 0, wind: d.wind_speed_10m_max[i] || 0 }; }).slice(0, 5);
            store(key, JSON.stringify({ at: Date.now(), days: days })); return { days: days, source: 'live' };
        } catch (e) { if (cached && Date.now() - cached.at < 864e5) return { days: cached.days, source: 'cache' }; return { days: fallback(region), source: 'fallback' }; }
    }
    function advice(days, label, role) {
        var g = {}; days.forEach(function (d, i) {
            var k = kind(d.code).k, lab = label(d, i), add = function (key, x) { (g[key] = g[key] || { d: [], x: x }).d.push(lab); };
            if (k === 'storm') add('storm'); if (k === 'snow' || d.snow > .2) add('snow'); else if (k === 'rain' || d.precip >= 1) add('rain');
            if (d.tmin <= 0) add('frost', Math.round(d.tmin)); if (d.tmax >= 36) add('heat', Math.round(d.tmax)); if (d.wind >= 45) add('wind');
        });
        var o = [], j = function (x) { return x.d.join(', '); };
        if (g.storm) o.push(['danger', '⛈️', T("{0}: momaqaldiroq kutilmoqda. Yo'lga chiqishni kechiktirish yoki xavfsiz joyda to'xtash tavsiya etiladi.", j(g.storm))]);
        if (g.snow) o.push(['danger', '❄️', T("{0}: qor kutilmoqda. Yukni yopiq kuzovda tashish tavsiya etiladi, yo'llarda ehtiyot bo'ling.", j(g.snow))]);
        if (g.rain) o.push(['warn', '🌧️', T("{0}: yomg'ir kutilmoqda. Yukni yopiq kuzovda tashish tavsiya etiladi.", j(g.rain))]);
        if (g.frost) { o.push(['danger', '🥶', T("{0}: muzlama xavfi ({1}°C gacha). Yo'llarda muzlama xavfi bor, tezlikni kamaytiring.", j(g.frost), g.frost.x)]); if (role === 'FARMER') o.push(['warn', '🌱', T("Sovuqda nozik ekin va mahsulotlarni himoya qiling, tashishda izolyatsiyalangan kuzovdan foydalaning.")]); }
        if (g.heat) o.push(['warn', '🌡️', T("{0}: jazirama ({1}°C). Tez buziladigan mahsulotlarni sovutgichli yoki soyali kuzovda tashing.", j(g.heat), g.heat.x)]);
        if (g.wind) o.push(['warn', '💨', T("{0}: kuchli shamol kutilmoqda. Ochiq kuzovdagi yukni mahkam bog'lang.", j(g.wind))]);
        return o;
    }
    function weather(opts) {
        var s = el('section', 'ab-sec'); s.id = 'tg-about-wx';
        s.appendChild(head('Agro ob-havo', "Viloyatlar bo'yicha ob-havo va logistika maslahatlari", "Yomg'ir, qor yoki muzlama kutilsa, yukni qanday tashish kerakligini oldindan ko'rsatamiz."));
        var sel = el('select', 'ab-sel'); sel.setAttribute('aria-label', T('Viloyat'));
        Object.keys(WX_COORDS).forEach(function (r) { var o = el('option', '', r); o.value = r; sel.appendChild(o); });
        var saved = store('agrargo_wx_region'), reg = (saved && WX_COORDS[saved]) ? saved : (opts && WX_COORDS[opts.region] ? opts.region : 'Toshkent shahri'); sel.value = reg;
        var src = el('p', 'ab-sub ab-src'), body = el('div', 'ab-wx'); s.appendChild(sel); s.appendChild(src); s.appendChild(body);
        var loc = (window.I18N && window.I18N.lang) || 'uz', seq = 0, started = false;
        function name(d, i) { if (i === 0) return T('Bugun'); if (i === 1) return T('Ertaga'); var wd = new Date(d.date + 'T12:00:00').getDay(); if (loc === 'uz') return ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'][wd]; try { return new Date(d.date + 'T12:00:00').toLocaleDateString(loc, { weekday: 'short' }); } catch (e) { return d.date.slice(5); } }
        async function load() {
            var my = ++seq; body.replaceChildren(el('div', 'ab-skel'));
            var r = await loadWx(sel.value); if (my !== seq) return;
            src.textContent = r.source === 'live' ? T("Open-Meteo: jonli ma'lumot") : r.source === 'cache' ? T("Oxirgi saqlangan ma'lumot (tarmoq yo'q)") : T("Taxminiy zaxira ma'lumot (tarmoq yo'q)");
            var role = opts && opts.role, row = el('div', 'ab-days'), detail = el('div', 'ab-wxd'); detail.setAttribute('aria-live', 'polite');
            function show(i) {
                var d = r.days[i], k = kind(d.code), adv = advice([d], function () { return name(d, i); }, role); detail.dataset.k = k.k;
                var top = el('div', 'ab-wxd-top'); top.appendChild(el('span', 'ab-wxd-ic', k.e));
                var tt = el('div'); tt.appendChild(el('b', '', name(d, i) + ' · ' + T(k.t))); tt.appendChild(el('span', '', Math.round(d.tmax) + '° / ' + Math.round(d.tmin) + '°' + (d.precip >= .1 ? ' · ' + T('{0} mm', d.precip.toFixed(1)) : '') + ' · ' + T('Shamol: {0} km/soat', Math.round(d.wind)))); top.appendChild(tt);
                var rows = el('div', 'ab-adv-l'); (adv.length ? adv : [['ok', '✅', T("Bu kun uchun maxsus ogohlantirish yo'q: yuk tashish uchun qulay.")]]).forEach(function (a) { var x = el('div', 'ab-adv ' + a[0]); x.appendChild(el('span', '', a[1])); x.appendChild(el('p', '', a[2])); rows.appendChild(x); });
                detail.replaceChildren(top, rows);
                Array.prototype.forEach.call(row.children, function (n, j) { n.classList.toggle('sel', j === i); n.setAttribute('aria-pressed', String(j === i)); });
            }
            r.days.forEach(function (d, i) {
                var k = kind(d.code), c = el('button', 'ab-day'); c.type = 'button'; c.dataset.k = k.k; c.setAttribute('aria-pressed', 'false'); c.setAttribute('aria-label', name(d, i) + ', ' + T(k.t) + ', ' + Math.round(d.tmax) + '°');
                c.appendChild(el('small', '', name(d, i))); c.appendChild(el('span', 'ab-day-e', k.e)); c.appendChild(el('b', '', Math.round(d.tmax) + '°')); c.appendChild(el('em', '', Math.round(d.tmin) + '°'));
                c.onclick = function () { show(i); }; row.appendChild(c);
            });
            show(0); body.replaceChildren(row, detail);
            var all = advice(r.days, name, role); if (all.length) { var l = el('div', 'ab-adv-l'); all.forEach(function (a) { var x = el('div', 'ab-adv ' + a[0]); x.appendChild(el('span', '', a[1])); x.appendChild(el('p', '', a[2])); l.appendChild(x); }); body.appendChild(l); }
        }
        sel.addEventListener('change', function () { store('agrargo_wx_region', sel.value); load(); });
        function start() { if (!started) { started = true; load(); } }
        if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '300px' }); io.observe(s); } else start();
        return s;
    }


    // ---------- Hamkorlar ----------
    var PARTNERS = [['🏪', "Supermarket tarmog'i", 'Chakana savdo'], ['🚚', 'Logistika kompaniyasi', 'Yuk tashish'], ['❄️', 'Sovutgichli omborlar', 'Saqlash va sovutish'], ['🌾', 'Agro-kooperativ', 'Fermerlar uyushmasi'], ['💳', "To'lov xizmati", "Xavfsiz to'lovlar"], ['☂️', "Sug'urta kompaniyasi", "Yuk sug'urtasi"], ['📦', 'Qadoqlash ishlab chiqaruvchisi', 'Qadoq va yorliqlar'], ['📡', 'Mobil aloqa operatori', 'Aloqa va SMS']];
    function partners() {
        var s = el('section', 'ab-sec'); s.appendChild(head('Hamkorlar', 'Bizga ishonadigan hamkorlar', 'Supermarketlar, logistika kompaniyalari va omborxonalar AgrarGo ekotizimida birga ishlaydi.'));
        var m = el('div', 'ab-marq'), tr = el('div', 'ab-marq-t');
        [false, true].forEach(function (hid) { PARTNERS.forEach(function (p) { var c = el('div', 'ab-par'); if (hid) c.setAttribute('aria-hidden', 'true'); c.appendChild(el('span', 'ab-par-i', p[0])); var t = el('div'); t.appendChild(el('b', '', T(p[1]))); t.appendChild(el('small', '', T(p[2]))); c.appendChild(t); tr.appendChild(c); }); });
        m.appendChild(tr); s.appendChild(m); return s;
    }

    // ---------- Fikrlar (jonli /reviews; sharh qoldirish — Mini App'dagi rol bo'yicha) ----------
    var RV_ROLES = { FARMER: 'Fermer', DRIVER: 'Haydovchi', MARKET: 'Market' };
    function ago(iso) { var x = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000); if (x < 60) return T('hozirgina'); if (x < 3600) return T('{0} daqiqa oldin', Math.floor(x / 60)); if (x < 86400) return T('{0} soat oldin', Math.floor(x / 3600)); return T('{0} kun oldin', Math.floor(x / 86400)); }
    function stars(n, cls) { var r = el('span', 'ab-stars ' + (cls || '')); r.setAttribute('role', 'img'); r.setAttribute('aria-label', n + ' / 5'); for (var i = 1; i <= 5; i++) r.appendChild(el('i', i <= Math.round(n) ? 'on' : '', '★')); return r; }
    function reviews(o) {
        var s = el('section', 'ab-sec'); s.id = 'tg-about-rv';
        s.appendChild(head('Taqrizlar', 'Fermer va Hamkorlarimiz Fikrlari', "AgrarGo ekotizimidan amalda foydalanayotganlarning haqiqiy sharhlari: yangi fikrlar bu yerda darhol paydo bo'ladi."));
        var sum = el('div', 'ab-rsum'), feed = el('div', 'ab-snap ab-rfeed'), act = el('div', 'ab-ract');
        s.appendChild(sum); s.appendChild(feed); s.appendChild(act);
        var started = false;
        function card(r) {
            var c = el('article', 'ab-rv'); c.appendChild(stars(r.rating));
            var q = el('p', 'ab-rq'); q.textContent = '"' + r.comment + '"'; c.appendChild(q);
            var w = el('div', 'ab-rw'); w.appendChild(el('span', 'ab-av', (r.name || '?').slice(0, 1).toUpperCase()));
            var m = el('div'); m.appendChild(el('b', '', r.name)); m.appendChild(el('small', '', T(RV_ROLES[r.role] || 'Fermer') + (r.region ? ' · ' + r.region : '') + ' · ' + ago(r.createdAt))); w.appendChild(m); c.appendChild(w); return c;
        }
        async function load() {
            if (!o.api) return;
            feed.replaceChildren(el('div', 'ab-skel ab-rv'), el('div', 'ab-skel ab-rv'));
            try {
                var d = await o.api('GET', '/reviews?limit=6', undefined, { anon: true });
                if (!d.items.length) { feed.replaceChildren(el('p', 'ab-sub ab-empty', T("Hali sharhlar yo'q. Birinchi bo'lib fikringizni qoldiring!"))); sum.replaceChildren(); return; }
                feed.replaceChildren.apply(feed, d.items.map(card));
                var st = d.stats; sum.replaceChildren(); sum.appendChild(el('b', 'ab-avg', st.count ? st.average.toFixed(1).replace('.', ',') : '—')); sum.appendChild(stars(st.average)); sum.appendChild(el('span', 'ab-sub', T('{0} ta baho', st.count)));
            } catch (e) { feed.replaceChildren(el('p', 'ab-sub ab-empty', T("Sharhlarni yuklab bo'lmadi"))); }
        }
        function form(card, close) {
            card.appendChild(el('h3', '', T('Fikr qoldirish')));
            var rating = 0, existing = null, msg = el('p', 'ab-sub'), sr = el('div', 'ab-pick'), btns = [];
            function paint() { btns.forEach(function (b, i) { b.classList.toggle('on', i < rating); b.setAttribute('aria-checked', String(i + 1 === rating)); }); }
            for (var i = 1; i <= 5; i++) (function (n) { var b = el('button', 'ab-pk', '★'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', n + ' / 5'); b.onclick = function () { rating = n; paint(); }; btns.push(b); sr.appendChild(b); })(i);
            var ta = el('textarea', 'ab-ta'); ta.rows = 4; ta.maxLength = 500; ta.placeholder = T('AgrarGo sizga qanday yordam berdi? Nimani yaxshilash mumkin?'); ta.setAttribute('aria-label', T('Izohingiz'));
            var cnt = el('p', 'ab-sub ab-cnt', '0 / 500'); ta.oninput = function () { cnt.textContent = ta.value.length + ' / 500'; };
            var ok = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Sharh yuborish')); ok.type = 'button';
            var del = el('button', 'tg-btn tg-btn-block ab-del', T("Sharhni o'chirish")); del.type = 'button'; del.hidden = true;
            card.appendChild(msg); card.appendChild(el('label', 'ab-lab', T('Baho'))); card.appendChild(sr); card.appendChild(el('label', 'ab-lab', T('Izohingiz'))); card.appendChild(ta); card.appendChild(cnt); card.appendChild(ok); card.appendChild(del);
            o.api('GET', '/reviews/mine').then(function (r) { existing = r && r.review; if (existing) { rating = existing.rating; ta.value = existing.comment; cnt.textContent = ta.value.length + ' / 500'; paint(); msg.textContent = existing.isApproved ? T("Sizning sharhingiz saytda ko'rinib turibdi. Uni yangilashingiz mumkin.") : T('Sharhingiz moderator tasdiqlashini kutmoqda.'); ok.firstChild.textContent = T('Sharhni yangilash'); del.hidden = false; } }).catch(function () { /* yangi sharh */ });
            ok.onclick = async function () {
                var c = ta.value.trim(); if (!rating) return o.toast(T('Iltimos, yulduzchalar bilan baho bering.')); if (c.length < 10) return o.toast(T("Izoh kamida 10 ta belgidan iborat bo'lishi kerak."));
                ok.disabled = true;
                try { var res = await o.api('POST', '/reviews', { rating: rating, comment: c }); o.haptic && o.haptic('success'); o.toast(res.isApproved ? T("Rahmat! Sharhingiz saytda paydo bo'ldi.") : T("Rahmat! Sharhingiz moderator tasdiqlagach ko'rinadi.")); close(); load(); }
                catch (e) { o.toast((e && e.messages && e.messages[0]) || T('Xatolik yuz berdi')); ok.disabled = false; }
            };
            del.onclick = async function () { if (!window.confirm(T("Sharhingizni o'chirasizmi?"))) return; try { await o.api('DELETE', '/reviews/mine'); o.toast(T("Sharh o'chirildi.")); close(); load(); } catch (e) { o.toast((e && e.messages && e.messages[0]) || T('Xatolik yuz berdi')); } };
        }
        if (RV_ROLES[o.role] && o.openSheet) { var b = el('button', 'tg-btn tg-btn-primary tg-btn-block', T('Fikr qoldirish')); b.type = 'button'; b.onclick = function () { o.openSheet(form); }; act.appendChild(b); }
        else if (o.role) act.appendChild(el('p', 'ab-sub', T('Sharhni faqat fermer, haydovchi va marketlar qoldira oladi.')));
        function start() { if (!started) { started = true; load(); } }
        if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '300px' }); io.observe(s); } else start();
        return s;
    }

    // ---------- FAQ ----------
    var FAQ = [
        ["Fermerlar uchun ro'yxatdan o'tish bepulmi?", "Ha, fermerlar uchun ro'yxatdan o'tish va e'lon joylashtirish mutlaqo bepul."],
        ["Kafolatlangan to'lov qanday ishlaydi?", "Xaridor to'lagan mablag' yuk yetkazilguncha platformada xavfsiz saqlanadi. Yuk qabul qilinib tasdiqlangach pul fermerga o'tkaziladi, bekor qilinsa xaridorga qaytariladi."],
        ["Sifat kafolati qanday nazorat qilinadi?", "Omborxonada yuk tortiladi, sifat bahosi (A/B/C) beriladi va saralanadi. Yo'lda esa GPS kuzatuv va ELD jurnali orqali dispetcher nazorat qiladi."],
        ["Narx tushganda hosilni saqlash mumkinmi?", "Ha. Omborxona (sovutgichli kameralar) orqali mahsulotni saqlab, narx ko'tarilganda sotishingiz mumkin."],
        ["Haydovchi bo'lib qanday yuk olaman?", "Haydovchi sifatida ro'yxatdan o'ting, \"Mavjud yuklar\" bo'limidan to'lovi Kafolat hisobiga o'tgan va transportingizga mos yukni tanlang. Bir vaqtda bitta yuk olinadi."],
        ["Xabarnomalarni Telegramda olsam bo'ladimi?", "Ha. Profil bo'limida \"Telegram botni ulash\" tugmasini bosing: bron, to'lov va yuk holati haqidagi xabarlar avtomatik keladi."]
    ];
    function faq() {
        var s = el('section', 'ab-sec'); s.appendChild(head('FAQ', "Ko'p beriladigan savollar"));
        var l = el('div', 'ab-faq');
        FAQ.forEach(function (f, i) {
            var it = el('div', 'ab-q'), b = el('button', 'ab-qb'); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.id = 'ab-q' + i; b.setAttribute('aria-controls', 'ab-a' + i);
            b.appendChild(el('span', '', T(f[0]))); b.appendChild(el('i', 'ab-chev', '⌄'));
            var a = el('div', 'ab-qa'); a.id = 'ab-a' + i; a.setAttribute('role', 'region'); a.setAttribute('aria-labelledby', b.id); a.appendChild(el('p', '', T(f[1])));
            b.onclick = function () { var o = it.classList.toggle('is-open'); b.setAttribute('aria-expanded', String(o)); };
            it.appendChild(b); it.appendChild(a); l.appendChild(it);
        });
        s.appendChild(l); return s;
    }
    function build(opts) { var w = el('div', 'ab'); w.id = 'tg-about'; [problem, how, function () { return weather(opts); }, tariffs, stats, partners, function () { return reviews(opts || {}); }, faq].forEach(function (f) { w.appendChild(f()); }); return w; }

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
