/* ===== Agro-ob-havo vidjeti =====
 * js/app.js'dan ajratilgan (app.js'dan KEYIN yuklanadi). Barcha global nomlar o'zgarmagan: app.js scope'idagi el, T, dashContent, currentUser va h.k. runtime'da ishlatiladi. */
// ===== Mintaqaviy agro-ob-havo vidjeti (Open-Meteo; tarmoq bo'lmasa keshdan / zaxira ma'lumotdan) =====
const WX_COORDS = {
    'Toshkent shahri': [41.31, 69.24], 'Toshkent viloyati': [41.47, 69.58], 'Andijon': [40.78, 72.34], 'Buxoro': [39.77, 64.42],
    "Farg'ona": [40.38, 71.78], 'Jizzax': [40.12, 67.83], 'Namangan': [41.0, 71.67], 'Navoiy': [40.1, 65.37],
    'Qashqadaryo': [38.86, 65.79], "Qoraqalpog'iston": [42.46, 59.61], 'Samarqand': [39.65, 66.96], 'Sirdaryo': [40.49, 68.78],
    'Surxondaryo': [37.22, 67.28], 'Xorazm': [41.55, 60.63]
};
const WX_TTL = 3 * 3600 * 1000, WX_STALE = 24 * 3600 * 1000;
const WX_KIND = function (code) {
    if (code >= 95) return { k: 'storm', ic: 'fa-cloud-bolt', t: 'Momaqaldiroq' };
    if (code >= 85 || (code >= 71 && code <= 77)) return { k: 'snow', ic: 'fa-snowflake', t: 'Qor' };
    if ((code >= 80 && code <= 82) || (code >= 61 && code <= 67)) return { k: 'rain', ic: 'fa-cloud-showers-heavy', t: "Yomg'ir" };
    if (code >= 51 && code <= 57) return { k: 'rain', ic: 'fa-cloud-rain', t: "Mayda yomg'ir" };
    if (code === 45 || code === 48) return { k: 'fog', ic: 'fa-smog', t: 'Tuman' };
    if (code === 3) return { k: 'cloud', ic: 'fa-cloud', t: 'Bulutli' };
    if (code === 1 || code === 2) return { k: 'part', ic: 'fa-cloud-sun', t: 'Qisman bulutli' };
    return { k: 'clear', ic: 'fa-sun', t: 'Ochiq' };
};
// Zaxira (tarmoq ham, kesh ham bo'lmaganda): oy bo'yicha o'rtacha iqlim, yog'in yo'q deb olinadi
function wxFallback(region, now) {
    const HIGH = [4, 8, 15, 22, 28, 34, 36, 34, 29, 21, 13, 6];
    const off = { 'Surxondaryo': 3, 'Qashqadaryo': 2, 'Buxoro': 2, 'Xorazm': 0, "Qoraqalpog'iston": -2, 'Samarqand': -1, 'Namangan': 0, "Farg'ona": 1, 'Andijon': 0, 'Jizzax': 1, 'Navoiy': 1, 'Sirdaryo': 1 }[region] || 0;
    const days = [];
    for (let i = 0; i < 5; i++) {
        const d = new Date(now.getTime() + i * 86400000);
        const wob = [0, 1, -1, 2, 0][i];
        const hi = HIGH[d.getMonth()] + off + wob;
        days.push({ date: d.toISOString().slice(0, 10), code: 1, tmax: hi, tmin: hi - 11, precip: 0, snow: 0, wind: 14 });
    }
    return days;
}
function wxParse(j) {
    const d = j && j.daily;
    if (!d || !d.time) throw new Error('bad');
    return d.time.map(function (t, i) {
        return { date: t, code: d.weather_code[i], tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i], precip: d.precipitation_sum[i] || 0, snow: d.snowfall_sum[i] || 0, wind: d.wind_speed_10m_max[i] || 0 };
    }).slice(0, 5);
}
// Natija: { days, source: 'live' | 'cache' | 'fallback' }
async function loadWeather(region) {
    const key = 'agrargo_wx_' + region;
    let cached = null;
    try { cached = JSON.parse(storageGet(key)); } catch (e) {}
    if (cached && Date.now() - cached.at < WX_TTL && navigator.onLine !== false) return { days: cached.days, source: 'live' };
    const c = WX_COORDS[region] || WX_COORDS['Toshkent shahri'];
    try {
        const ctl = new AbortController();
        const to = setTimeout(function () { ctl.abort(); }, 7000);
        const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + c[0] + '&longitude=' + c[1]
            + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum,wind_speed_10m_max&timezone=Asia%2FTashkent&forecast_days=5&wind_speed_unit=kmh';
        const res = await fetch(url, { signal: ctl.signal });
        clearTimeout(to);
        if (!res.ok) throw new Error('http');
        const days = wxParse(await res.json());
        storageSet(key, JSON.stringify({ at: Date.now(), days: days }));
        return { days: days, source: 'live' };
    } catch (e) {
        if (cached && Date.now() - cached.at < WX_STALE) return { days: cached.days, source: 'cache' };
        return { days: wxFallback(region, new Date()), source: 'fallback' };
    }
}

// Agro-logistik maslahatlar (sof funksiya: kunlar + rol -> ro'yxat). role: 'FARMER' | 'DRIVER' | boshqa
function wxAdvice(days, role, dayLabel) {
    const groups = {};
    days.forEach(function (d, i) {
        const kind = WX_KIND(d.code).k;
        const lab = dayLabel(d, i);
        const add = function (key, extra) { (groups[key] = groups[key] || { days: [], extra: extra }).days.push(lab); };
        if (kind === 'storm') add('storm');
        if (kind === 'snow' || d.snow > 0.2) add('snow');
        else if (kind === 'rain' || d.precip >= 1) add('rain');
        if (d.tmin <= 0) add('frost', Math.round(d.tmin));
        if (d.tmax >= 36) add('heat', Math.round(d.tmax));
        if (d.wind >= 45) add('wind');
    });
    const out = [];
    const days_ = function (g) { return g.days.join(', '); };
    if (groups.storm) out.push({ level: 'danger', icon: 'fa-cloud-bolt', text: T("{0}: momaqaldiroq kutilmoqda. Yo'lga chiqishni kechiktirish yoki xavfsiz joyda to'xtash tavsiya etiladi.", days_(groups.storm)) });
    if (groups.snow) out.push({ level: 'danger', icon: 'fa-snowflake', text: T("{0}: qor kutilmoqda. Yukni yopiq kuzovda tashish tavsiya etiladi, yo'llarda ehtiyot bo'ling.", days_(groups.snow)) });
    if (groups.rain) out.push({ level: 'warn', icon: 'fa-cloud-rain', text: T("{0}: yomg'ir kutilmoqda. Yukni yopiq kuzovda tashish tavsiya etiladi.", days_(groups.rain)) });
    if (groups.frost) {
        out.push({ level: 'danger', icon: 'fa-temperature-arrow-down', text: T("{0}: muzlama xavfi ({1}°C gacha). Yo'llarda muzlama xavfi bor, tezlikni kamaytiring.", days_(groups.frost), groups.frost.extra) });
        if (role === 'FARMER') out.push({ level: 'warn', icon: 'fa-seedling', text: T("Sovuqda nozik ekin va mahsulotlarni himoya qiling, tashishda izolyatsiyalangan kuzovdan foydalaning.") });
    }
    if (groups.heat) out.push({ level: 'warn', icon: 'fa-temperature-arrow-up', text: T("{0}: jazirama ({1}°C). Tez buziladigan mahsulotlarni sovutgichli yoki soyali kuzovda tashing.", days_(groups.heat), groups.heat.extra) });
    if (groups.wind) out.push({ level: 'warn', icon: 'fa-wind', text: T("{0}: kuchli shamol kutilmoqda. Ochiq kuzovdagi yukni mahkam bog'lang.", days_(groups.wind)) });
    if (!out.length) out.push({ level: 'ok', icon: 'fa-circle-check', text: T("Yaqin kunlarda xavfli ob-havo kutilmayapti. Yuk tashish uchun qulay.") });
    return out;
}

function wxRegionFor(user) {
    const saved = storageGet('agrargo_wx_region');
    if (saved && WX_COORDS[saved]) return saved;
    const u = user || getStoredUser() || {};
    const p = u.farmer || u.driver || u.market;
    if (p && p.region && WX_COORDS[p.region]) return p.region;
    return 'Toshkent shahri';
}

function buildWeatherWidget(opts) {
    const o = opts || {};
    const role = o.role || null;
    const box = el('section', 'wx space-y-4');
    box.setAttribute('aria-label', 'Ob-havo');
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    const ttl = el('div', 'space-y-0.5');
    ttl.appendChild(el('h3', 'text-lg font-extrabold text-white flex items-center gap-2', ''));
    ttl.firstChild.appendChild(el('i', 'fa-solid fa-cloud-sun text-amber-300'));
    ttl.firstChild.appendChild(el('span', '', 'Agro ob-havo: 5 kunlik prognoz'));
    const src = el('p', 'text-xs text-slate-400');
    ttl.appendChild(src);
    head.appendChild(ttl);
    const sel = el('select', 'auth-input sm:!w-auto sm:min-w-[13rem]');
    sel.setAttribute('aria-label', 'Viloyat');
    Object.keys(WX_COORDS).forEach(function (r) { const op = el('option', '', r); op.value = r; sel.appendChild(op); });
    const region = wxRegionFor(o.user);
    sel.value = region;
    head.appendChild(sel);
    box.appendChild(head);
    const body = el('div', 'space-y-4');
    box.appendChild(body);

    const locale = { uz: 'uz', ru: 'ru', en: 'en' }[(window.I18N && I18N.lang) || 'uz'] || 'uz';
    const dayName = function (d, i) {
        if (i === 0) return T('Bugun');
        if (i === 1) return T('Ertaga');
        const wd = new Date(d.date + 'T12:00:00').getDay();
        if (locale === 'uz') return ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'][wd]; // ICU'da 'uz' bo'lmasa ham to'g'ri chiqadi
        try { return new Date(d.date + 'T12:00:00').toLocaleDateString(locale, { weekday: 'short' }); } catch (e) { return d.date.slice(5); }
    };
    let seq = 0;
    const load = async function () {
        const my = ++seq;
        body.replaceChildren(el('div', 'sk-card h-72'));
        const r = await loadWeather(sel.value);
        if (my !== seq) return;
        src.textContent = r.source === 'live' ? T("Open-Meteo: jonli ma'lumot") : r.source === 'cache' ? T("Oxirgi saqlangan ma'lumot (tarmoq yo'q)") : T("Taxminiy zaxira ma'lumot (tarmoq yo'q)");
        const advice = wxAdvice(r.days, role, dayName);
        const grid = el('div', 'wx-days');
        r.days.forEach(function (d, i) {
            const k = WX_KIND(d.code);
            const risky = d.tmin <= 0 || d.precip >= 1 || d.snow > 0.2 || d.tmax >= 36 || d.wind >= 45 || k.k === 'storm';
            const c = el('button', ['wx-day', i === 0 ? 'today sel' : '', risky ? 'risk' : ''].join(' ')); c.type = 'button'; c.dataset.k = k.k; c.dataset.i = String(i); c.setAttribute('aria-pressed', i === 0 ? 'true' : 'false'); c.style.setProperty('--wi', String(i));
            c.appendChild(el('div', 'text-xs font-bold uppercase tracking-wider text-slate-300', dayName(d, i)));
            const ic = el('span', 'wx-ic');
            ic.title = T(k.t);
            ic.appendChild(el('i', ['fa-solid', k.ic, k.k === 'clear' ? 'text-amber-300' : k.k === 'snow' ? 'text-sky-200' : k.k === 'rain' || k.k === 'storm' ? 'text-sky-400' : 'text-slate-300'].join(' ')));
            c.appendChild(ic);
            c.appendChild(el('div', 'text-base font-black text-white', Math.round(d.tmax) + '°'));
            c.appendChild(el('div', 'text-xs font-semibold text-slate-400', Math.round(d.tmin) + '°'));
            c.appendChild(el('div', 'text-[11px] text-sky-300 mt-1 min-h-[1rem]', d.precip >= 0.1 ? T('{0} mm', d.precip.toFixed(1)) : ''));
            grid.appendChild(c);
        });
        // Kunni bosganda: o'sha kun uchun batafsil logistika maslahati
        const detail = el('div', 'wx-detail'); detail.setAttribute('aria-live', 'polite');
        const showDay = function (i) {
            const d = r.days[i], k = WX_KIND(d.code), adv = wxAdvice([d], role, function () { return dayName(d, i); });
            detail.dataset.k = k.k;
            const top = el('div', 'wx-detail-top');
            const big = el('span', 'wx-detail-ic'); big.appendChild(el('i', 'fa-solid ' + k.ic)); top.appendChild(big);
            const tt = el('div', 'min-w-0');
            tt.appendChild(el('div', 'wx-detail-t', dayName(d, i) + ' · ' + T(k.t)));
            tt.appendChild(el('div', 'wx-detail-s', Math.round(d.tmax) + '° / ' + Math.round(d.tmin) + '°' + (d.precip >= 0.1 ? ' · ' + T('{0} mm', d.precip.toFixed(1)) : '') + ' · ' + T('Shamol: {0} km/soat', Math.round(d.wind))));
            top.appendChild(tt);
            const rows = el('div', 'space-y-2');
            const real = adv.filter(function (a) { return a.level !== 'ok'; });
            (real.length ? real : [{ level: 'ok', icon: 'fa-circle-check', text: T("Bu kun uchun maxsus ogohlantirish yo'q: yuk tashish uchun qulay.") }]).forEach(function (a) {
                const row = el('div', ['wx-adv', a.level === 'danger' ? 'danger' : a.level === 'ok' ? 'ok' : ''].join(' '));
                row.appendChild(el('i', ['fa-solid', a.icon, 'mt-0.5'].join(' ')));
                row.appendChild(el('span', 'min-w-0', a.text));
                rows.appendChild(row);
            });
            detail.replaceChildren(top, rows);
            detail.classList.remove('pop'); void detail.offsetWidth; detail.classList.add('pop');
            Array.prototype.forEach.call(grid.children, function (n, j) { n.classList.toggle('sel', j === i); n.setAttribute('aria-pressed', String(j === i)); });
        };
        Array.prototype.forEach.call(grid.children, function (n, j) { n.addEventListener('click', function () { showDay(j); }); });
        showDay(0);
        const list = el('div', 'space-y-2');
        advice.forEach(function (a) {
            const row = el('div', ['wx-adv', a.level === 'danger' ? 'danger' : a.level === 'ok' ? 'ok' : ''].join(' '));
            row.appendChild(el('i', ['fa-solid', a.icon, 'mt-0.5'].join(' ')));
            row.appendChild(el('span', 'min-w-0', a.text));
            list.appendChild(row);
        });
        body.replaceChildren(grid, detail, list);
    };
    sel.addEventListener('change', function () { storageSet('agrargo_wx_region', sel.value); load(); });
    box.__load = load;
    load();
    return box;
}
// Bosh sahifa: bo'lim ko'ringanda yuklanadi (keraksiz tarmoq so'rovi bo'lmasin)
(function () {
    const host = document.getElementById('weather-landing');
    if (!host) return;
    const start = function () { host.replaceChildren(buildWeatherWidget({ role: (getStoredUser() || {}).role })); };
    if (!('IntersectionObserver' in window)) return start();
    const io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); } }, { rootMargin: '300px' });
    io.observe(host);
})();
