/* ===== Omborxona (Smart Warehouse / WMS) =====
 * js/app.js'dan ajratilgan (2-bosqich). app.js'dan keyin yuklanadi; global nomlar o'zgarmagan. */
// ===== OMBORXONA (Smart Warehouse / WMS) =====
const WH_ZONES = {
    INBOUND:  { label: 'Qabul qilish',          short: 'Qabul',    icon: 'fa-dolly',          cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
    STORAGE:  { label: 'Saqlash',               short: 'Saqlash',  icon: 'fa-warehouse',      cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    SORTING:  { label: 'Saralash va qadoqlash', short: 'Saralash', icon: 'fa-boxes-packing',  cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    OUTBOUND: { label: "Jo'natish",             short: "Jo'natish", icon: 'fa-truck-ramp-box', cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30' }
};
const WH_ZONE_ORDER = ['INBOUND', 'STORAGE', 'SORTING', 'OUTBOUND'];
const WH_STATUS = {
    ANNOUNCED: { label: "E'lon qilindi, yo'lda", cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
    RECEIVED:  { label: 'Tekshiruv kutilmoqda',  cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
    ACTIVE:    { label: 'Omborda',               cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    REJECTED:  { label: 'Rad etildi',            cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
    DEPLETED:  { label: "To'liq jo'natildi",     cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
};
const STORAGE_TYPES = {
    DRY:        { label: 'Quruq ombor',          icon: 'fa-sun' },
    COLD:       { label: 'Sovitkichli kamera',   icon: 'fa-snowflake' },
    VENTILATED: { label: 'Ventilyatsiyali ombor', icon: 'fa-wind' }
};
const CLIMATE_STATUS = {
    OK:      { label: "Me'yorda",        text: 'text-emerald-300', dot: 'bg-emerald-400' },
    WARN:    { label: 'Chegarada',       text: 'text-amber-300',   dot: 'bg-amber-400' },
    ALARM:   { label: 'Avariya!',        text: 'text-rose-300',    dot: 'bg-rose-500' },
    NO_DATA: { label: "Ma'lumot yo'q",   text: 'text-slate-400',   dot: 'bg-slate-500' }
};
const WH_CATEGORIES = ['Sabzavot', 'Meva', 'Poliz', 'Don', "Urug'lik", 'Qadoqlangan', 'Boshqa'];
const WH_CAT_ICONS = { Sabzavot: 'fa-carrot', Meva: 'fa-apple-whole', Poliz: 'fa-leaf', Don: 'fa-wheat-awn', "Urug'lik": 'fa-seedling', Qadoqlangan: 'fa-box', Boshqa: 'fa-box' };
const SIZE_LABELS = { SMALL: 'Kichik', MEDIUM: "O'rta", LARGE: 'Katta' };
const WH_ORDER_STATUS = {
    PENDING:    { label: 'Kutilmoqda',    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    PICKING:    { label: "Yig'ilmoqda",   cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
    PICKED:     { label: "Yig'ildi",      cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
    DISPATCHED: { label: "Yo'lda",        cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
    DELIVERED:  { label: 'Yetkazildi',    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    CANCELLED:  { label: 'Bekor qilindi', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
};
const WH_ORDER_STEPS = ['PENDING', 'PICKING', 'PICKED', 'DISPATCHED', 'DELIVERED'];
const STAFF_ROLES = ['DISPATCHER', 'ADMIN'];
const isStaffRole = function (u) { return !!u && STAFF_ROLES.indexOf(u.role) !== -1; };

const money = function (n) { return formatNumber(Math.round(Number(n))) + " so'm"; };
const kg = function (n) { return formatNumber(Number(n)) + ' kg'; };
const moneyExact = function (n) { return formatNumber(Number(n)) + " so'm"; }; // tiyin aniqligi (escrow summalari)
function timeAgo(iso) {
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'hozirgina';
    if (s < 3600) return Math.floor(s / 60) + ' daqiqa oldin';
    if (s < 86400) return Math.floor(s / 3600) + ' soat oldin';
    return Math.floor(s / 86400) + ' kun oldin';
}
function whRefresh() { if (dashboardView.classList.contains('open')) selectDashTab(dashTab); }
function whImg(url) { return /^\/uploads\//.test(url || '') ? API_URL + url : null; }

// ----- Shtrix-kod / QR (vendor/ ichida, kerak bo'lganda yuklanadi) -----
const BARCODE_LIBS = ['vendor/JsBarcode.code128.min.js', 'vendor/qrcode.js'];
let barcodePromise = null;
function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
        const sc = document.createElement('script');
        sc.src = src; sc.async = true;
        sc.onload = resolve;
        sc.onerror = function () { sc.remove(); reject(new Error('script')); };
        document.head.appendChild(sc);
    });
}
function loadBarcodeLibs() {
    if (!barcodePromise) barcodePromise = Promise.all(BARCODE_LIBS.map(loadScriptOnce)).then(function () {
        if (typeof window.JsBarcode !== 'function' || typeof window.qrcode !== 'function') throw new Error('libs');
    }).catch(function (e) { barcodePromise = null; throw e; });
    return barcodePromise;
}
// Skaner uchun oq fon va bo'sh chekka (quiet zone) shart: SVG'ning o'zida beriladi
function drawBarcodeSvg(code) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    window.JsBarcode(svg, code, { format: 'CODE128', width: 2, height: 80, displayValue: true, fontSize: 15, margin: 12, background: '#ffffff', lineColor: '#000000' });
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Shtrix-kod ' + code);
    svg.removeAttribute('style');
    svg.style.width = '100%'; svg.style.height = 'auto'; svg.style.maxWidth = '24rem'; svg.style.display = 'block'; svg.style.marginLeft = 'auto'; svg.style.marginRight = 'auto';
    return svg;
}
function drawQrSvg(code) {
    const qr = window.qrcode(0, 'M');
    qr.addData(code);
    qr.make();
    const svg = new DOMParser().parseFromString(qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true }), 'image/svg+xml').documentElement;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR kod ' + code);
    svg.removeAttribute('width'); svg.removeAttribute('height');
    svg.style.width = '100%'; svg.style.maxWidth = '13rem'; svg.style.height = 'auto'; svg.style.display = 'block'; svg.style.marginLeft = 'auto'; svg.style.marginRight = 'auto';
    return document.importNode(svg, true);
}
function printCodeLabel(code, title, sub) {
    const w = window.open('', '_blank', 'width=520,height=640');
    if (!w) return showToast("Chop etish oynasini ochib bo'lmadi. Brauzerda qalqib chiquvchi oynaga ruxsat bering.", 5000);
    const d = w.document;
    d.open();
    d.write('<!doctype html><meta charset="utf-8">');
    d.close();
    d.title = code;
    const css = d.createElement('link');
    css.rel = 'stylesheet'; css.href = new URL('vendor/label-print.css', location.href).href;
    d.head.appendChild(css);
    const lbl = d.createElement('div');
    lbl.className = 'lbl';
    const h = d.createElement('h1'); h.textContent = title;
    const sp = d.createElement('p'); sp.textContent = sub;
    const qr = d.createElement('div'); qr.className = 'qr';
    qr.appendChild(d.importNode(drawQrSvg(code), true));
    lbl.append(h, sp, d.importNode(drawBarcodeSvg(code), true), qr);
    const bp = d.createElement('p'); bp.className = 'noprint';
    const bb = d.createElement('button'); bb.textContent = T('Chop etish');
    bb.addEventListener('click', function () { w.print(); });
    bp.appendChild(bb);
    d.body.append(lbl, bp);
    css.onload = css.onerror = function () { setTimeout(function () { w.print(); }, 150); };
}
// Yuk yorlig'i: shtrix-kod va QR bitta ko'rinishda (dispetcher istalganini skanerlaydi)
function buildCodeVisual(code, title, sub, initialMode) {
    const box = el('div', 'space-y-3');
    const stage = el('div', 'rounded-2xl bg-white p-3 min-h-[8rem] flex flex-col items-center justify-center gap-3');
    stage.appendChild(el('span', 'text-xs text-slate-500', 'Yuklanmoqda...'));
    box.appendChild(stage);
    const tabs = el('div', 'flex gap-2 justify-center');
    let mode = initialMode || 'barcode';
    const btns = {};
    const paint = function () {
        loadBarcodeLibs().then(function () {
            if (!stage.isConnected) return;
            stage.replaceChildren(mode === 'barcode' ? drawBarcodeSvg(code) : drawQrSvg(code));
        }).catch(function () {
            stage.replaceChildren(el('span', 'text-xs text-rose-600 font-semibold', "Shtrix-kodni chizib bo'lmadi. Kodni matn ko'rinishida ishlating."));
        });
        Object.keys(btns).forEach(function (k) { btns[k].classList.toggle('active', k === mode); });
    };
    [['barcode', 'fa-barcode', 'Shtrix-kod'], ['qr', 'fa-qrcode', 'QR kod']].forEach(function (t) {
        const b = el('button', 'mp-chip px-4 py-1.5 rounded-full border border-white/15 text-xs font-bold text-slate-300 transition hover:border-emerald-500/50 flex items-center gap-2');
        b.type = 'button';
        b.appendChild(el('i', 'fa-solid ' + t[1]));
        b.appendChild(el('span', '', t[2]));
        b.addEventListener('click', function () { mode = t[0]; paint(); });
        btns[t[0]] = b; tabs.appendChild(b);
    });
    box.appendChild(tabs);
    const row = el('div', 'flex items-center justify-center gap-2 flex-wrap');
    row.appendChild(el('code', 'text-sm font-mono font-bold text-slate-200 bg-slate-950/60 border border-white/10 rounded-lg px-3 py-1.5 break-all', code));
    const pr = el('button', 'flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-extrabold border border-white/15 text-slate-200 hover:bg-white/10 transition');
    pr.type = 'button';
    pr.appendChild(el('i', 'fa-solid fa-print'));
    pr.appendChild(el('span', '', 'Yorliqni chop etish'));
    pr.addEventListener('click', function () {
        loadBarcodeLibs().then(function () { printCodeLabel(code, title || code, sub || ''); }).catch(function () { showToast("Kutubxonani yuklab bo'lmadi.", 4000); });
    });
    row.appendChild(pr);
    box.appendChild(row);
    paint();
    return box;
}
function openCodeLabel(code, title, sub) {
    openWhModal('Shtrix-kod / QR yorlig\'i', title || code, buildCodeVisual(code, title, sub), false);
}
// Kamera orqali skanerlash: faqat brauzer BarcodeDetector'ni qo'llasa ko'rsatiladi
const cameraScanSupported = function () { return 'BarcodeDetector' in window && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); };
async function openCameraScan() {
    const box = el('div', 'space-y-3');
    const video = el('video', 'w-full rounded-2xl bg-black');
    video.setAttribute('playsinline', ''); video.muted = true;
    const hint = el('p', 'text-xs text-slate-400 text-center', 'Shtrix-kod yoki QR kodni kameraga yaqinlashtiring.');
    box.append(video, hint);
    let stream = null, stopped = false;
    const stop = function () { stopped = true; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); };
    try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) { return showToast("Kameraga ruxsat berilmadi yoki kamera topilmadi. Kodni qo'lda kiriting.", 5000); }
    video.srcObject = stream;
    openWhModal('Kamera bilan skanerlash', '', box, false);
    try { await video.play(); } catch (e) {}
    let detector;
    try { detector = new window.BarcodeDetector({ formats: ['code_128', 'qr_code'] }); } catch (e) { detector = new window.BarcodeDetector(); }
    const tick = async function () {
        if (stopped) return;
        if (!video.isConnected) return stop(); // oyna yopilgan
        try {
            const found = await detector.detect(video);
            if (found.length && found[0].rawValue) {
                stop(); closeWhModal();
                return whDetailDialog(String(found[0].rawValue).slice(0, 80));
            }
        } catch (e) {}
        setTimeout(tick, 250);
    };
    tick();
}

// ----- Umumiy oyna va forma yordamchilari -----
const whModal = document.getElementById('wh-modal');
function openWhModal(title, sub, bodyNode, wide) {
    document.getElementById('wh-title').textContent = title;
    const s = document.getElementById('wh-sub');
    s.textContent = sub || '';
    s.classList.toggle('hidden', !sub);
    hideAuthAlert(document.getElementById('wh-alert'));
    document.getElementById('wh-card').classList.toggle('max-w-3xl', !!wide);
    document.getElementById('wh-card').classList.toggle('max-w-lg', !wide);
    document.getElementById('wh-body').replaceChildren(bodyNode);
    whModal.classList.add('open');
    syncScrollLock();
    const first = bodyNode.querySelector && bodyNode.querySelector('input:not([type=hidden]), select, textarea');
    if (first) setTimeout(function () { first.focus(); }, 60);
}
function closeWhModal() { whModal.classList.remove('open'); syncScrollLock(); }

// fields: [{ name, label, type: text|number|select|textarea|checkbox|file, options:[[v,l]], value, min, max, step, required, hint, placeholder }]
function openWhForm(o) {
    const form = el('form', 'space-y-4');
    form.noValidate = true;
    const inputs = {};
    o.fields.forEach(function (f) {
        const wrap = el('div');
        if (f.type === 'custom') { // tayyor DOM tugun (masalan, rampa/vaqt tanlagich): f.get() qiymat qaytaradi
            wrap.appendChild(el('div', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', f.label + (f.required ? ' *' : '')));
            wrap.appendChild(f.node);
            inputs[f.name] = { custom: true };
        } else if (f.type === 'checkbox') {
            const lab = el('label', 'flex items-start gap-3 text-sm text-slate-300 cursor-pointer');
            const cb = el('input', 'mt-1 accent-emerald-500');
            cb.type = 'checkbox'; cb.checked = !!f.value;
            lab.appendChild(cb); lab.appendChild(el('span', '', f.label));
            wrap.appendChild(lab);
            inputs[f.name] = cb;
        } else {
            const lab = el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', f.label + (f.required ? ' *' : ''));
            wrap.appendChild(lab);
            let inp;
            if (f.type === 'select') {
                inp = el('select', 'auth-input');
                f.options.forEach(function (op) { inp.appendChild(new Option(op[1], op[0])); });
                if (f.value !== undefined) inp.value = f.value;
            } else if (f.type === 'textarea') {
                inp = el('textarea', 'auth-input'); inp.rows = 3; if (f.value) inp.value = f.value;
            } else {
                inp = el('input', 'auth-input');
                inp.type = f.type || 'text';
                if (f.type === 'number') { inp.step = f.step || 'any'; if (f.min !== undefined) inp.min = f.min; if (f.max !== undefined) inp.max = f.max; inp.inputMode = 'decimal'; }
                if (f.type === 'file') inp.accept = 'image/jpeg,image/png,image/webp';
                if (f.value !== undefined && f.type !== 'file') inp.value = f.value;
            }
            if (f.placeholder) inp.placeholder = f.placeholder;
            if (f.maxLength) inp.maxLength = f.maxLength;
            lab.htmlFor = inp.id = 'whf-' + f.name;
            wrap.appendChild(inp);
            inputs[f.name] = inp;
        }
        if (f.hint) { const h = el('p', 'text-[11px] text-slate-500 mt-1.5', f.hint); wrap.appendChild(h); inputs[f.name]._hint = h; }
        form.appendChild(wrap);
    });
    if (o.onBuilt) o.onBuilt(inputs);
    const submit = el('button', 'auth-submit w-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-extrabold py-3.5 rounded-2xl transition duration-200 shadow-xl shadow-emerald-500/30 flex items-center justify-center gap-2.5');
    submit.type = 'submit';
    submit.appendChild(el('i', 'fa-solid ' + (o.icon || 'fa-check')));
    submit.appendChild(el('span', '', o.submit || 'Saqlash'));
    form.appendChild(submit);
    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const alertBox = document.getElementById('wh-alert');
        hideAuthAlert(alertBox);
        const values = {}, errors = [];
        o.fields.forEach(function (f) {
            const inp = inputs[f.name];
            if (f.type === 'custom') { const v = f.get(); if (f.required && !v) errors.push(f.label + ' kiritilishi shart.'); values[f.name] = v || undefined; return; }
            if (f.type === 'checkbox') { values[f.name] = inp.checked; return; }
            if (f.type === 'file') { values[f.name] = inp.files && inp.files[0] ? inp.files[0] : null; return; }
            const raw = String(inp.value).trim();
            if (f.type === 'number') {
                if (raw === '') { if (f.required) errors.push(f.label + ' kiritilishi shart.'); values[f.name] = undefined; return; }
                const n = Number(raw.replace(',', '.'));
                if (!isFinite(n)) { errors.push(f.label + " son bo'lishi kerak."); return; }
                if (f.min !== undefined && n < Number(f.min)) errors.push(f.label + ' kamida ' + f.min + ' bo\'lishi kerak.');
                if (f.max !== undefined && n > Number(f.max)) errors.push(f.label + ' ko\'pi bilan ' + f.max + ' bo\'lishi kerak.');
                values[f.name] = n;
            } else {
                if (f.required && !raw) errors.push(f.label + ' kiritilishi shart.');
                values[f.name] = raw === '' ? undefined : raw;
            }
        });
        if (errors.length) return showAuthAlert(errors, 'error', alertBox);
        setLoading(form, true);
        try {
            const result = await o.onSubmit(values);
            closeWhModal();
            if (o.done) showToast(o.done, 3500);
            whRefresh();
            if (o.after) o.after(result);
        } catch (err) {
            if (err.status !== 401) showAuthAlert(err.messages || [String(err.message || err)], 'error', alertBox);
        } finally {
            setLoading(form, false);
        }
    });
    openWhModal(o.title, o.sub, form);
}

async function whUploadPhoto(id, file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw { messages: ['Faqat JPG, PNG yoki WEBP rasm yuklang.'] };
    if (file.size > 3 * 1024 * 1024) throw { messages: ['Rasm hajmi 3 MB dan oshmasligi kerak.'] };
    const token = storageGet(TOKEN_KEY);
    if (!token) { handleSessionExpired(reopenDash); throw { status: 401, messages: [] }; }
    const fd = new FormData();
    fd.append('file', file);
    let res;
    try { res = await fetch(API_URL + '/warehouse/items/' + id + '/photo', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd }); }
    catch (e) { throw { messages: ["Serverga ulanib bo'lmadi."] }; }
    if (res.status === 401) { handleSessionExpired(reopenDash); throw { status: 401, messages: [] }; }
    if (!res.ok) {
        let data = null; try { data = await res.json(); } catch (e) {}
        const m = data && data.message ? (Array.isArray(data.message) ? data.message[0] : data.message) : "Rasmni yuklab bo'lmadi.";
        throw { messages: [res.status === 413 ? 'Rasm hajmi 3 MB dan oshmasligi kerak.' : m] };
    }
    return res.json();
}

// ----- Kichik vizual elementlar -----
function whPill(text, cls, icon) {
    const p = el('span', 'inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full border ' + cls);
    if (icon) p.appendChild(el('i', 'fa-solid ' + icon));
    p.appendChild(document.createTextNode(text));
    return p;
}
function whStat(label, value, tone) {
    const b = el('div', 'rounded-xl bg-slate-950/40 border border-white/5 px-3 py-2.5 min-w-0');
    b.appendChild(el('div', 'text-[10px] font-bold uppercase tracking-wider text-slate-500', label));
    b.appendChild(el('div', 'text-sm sm:text-base font-extrabold truncate ' + (tone || 'text-white'), value));
    return b;
}
function whZoneStepper(zone, status) {
    const idx = WH_ZONE_ORDER.indexOf(zone);
    const live = status === 'ACTIVE' || status === 'DEPLETED';
    const wrap = el('div', 'grid grid-cols-4 gap-1');
    WH_ZONE_ORDER.forEach(function (z, i) {
        const done = live ? i <= idx : (status === 'RECEIVED' || status === 'REJECTED') ? i === 0 : false;
        const col = el('div', 'flex flex-col items-center gap-1.5 text-center');
        const bar = el('div', 'h-1.5 w-full rounded-full ' + (done ? (i === idx ? 'bg-emerald-400' : 'bg-emerald-500/60') : 'bg-white/10'));
        col.appendChild(bar);
        col.appendChild(el('span', 'text-[10px] font-bold leading-tight ' + (i === idx && live ? 'text-emerald-300' : 'text-slate-500'), WH_ZONES[z].short));
        wrap.appendChild(col);
    });
    return wrap;
}
// Harorat/namlik shkalasi: me'yor oralig'i (yashil) va hozirgi ko'rsatkich (nuqta)
function whGauge(label, unit, lo, hi, value, scaleMin, scaleMax) {
    const box = el('div', 'space-y-1');
    const row = el('div', 'flex justify-between text-[11px] font-semibold');
    row.appendChild(el('span', 'text-slate-400', label));
    row.appendChild(el('span', value === null || value === undefined ? 'text-slate-500' : 'text-white', value === null || value === undefined ? '—' : Number(value).toFixed(1) + unit));
    box.appendChild(row);
    const track = el('div', 'relative h-2 rounded-full bg-white/10');
    const pct = function (v) { return Math.max(0, Math.min(100, (v - scaleMin) / (scaleMax - scaleMin) * 100)); };
    const band = el('div', 'absolute top-0 bottom-0 rounded-full bg-emerald-500/35');
    band.style.left = pct(lo) + '%'; band.style.width = (pct(hi) - pct(lo)) + '%';
    track.appendChild(band);
    if (value !== null && value !== undefined) {
        const ok = value >= lo && value <= hi;
        const dot = el('div', 'absolute top-1/2 w-3.5 h-3.5 -translate-y-1/2 -translate-x-1/2 rounded-full border-2 border-slate-900 ' + (ok ? 'bg-emerald-400' : 'bg-rose-500'));
        dot.style.left = pct(value) + '%';
        track.appendChild(dot);
    }
    box.appendChild(track);
    box.appendChild(el('div', 'text-[10px] text-slate-500', "Me'yor: " + lo + '–' + hi + unit));
    return box;
}
function whClimateBlock(it) {
    const c = it.climate, t = c.target, u = c.unit;
    const box = el('div', 'rounded-2xl bg-slate-950/40 border border-white/5 p-3.5 space-y-3');
    const head = el('div', 'flex items-center justify-between gap-2');
    const st = STORAGE_TYPES[it.storageType];
    const left = el('div', 'flex items-center gap-2 text-xs font-bold text-slate-200 min-w-0');
    left.appendChild(el('i', 'fa-solid text-emerald-400 ' + st.icon));
    left.appendChild(el('span', 'truncate', u ? u.name : st.label));
    head.appendChild(left);
    if (u) {
        const cs = CLIMATE_STATUS[u.status];
        const s = el('span', 'flex items-center gap-1.5 text-[11px] font-bold shrink-0 ' + cs.text);
        s.appendChild(el('span', 'w-2 h-2 rounded-full ' + cs.dot));
        s.appendChild(document.createTextNode(cs.label));
        head.appendChild(s);
    } else head.appendChild(el('span', 'text-[11px] text-slate-500 shrink-0', 'Kamera belgilanmagan'));
    box.appendChild(head);
    const g = el('div', 'grid grid-cols-2 gap-3');
    g.appendChild(whGauge('Harorat', ' °C', t.tempMinC, t.tempMaxC, u ? u.tempC : null, t.tempMinC - 8, t.tempMaxC + 8));
    g.appendChild(whGauge('Namlik', ' %', t.humidityMin, t.humidityMax, u ? u.humidity : null, 0, 100));
    box.appendChild(g);
    if (u && u.readingAt) box.appendChild(el('div', 'text-[10px] text-slate-500', 'Oxirgi o\'lchov: ' + timeAgo(u.readingAt)));
    return box;
}
function whExpiry(it) {
    if (!it.expiresAt) return null;
    const d = Math.ceil((new Date(it.expiresAt).getTime() - Date.now()) / 86400000);
    return { days: d, text: d <= 0 ? 'Muddati tugagan' : d + ' kun', tone: d <= 3 ? 'text-rose-300' : d <= 7 ? 'text-amber-300' : 'text-white' };
}

// ----- "Post" ko'rinishidagi yuk kartasi (ijtimoiy tarmoq uslubida) -----
// mode: 'market' | 'owner'
function buildWhPost(it, mode) {
    const card = el('article', 'glass rounded-3xl border border-white/10 hover:border-emerald-500/40 transition overflow-hidden flex flex-col');
    const head = el('div', 'flex items-center gap-3 px-5 pt-5');
    const av = el('div', 'w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-black flex items-center justify-center shrink-0', (it.farmer.farmName || '?').slice(0, 1).toUpperCase());
    head.appendChild(av);
    const who = el('div', 'min-w-0 flex-1');
    who.appendChild(el('div', 'font-extrabold text-white truncate', it.farmer.farmName));
    who.appendChild(el('div', 'text-xs text-slate-400 truncate', it.farmer.region + ' · ' + timeAgo(it.updatedAt)));
    head.appendChild(who);
    const z = WH_ZONES[it.zone];
    head.appendChild(whPill(z.short, z.cls, z.icon));
    card.appendChild(head);

    const photo = el('div', 'relative mt-4 aspect-[16/9] bg-gradient-to-br from-emerald-900/60 via-slate-900 to-slate-950 overflow-hidden');
    const src = whImg(it.photoUrl);
    if (src) {
        const img = el('img', 'w-full h-full object-cover');
        img.src = src; img.alt = it.name; img.loading = 'lazy';
        img.addEventListener('error', function () { img.remove(); });
        photo.appendChild(img);
    }
    const ph = el('div', 'absolute inset-0 flex items-center justify-center -z-0');
    ph.appendChild(el('i', 'fa-solid text-6xl text-emerald-500/25 ' + (WH_CAT_ICONS[it.category] || 'fa-box')));
    photo.insertBefore(ph, photo.firstChild);
    const chips = el('div', 'absolute left-3 top-3 flex flex-wrap gap-1.5');
    if (it.grade) chips.appendChild(whPill('Sifat ' + it.grade, 'bg-slate-950/70 text-emerald-300 border-emerald-500/40', 'fa-medal'));
    if (it.sizeClass) chips.appendChild(whPill(SIZE_LABELS[it.sizeClass], 'bg-slate-950/70 text-slate-200 border-white/20', 'fa-ruler'));
    photo.appendChild(chips);
    card.appendChild(photo);

    const body = el('div', 'p-5 space-y-4 flex-1 flex flex-col');
    const titleRow = el('div', 'space-y-1');
    titleRow.appendChild(el('h3', 'text-xl font-extrabold text-white', it.name));
    const meta = el('div', 'flex flex-wrap items-center gap-2 text-xs text-slate-400 font-semibold');
    meta.appendChild(document.createTextNode(it.category));
    if (it.packagingType) meta.appendChild(whPill(it.packagingType + (it.packageWeightKg ? ' · ' + Number(it.packageWeightKg) + ' kg' : ''), 'bg-white/5 text-slate-300 border-white/15', 'fa-box-open'));
    titleRow.appendChild(meta);
    if (it.description) titleRow.appendChild(el('p', 'text-sm text-slate-400 leading-relaxed', it.description));
    body.appendChild(titleRow);

    const stats = el('div', 'grid grid-cols-3 gap-2');
    stats.appendChild(whStat('Mavjud', kg(it.availableKg), 'text-emerald-300'));
    stats.appendChild(whStat('Narx / kg', money(it.pricePerKg)));
    const ex = whExpiry(it);
    stats.appendChild(whStat('Yaroqlilik', ex ? ex.text : '—', ex ? ex.tone : 'text-slate-400'));
    body.appendChild(stats);
    body.appendChild(whClimateBlock(it));
    body.appendChild(whZoneStepper(it.zone, it.status));

    if (mode === 'owner') {
        const st = WH_STATUS[it.status];
        const row = el('div', 'flex flex-wrap items-center gap-2');
        row.appendChild(whPill(st.label, st.cls));
        if (it.code) {
            const cp = el('button', 'text-[11px] font-mono font-bold text-slate-300 bg-slate-950/60 border border-white/10 rounded-full px-3 py-1 flex items-center gap-1.5 hover:border-emerald-500/40 transition');
            cp.type = 'button'; cp.title = "Shtrix-kod / QR'ni ko'rish";
            cp.appendChild(el('i', 'fa-solid fa-barcode text-emerald-400'));
            cp.appendChild(document.createTextNode(it.code));
            cp.addEventListener('click', function () { openCodeLabel(it.code, it.name, it.farmer ? it.farmer.farmName : ''); });
            row.appendChild(cp);
        }
        body.appendChild(row);
        const w = el('div', 'grid grid-cols-3 gap-2');
        w.appendChild(whStat("E'lon qilingan", kg(it.declaredWeightKg)));
        w.appendChild(whStat('Tortilgan', it.receivedWeightKg ? kg(it.receivedWeightKg) : '—'));
        w.appendChild(whStat('Yaroqsiz', kg(it.rejectedKg), Number(it.rejectedKg) > 0 ? 'text-rose-300' : 'text-white'));
        body.appendChild(w);
        if (it.inspectionNotes) body.appendChild(el('p', 'text-xs text-slate-400', 'Tekshiruv izohi: ' + it.inspectionNotes));
        if (Number(it.reservedKg) > 0) body.appendChild(el('p', 'text-xs font-semibold text-amber-300', kg(it.reservedKg) + ' marketlar buyurtmasi uchun zaxiralangan.'));
    }

    const actions = el('div', 'mt-auto pt-1 flex flex-wrap gap-2');
    const abtn = function (icon, label, primary, fn) {
        const b = el('button', 'flex-1 min-w-[8rem] flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-extrabold border transition active:scale-95 ' + (primary
            ? 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25'
            : 'border-white/15 text-slate-200 hover:bg-white/10'));
        b.type = 'button';
        b.appendChild(el('i', 'fa-solid ' + icon));
        b.appendChild(el('span', '', label));
        b.addEventListener('click', fn);
        return b;
    };
    if (mode === 'market') {
        actions.appendChild(abtn('fa-cart-shopping', 'Buyurtma berish', true, function () { whOrderDialog(it); }));
    } else {
        if (it.status !== 'DEPLETED' && it.status !== 'REJECTED') actions.appendChild(abtn('fa-camera', it.photoUrl ? "Rasmni almashtirish" : "Rasm qo'shish", false, function () { whPhotoDialog(it); }));
        if (it.status === 'ANNOUNCED') actions.appendChild(abtn('fa-ban', "E'lonni bekor qilish", false, function () { whCancelAnnouncement(it); }));
    }
    if (actions.childNodes.length) body.appendChild(actions);
    card.appendChild(body);
    return card;
}

// ----- Fermer: dialoglar -----
function whAnnounceDialog() {
    openWhForm({
        title: 'Omborga yuk yuborish', sub: "Yukingiz haqida ma'lumot bering. Dispetcher qabul qilib, tortadi va sifatini tekshiradi.", icon: 'fa-paper-plane', submit: "E'lon qilish",
        fields: [
            { name: 'name', label: 'Mahsulot nomi', required: true, placeholder: 'Masalan: Kartoshka (Sante)', maxLength: 80 },
            { name: 'category', label: 'Toifa', type: 'select', options: WH_CATEGORIES.map(function (c) { return [c, c]; }), value: 'Sabzavot' },
            { name: 'declaredWeightKg', label: "Taxminiy og'irlik (kg)", type: 'number', min: 1, max: 1000000, required: true, hint: "Haqiqiy og'irlik omborda tortilganda aniqlanadi." },
            { name: 'pricePerKg', label: "Narx (so'm / kg)", type: 'number', min: 1, required: true },
            { name: 'description', label: 'Izoh (ixtiyoriy)', type: 'textarea', hint: "Navi, hosil sanasi, qadoqlanishi..." },
            { name: 'photo', label: 'Rasm (ixtiyoriy)', type: 'file', hint: 'JPG, PNG yoki WEBP, 3 MB gacha.' }
        ],
        onSubmit: async function (v) {
            const created = await authed('POST', '/warehouse/items', { name: v.name, category: v.category, declaredWeightKg: v.declaredWeightKg, pricePerKg: v.pricePerKg, description: v.description });
            if (v.photo) { try { await whUploadPhoto(created.id, v.photo); } catch (e) { showToast("E'lon qo'shildi, lekin rasm yuklanmadi: " + e.messages[0], 5000); } }
        },
        done: "E'lon qo'shildi. Yukni omborga olib boring."
    });
}
function whPhotoDialog(it) {
    openWhForm({
        title: 'Mahsulot rasmi', sub: it.name, icon: 'fa-camera', submit: 'Yuklash',
        fields: [{ name: 'photo', label: 'Rasm', type: 'file', required: true, hint: 'JPG, PNG yoki WEBP, 3 MB gacha.' }],
        onSubmit: async function (v) { if (!v.photo) throw { messages: ['Rasmni tanlang.'] }; await whUploadPhoto(it.id, v.photo); },
        done: 'Rasm yangilandi.'
    });
}
async function whCancelAnnouncement(it) {
    if (!window.confirm(T('"{0}" e\'lonini bekor qilasizmi?', it.name))) return;
    try { await authed('DELETE', '/warehouse/items/' + it.id); showToast("E'lon bekor qilindi."); whRefresh(); }
    catch (err) { if (err.status !== 401) showToast(err.raw || err.messages[0], 5000); }
}

// ----- Market: buyurtma -----
function whOrderDialog(it) {
    const avail = Number(it.availableKg);
    openWhForm({
        title: 'Buyurtma berish', sub: it.name + ' · ' + it.farmer.farmName + ' · mavjud: ' + kg(avail), icon: 'fa-cart-shopping', submit: 'Buyurtma berish',
        fields: [
            { name: 'quantityKg', label: 'Miqdor (kg)', type: 'number', min: 0.01, max: avail, required: true, hint: 'Jami: —' },
            { name: 'note', label: 'Izoh (ixtiyoriy)', type: 'textarea', hint: "Masalan: ertalab soat 8 gacha yetkazing." }
        ],
        onBuilt: function (inputs) {
            const q = inputs.quantityKg;
            q.addEventListener('input', function () {
                const n = Number(String(q.value).replace(',', '.'));
                q._hint.textContent = 'Jami: ' + (isFinite(n) && n > 0 ? money(n * Number(it.pricePerKg)) : '—') + ' (narx: ' + money(it.pricePerKg) + ' / kg)';
            });
        },
        onSubmit: async function (v) { await authed('POST', '/warehouse/orders', { itemId: it.id, quantityKg: v.quantityKg, note: v.note }); },
        done: "Buyurtma qabul qilindi. Miqdor siz uchun zaxiralandi."
    });
}

// ----- Fermer va market sahifalari -----
let whFeedState = { q: '', category: '', storageType: '', page: 1 };
let whFarmerZone = 'ALL';

function whQuery(obj) {
    const p = Object.keys(obj).filter(function (k) { return obj[k] !== '' && obj[k] !== undefined && obj[k] !== null && obj[k] !== 'ALL'; })
        .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]); });
    return p.length ? '?' + p.join('&') : '';
}

async function renderWhFarmer(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Omborxona yuklanmoqda...'));
    let data;
    try { data = await authed('GET', '/warehouse/items/mine' + whQuery({ zone: whFarmerZone, limit: 30 })); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderWhFarmer(user); }));
    }
    if (rid !== dashRenderId) return;
    const head = el('div', 'space-y-3');
    const row = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    row.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Omborxonadagi yuklarim'));
    const btns = el('div', 'flex gap-2');
    btns.appendChild(refreshButton(function () { renderWhFarmer(user); }));
    btns.appendChild(actionBtn('fa-paper-plane', 'Yuk yuborish', true, whAnnounceDialog));
    row.appendChild(btns);
    head.appendChild(row);
    head.appendChild(el('p', 'text-sm text-slate-400', "Omborga yuborgan yuklaringiz holati, zonasi va saqlash sharoiti (harorat, namlik) shu yerda ko'rinadi."));
    const chips = el('div', 'flex flex-wrap gap-2');
    [['ALL', 'Hammasi']].concat(WH_ZONE_ORDER.map(function (z) { return [z, WH_ZONES[z].label]; })).forEach(function (f) {
        const c = el('button', 'mp-chip px-4 py-1.5 rounded-full border border-white/15 text-xs font-bold text-slate-300 transition hover:border-emerald-500/50' + (whFarmerZone === f[0] ? ' active' : ''), f[1]);
        c.type = 'button';
        c.addEventListener('click', function () { whFarmerZone = f[0]; renderWhFarmer(user); });
        chips.appendChild(c);
    });
    head.appendChild(chips);
    const nodes = [head];
    if (data.items.length) {
        const grid = el('div', 'fluid-cards-lg');
        data.items.forEach(function (it) { grid.appendChild(buildWhPost(it, 'owner')); });
        nodes.push(grid);
        if (data.total > data.items.length) nodes.push(el('p', 'text-xs text-slate-500 text-center', 'Eng so\'nggi ' + data.items.length + ' ta yuk ko\'rsatildi (jami ' + data.total + ').'));
    } else nodes.push(whFarmerZone === 'ALL'
        ? emptyState({ art: 'warehouse', title: "Omborxonada yukingiz yo'q", text: "Hosilingizni sifat nazorati va sovutgichli saqlash uchun omborga yuboring: narx ko'tarilganda soting.", cta: { label: 'Omborga yuk yuborish', icon: 'fa-paper-plane', fn: whAnnounceDialog } })
        : emptyState({ art: 'search', compact: true, title: "Bu zonada yuklaringiz yo'q", text: 'Boshqa zonani tanlab ko\'ring.' }));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

let whSearchTimer = null;
async function renderWhFeed(user, append) {
    const rid = ++dashRenderId;
    if (!append) dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Tayyor mahsulotlar yuklanmoqda...'));
    let data;
    try { data = await authed('GET', '/warehouse/feed' + whQuery({ q: whFeedState.q, category: whFeedState.category, storageType: whFeedState.storageType, page: whFeedState.page, limit: 12 })); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderWhFeed(user); }));
    }
    if (rid !== dashRenderId) return;
    const head = el('div', 'space-y-3');
    const row = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    row.appendChild(el('h2', 'text-2xl font-extrabold text-white', "Omborxona: jo'natishga tayyor mahsulotlar"));
    row.appendChild(refreshButton(function () { whFeedState.page = 1; renderWhFeed(user); }));
    head.appendChild(row);
    head.appendChild(el('p', 'text-sm text-slate-400', "Sifati tekshirilgan, saralangan va jo'natish zonasida turgan yuklar. Kerakli postni tanlab, buyurtma bering."));
    const filters = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-3');
    const search = el('input', 'auth-input'); search.type = 'search'; search.placeholder = 'Mahsulot yoki xo\'jalik nomi...'; search.value = whFeedState.q; search.id = 'wh-search';
    search.addEventListener('input', function () {
        clearTimeout(whSearchTimer);
        whSearchTimer = setTimeout(function () { whFeedState.q = search.value.trim(); whFeedState.page = 1; renderWhFeed(user); }, 400);
    });
    const cat = el('select', 'auth-input'); cat.appendChild(new Option('Barcha toifalar', ''));
    WH_CATEGORIES.forEach(function (c) { cat.appendChild(new Option(c, c)); });
    cat.value = whFeedState.category;
    cat.addEventListener('change', function () { whFeedState.category = cat.value; whFeedState.page = 1; renderWhFeed(user); });
    const stor = el('select', 'auth-input'); stor.appendChild(new Option('Barcha saqlash turlari', ''));
    Object.keys(STORAGE_TYPES).forEach(function (k) { stor.appendChild(new Option(STORAGE_TYPES[k].label, k)); });
    stor.value = whFeedState.storageType;
    stor.addEventListener('change', function () { whFeedState.storageType = stor.value; whFeedState.page = 1; renderWhFeed(user); });
    filters.append(search, cat, stor);
    head.appendChild(filters);
    const nodes = [head];
    if (data.items.length) {
        const grid = el('div', 'fluid-cards-lg');
        data.items.forEach(function (it) { grid.appendChild(buildWhPost(it, 'market')); });
        nodes.push(grid);
        const pager = el('div', 'flex items-center justify-center gap-3');
        if (data.page > 1) { const b = actionBtn('fa-chevron-left', 'Oldingi', false, function () { whFeedState.page--; renderWhFeed(user); }); pager.appendChild(b); }
        pager.appendChild(el('span', 'text-xs font-bold text-slate-400', data.page + ' / ' + data.pages + ' · jami ' + data.total + ' ta'));
        if (data.page < data.pages) { const b = actionBtn('fa-chevron-right', 'Keyingi', false, function () { whFeedState.page++; renderWhFeed(user); }); pager.appendChild(b); }
        nodes.push(pager);
    } else nodes.push(whFeedState.q || whFeedState.category || whFeedState.storageType
        ? emptyState({ art: 'search', compact: true, title: 'Filtrga mos mahsulot topilmadi', text: "So'rovni o'zgartirib ko'ring.", cta: { label: 'Filtrlarni tozalash', icon: 'fa-filter-circle-xmark', fn: function () { whFeedState = { q: '', category: '', storageType: '', page: 1 }; renderWhFeed(user); } } })
        : emptyState({ art: 'warehouse', title: "Hozircha jo'natishga tayyor mahsulot yo'q", text: "Fermerlar yuk yuborib, u tekshiruvdan o'tgach mahsulotlar shu yerda ko'rinadi.", cta: { label: 'Yangilash', icon: 'fa-rotate', fn: function () { renderWhFeed(user); } } }));
    dashContent.replaceChildren.apply(dashContent, nodes);
    if (whFeedState.q) { const s = document.getElementById('wh-search'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }
}

// ----- Buyurtmalar (hamma rollar uchun) -----
let whOrderFilter = 'ALL';
function whOrderStepper(o) {
    if (o.status === 'CANCELLED') {
        const b = el('div', 'rounded-xl border border-slate-500/30 bg-slate-500/10 px-4 py-2.5 text-sm text-slate-300 flex items-center gap-2');
        b.appendChild(el('i', 'fa-solid fa-ban text-slate-400'));
        b.appendChild(document.createTextNode('Buyurtma bekor qilingan, zaxira qaytarilgan.'));
        return b;
    }
    const idx = WH_ORDER_STEPS.indexOf(o.status);
    const wrap = el('div', 'grid grid-cols-5 gap-1');
    WH_ORDER_STEPS.forEach(function (s, i) {
        const col = el('div', 'flex flex-col items-center gap-1.5 text-center');
        col.appendChild(el('div', 'h-1.5 w-full rounded-full ' + (i <= idx ? (i === idx ? 'bg-emerald-400' : 'bg-emerald-500/60') : 'bg-white/10')));
        col.appendChild(el('span', 'text-[10px] font-bold leading-tight ' + (i === idx ? 'text-emerald-300' : 'text-slate-500'), WH_ORDER_STATUS[s].label));
        wrap.appendChild(col);
    });
    return wrap;
}
function whPartyLine(icon, label, name, sub, phone) {
    const row = el('div', 'flex items-center justify-between gap-3 rounded-xl bg-slate-950/40 border border-white/5 px-3.5 py-2.5');
    const l = el('div', 'min-w-0');
    l.appendChild(el('div', 'text-[10px] font-bold uppercase tracking-wider text-emerald-400', label));
    l.appendChild(el('div', 'text-sm font-bold text-white truncate', name));
    if (sub) l.appendChild(el('div', 'text-xs text-slate-400 break-words', sub));
    row.appendChild(l);
    if (phone) {
        const a = el('a', 'shrink-0 text-xs font-extrabold px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition');
        a.href = 'tel:' + phone; a.textContent = phone;
        row.appendChild(a);
    }
    return row;
}
function buildWhOrderCard(o, viewer) {
    const card = el('div', 'glass rounded-2xl border border-white/10 p-5 space-y-4');
    const top = el('div', 'flex items-start gap-4');
    const thumb = el('div', 'w-16 h-16 rounded-xl overflow-hidden bg-emerald-500/10 border border-white/10 flex items-center justify-center shrink-0');
    const src = whImg(o.item.photoUrl);
    if (src) { const im = el('img', 'w-full h-full object-cover'); im.src = src; im.alt = ''; im.addEventListener('error', function () { im.remove(); }); thumb.appendChild(im); }
    else thumb.appendChild(el('i', 'fa-solid text-xl text-emerald-400/60 ' + (WH_CAT_ICONS[o.item.category] || 'fa-box')));
    top.appendChild(thumb);
    const info = el('div', 'min-w-0 flex-1');
    info.appendChild(el('h4', 'font-extrabold text-white truncate', o.item.name));
    info.appendChild(el('p', 'text-xs text-slate-400 font-semibold', kg(o.quantityKg) + ' · ' + money(o.pricePerKg) + ' / kg'));
    info.appendChild(el('p', 'text-sm font-extrabold text-emerald-300', 'Jami: ' + money(o.totalPrice)));
    top.appendChild(info);
    const ms = WH_ORDER_STATUS[o.status];
    const right = el('div', 'shrink-0 text-right space-y-1.5');
    right.appendChild(el('span', 'inline-block text-xs font-bold px-3 py-1 rounded-full border ' + ms.cls, ms.label));
    right.appendChild(el('div', 'text-[11px] text-slate-500', formatDateTime(o.createdAt)));
    top.appendChild(right);
    card.appendChild(top);
    card.appendChild(whOrderStepper(o));

    const parties = el('div', 'space-y-2');
    if (viewer !== 'market') parties.appendChild(whPartyLine('', 'Xaridor', o.market.companyName, [o.market.region, o.market.district, o.market.address].filter(Boolean).join(', '), o.market.phone));
    if (viewer !== 'farmer') parties.appendChild(whPartyLine('', 'Fermer', o.farmer.farmName, o.farmer.region, viewer === 'ops' ? o.farmer.phone : null));
    if (o.driver) parties.appendChild(whPartyLine('', 'Haydovchi', o.driver.fullName, o.driver.vehicleType + ' · ' + o.driver.plateNumber, o.driver.phone));
    card.appendChild(parties);
    if (o.note) card.appendChild(el('p', 'text-xs text-slate-400', 'Izoh: ' + o.note));

    // Kafolatlangan to'lov (Escrow): market umumiy summani, fermer sof ulushini, dispetcher hammasini ko'radi
    if (o.payment) {
        const pr = el('div', 'rounded-xl bg-blue-500/5 border border-blue-500/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2');
        const pl = el('div', 'min-w-0');
        pl.appendChild(el('div', 'text-[10px] font-bold uppercase tracking-wider text-blue-300', "Kafolatlangan to'lov (Escrow)"));
        const amt = o.payment.amount != null ? moneyExact(o.payment.amount) : '';
        const line = viewer === 'farmer' ? 'Sizga: ' + moneyExact(o.payment.farmerAmount) + " · xizmat haqi: " + moneyExact(o.payment.feeAmount)
            : viewer === 'ops' ? amt + ' · fermerga: ' + moneyExact(o.payment.farmerAmount) + ' · omborxona haqi: ' + moneyExact(o.payment.feeAmount)
            : amt;
        pl.appendChild(el('div', 'text-sm font-bold text-white', line));
        pr.appendChild(pl);
        pr.appendChild(paymentPill(o.payment.status, true));
        card.appendChild(pr);
    }
    if (o.shipment) {
        const sm = SHIPMENT_STATUS[o.shipment.status];
        const sl = el('div', 'flex flex-wrap items-center gap-2 text-xs text-slate-400');
        sl.appendChild(el('i', 'fa-solid fa-truck-fast text-emerald-400'));
        sl.appendChild(document.createTextNode('Yuk tashish holati: '));
        sl.appendChild(el('span', 'font-bold px-2.5 py-0.5 rounded-full border ' + sm.cls, sm.label));
        card.appendChild(sl);
    }
    if (o.status === 'DISPATCHED' && o.shipment && viewer !== 'driver') card.appendChild(buildTrackPanel({ id: o.shipment.id }, { originKind: 'warehouse' }));
    if (o.awaitingConfirmation) {
        const ab = el('div', 'rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-200 flex items-start gap-2');
        ab.appendChild(el('i', 'fa-solid fa-hourglass-half mt-0.5'));
        ab.appendChild(document.createTextNode(viewer === 'farmer'
            ? "Yuk yetkazildi. Xaridor yoki dispetcher tasdiqlagach pul hisobingizga o'tadi."
            : "Haydovchi yukni yetkazganini bildirdi. Qabul qilinganini tasdiqlang: shundan so'ng pul fermerga o'tkaziladi."));
        card.appendChild(ab);
    } else if (o.payment && o.payment.status === 'RELEASED') {
        card.appendChild(el('p', 'text-xs font-semibold text-emerald-300 flex items-center gap-2', "✓ To'lov yakunlandi: mablag' fermerga o'tkazildi."));
    } else if (o.payment && o.payment.status === 'REFUNDED') {
        card.appendChild(el('p', 'text-xs font-semibold text-rose-300 flex items-center gap-2', "↩ Mablag' xaridorga qaytarildi."));
    }

    const act = el('div', 'flex flex-wrap gap-2');
    const mk = function (icon, label, primary, fn) {
        const b = el('button', 'flex-1 min-w-[9rem] flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-extrabold border transition disabled:opacity-50 ' + (primary
            ? 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400' : 'border-white/15 text-slate-200 hover:bg-white/10'));
        b.type = 'button';
        b.appendChild(el('i', 'fa-solid ' + icon));
        b.appendChild(el('span', '', label));
        b.addEventListener('click', function () { b.disabled = true; Promise.resolve(fn()).finally(function () { b.disabled = false; }); });
        return b;
    };
    const call = async function (method, path, body, msg) {
        try { await authed(method, path, body); showToast(msg, 3000); whRefresh(); }
        catch (err) { if (err.status !== 401) showToast(err.raw || err.messages[0], 5000); }
    };
    if (viewer === 'ops') {
        if (o.status === 'PENDING') act.appendChild(mk('fa-hand', "Yig'ishni boshlash", true, function () { return call('PATCH', '/warehouse/orders/' + o.id + '/picking', undefined, "Yig'ish boshlandi."); }));
        if (o.status === 'PICKING') act.appendChild(mk('fa-check-double', "Yig'ildi", true, function () { return call('PATCH', '/warehouse/orders/' + o.id + '/picked', undefined, "Buyurtma yig'ildi."); }));
        if (o.status === 'PICKED' && o.shipment && o.shipment.status === 'OPEN') act.appendChild(mk('fa-user-plus', 'Haydovchi biriktirish', true, function () { return whDispatchDialog(o); }));
        if (o.status === 'PICKED' && o.shipment && o.shipment.status === 'LOADING') act.appendChild(mk('fa-truck-fast', "Yuklandi: jo'natish", true, function () {
            return window.confirm(T("Yuk haydovchiga yuklanganini tasdiqlaysizmi? Qoldiq kamayadi va yuk yo'lga chiqadi.")) ? call('PATCH', '/warehouse/orders/' + o.id + '/dispatch', undefined, "Yuk jo'natildi. GPS kuzatuv boshlandi.") : Promise.resolve();
        }));
        if (['PENDING', 'PICKING', 'PICKED'].indexOf(o.status) !== -1) act.appendChild(mk('fa-ban', 'Bekor qilish', false, function () { return window.confirm(T('Buyurtmani bekor qilasizmi?')) ? call('PATCH', '/warehouse/orders/' + o.id + '/cancel', undefined, 'Buyurtma bekor qilindi.') : Promise.resolve(); }));
        if (o.status === 'DISPATCHED' || o.awaitingConfirmation) act.appendChild(mk('fa-circle-check', o.awaitingConfirmation ? "Tasdiqlash: pulni o'tkazish" : 'Yetkazildi deb tasdiqlash', o.awaitingConfirmation, function () { return call('PATCH', '/warehouse/orders/' + o.id + '/deliver', undefined, "Tasdiqlandi. Mablag' fermerga o'tkazildi."); }));
        if (o.item.code) act.appendChild(mk('fa-barcode', 'Shtrix-kod / QR', false, function () { openCodeLabel(o.item.code, o.item.name, o.farmer.farmName); return Promise.resolve(); }));
    } else if (viewer === 'market') {
        if (['PENDING', 'PICKING'].indexOf(o.status) !== -1) act.appendChild(mk('fa-ban', 'Bekor qilish', false, function () { return window.confirm(T('Buyurtmani bekor qilasizmi?')) ? call('PATCH', '/warehouse/orders/' + o.id + '/cancel', undefined, 'Buyurtma bekor qilindi.') : Promise.resolve(); }));
        if (o.status === 'DISPATCHED' || o.awaitingConfirmation) act.appendChild(mk('fa-circle-check', o.awaitingConfirmation ? "Qabul qildim: pulni o'tkazish" : 'Qabul qildim', true, function () { return call('PATCH', '/warehouse/orders/' + o.id + '/deliver', undefined, "Qabul qilindi. Mablag' fermerga o'tkazildi. Rahmat!"); }));
    }
    if (act.childNodes.length) card.appendChild(act);
    return card;
}

async function whDispatchDialog(o) {
    let drivers;
    try { drivers = await authed('GET', '/warehouse/drivers'); } catch (err) { if (err.status !== 401) showToast(err.messages[0], 5000); return; }
    if (!drivers.length) return showToast("Hali ro'yxatdan o'tgan haydovchi yo'q.", 5000);
    openWhForm({
        title: 'Haydovchi biriktirish', sub: o.item.name + ' · ' + kg(o.quantityKg), icon: 'fa-user-plus', submit: 'Biriktirish',
        fields: [{ name: 'driverId', label: 'Haydovchi', type: 'select', required: true,
            options: drivers.map(function (d) { return [d.id, d.fullName + ' · ' + d.plateNumber + ' · ' + kg(d.capacityKg) + trustText(d.trust) + (Number(d.capacityKg) < Number(o.quantityKg) ? ' (sig\'im yetmaydi)' : '')]; }) }],
        onSubmit: function (v) { return authed('PATCH', '/warehouse/orders/' + o.id + '/assign', { driverId: v.driverId }); },
        done: "Haydovchi biriktirildi. Yuk uning kabinetida ko'rinadi."
    });
}

async function renderWhOrders(user) {
    const rid = ++dashRenderId;
    const staff = isStaffRole(user);
    const viewer = staff ? 'ops' : user.role === 'MARKET' ? 'market' : user.role === 'DRIVER' ? 'driver' : 'farmer';
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Buyurtmalar yuklanmoqda...'));
    let list;
    try { list = await authed('GET', staff ? '/warehouse/orders' : '/warehouse/orders/mine'); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderWhOrders(user); }));
    }
    if (rid !== dashRenderId) return;
    const head = el('div', 'space-y-3');
    const row = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    row.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Ombor buyurtmalari'));
    row.appendChild(refreshButton(function () { renderWhOrders(user); }));
    head.appendChild(row);
    const open = function (o) { return ['DELIVERED', 'CANCELLED'].indexOf(o.status) === -1 || o.awaitingConfirmation; };
    const chips = el('div', 'flex flex-wrap gap-2');
    [['ALL', 'Hammasi', list.length], ['OPEN', 'Faol', list.filter(open).length], ['DONE', 'Yakunlangan', list.filter(function (o) { return !open(o); }).length]].forEach(function (f) {
        const c = el('button', 'mp-chip px-4 py-1.5 rounded-full border border-white/15 text-xs font-bold text-slate-300 transition hover:border-emerald-500/50' + (whOrderFilter === f[0] ? ' active' : ''), f[1] + ' (' + f[2] + ')');
        c.type = 'button';
        c.addEventListener('click', function () { whOrderFilter = f[0]; renderWhOrders(user); });
        chips.appendChild(c);
    });
    head.appendChild(chips);
    const items = list.filter(function (o) { return whOrderFilter === 'ALL' || (whOrderFilter === 'OPEN' ? open(o) : !open(o)); });
    const nodes = [head];
    if (items.length) {
        const grid = el('div', 'fluid-cards-lg');
        items.forEach(function (o) { grid.appendChild(buildWhOrderCard(o, viewer)); });
        nodes.push(grid);
    } else nodes.push(list.length
        ? emptyState({ art: 'search', compact: true, title: "Bu holatdagi buyurtmalar yo'q", text: "Boshqa holatni tanlab ko'ring." })
        : viewer === 'market'
            ? emptyState({ art: 'warehouse', title: 'Hali buyurtma bermagansiz', text: "Omborxonadan saralangan va sifat nazoratidan o'tgan mahsulotni buyurtma qiling.", cta: { label: "Omborxonaga o'tish", icon: 'fa-warehouse', fn: function () { selectDashTab('warehouse'); } } })
            : emptyState({ art: 'bookings', title: 'Hali buyurtmalar yo\'q', text: viewer === 'driver' ? "Sizga biriktirilgan ombor jo'natmalari yo'q." : "Marketlar buyurtma berganda ular shu yerda ko'rinadi." }));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Dispetcher: zonalar taxtasi -----
async function whUnitOptions(item, forZone) {
    const units = await authed('GET', '/warehouse/units');
    const need = item.storageType;
    return units.map(function (u) {
        const free = Number(u.capacityKg) - Number(u.usedKg);
        const fits = u.type === need || need === 'DRY' || (need === 'VENTILATED' && u.type === 'COLD'); // serverdagi qoida bilan bir xil
        return [u.id, u.name + ' · ' + STORAGE_TYPES[u.type].label + ' · bo\'sh: ' + kg(Math.max(0, free)) + (fits ? '' : ' (mos emas)')];
    });
}
function whReceiveDialog(it) {
    openWhForm({
        title: 'Yukni qabul qilish', sub: it.name + ' · ' + it.farmer.farmName, icon: 'fa-dolly', submit: 'Qabul qilish va shtrix-kod berish',
        fields: [
            { name: 'measuredWeightKg', label: "Tortilgan og'irlik (kg)", type: 'number', min: 0.01, required: true, value: Number(it.declaredWeightKg), hint: "E'lon qilingan: " + kg(it.declaredWeightKg) },
            { name: 'rfidTag', label: 'RFID teg (ixtiyoriy)', hint: "Skaner bilan o'qing yoki qo'lda kiriting (4-64 belgi)." }
        ],
        onSubmit: function (v) { return authed('POST', '/warehouse/items/' + it.id + '/receive', { measuredWeightKg: v.measuredWeightKg, rfidTag: v.rfidTag }); },
        done: 'Yuk qabul qilindi va shtrix-kod berildi.',
        after: function (res) { if (res && res.code) setTimeout(function () { openCodeLabel(res.code, it.name, it.farmer.farmName); }, 300); }
    });
}
function whInspectDialog(it) {
    openWhForm({
        title: 'Sifat tekshiruvi', sub: it.name + ' · ' + kg(it.weightKg) + ' · ' + (it.code || ''), icon: 'fa-clipboard-check', submit: 'Natijani saqlash',
        fields: [
            { name: 'decision', label: 'Qaror', type: 'select', options: [['accept', 'Qabul qilinadi'], ['reject', 'To\'liq rad etiladi']], value: 'accept' },
            { name: 'grade', label: 'Sifat bahosi', type: 'select', options: [['A', 'A — a\'lo'], ['B', 'B — yaxshi'], ['C', 'C — qoniqarli']], value: 'A' },
            { name: 'rejectedKg', label: 'Yaroqsiz miqdor (kg)', type: 'number', min: 0, max: Number(it.weightKg), value: 0, hint: "Tekshiruvda chiqarib tashlangan qism." },
            { name: 'notes', label: 'Izoh', type: 'textarea' }
        ],
        onSubmit: function (v) {
            const accept = v.decision === 'accept';
            return authed('POST', '/warehouse/items/' + it.id + '/inspect', { accept: accept, grade: accept ? v.grade : undefined, rejectedKg: accept ? (v.rejectedKg || 0) : undefined, notes: v.notes });
        },
        done: 'Tekshiruv natijasi saqlandi.'
    });
}
async function whMoveDialog(it, zone) {
    const needUnit = zone === 'STORAGE' || (zone === 'OUTBOUND' && !it.unitId);
    let options = [];
    if (needUnit) {
        try { options = await whUnitOptions(it, zone); } catch (err) { if (err.status !== 401) showToast(err.messages[0], 5000); return; }
        if (!options.length) return showToast('Avval "Kameralar" bo\'limida kamera/ombor yarating.', 5000);
    }
    const fields = [];
    if (needUnit) fields.push({ name: 'unitId', label: zone === 'STORAGE' ? 'Qaysi kameraga' : 'Qaysi kamerada turadi', type: 'select', options: options, required: true });
    if (needUnit) fields.push({ name: 'override', type: 'checkbox', label: "Mos bo'lmasa ham majburan joylash (masalan, vaqtincha)" });
    openWhForm({
        title: WH_ZONES[zone].label + ' zonasiga', sub: it.name + ' · ' + kg(it.weightKg), icon: WH_ZONES[zone].icon, submit: "Ko'chirish",
        fields: fields.length ? fields : [{ name: 'noop', type: 'checkbox', label: "Yuk " + WH_ZONES[zone].label + " zonasiga o'tkaziladi. Davom etasizmi?", value: true }],
        onSubmit: function (v) { return authed('POST', '/warehouse/items/' + it.id + '/move', { zone: zone, unitId: v.unitId, override: v.override ? true : undefined }); },
        done: "Yuk " + WH_ZONES[zone].label + " zonasiga o'tkazildi."
    });
}
function whSortDialog(it) {
    openWhForm({
        title: 'Saralash va qadoqlash', sub: it.name + ' · mavjud: ' + kg(it.availableKg), icon: 'fa-boxes-packing', submit: 'Saqlash',
        fields: [
            { name: 'sizeClass', label: "O'lcham sinfi (kalibrlash)", type: 'select', options: [['', '— o\'zgartirmaslik —'], ['SMALL', 'Kichik'], ['MEDIUM', "O'rta"], ['LARGE', 'Katta']], value: it.sizeClass || '' },
            { name: 'rejectedKg', label: 'Yaroqsiz (chiqit) miqdor, kg', type: 'number', min: 0, max: Number(it.availableKg), hint: 'Saralashda chiqarib tashlangan mahsulot qoldiqdan ayriladi.' },
            { name: 'packagingType', label: 'Qadoq turi (supermarket talabi)', placeholder: 'Masalan: Karton quti 10 kg', maxLength: 60, value: it.packagingType || '' },
            { name: 'packageWeightKg', label: 'Bitta qadoq og\'irligi, kg', type: 'number', min: 0.01, max: 1000, value: it.packageWeightKg ? Number(it.packageWeightKg) : undefined }
        ],
        onSubmit: function (v) {
            return authed('POST', '/warehouse/items/' + it.id + '/sort', { sizeClass: v.sizeClass || undefined, rejectedKg: v.rejectedKg, packagingType: v.packagingType, packageWeightKg: v.packageWeightKg });
        },
        done: 'Saralash natijasi saqlandi.'
    });
}
function whCountDialog(it) {
    openWhForm({
        title: 'Inventarizatsiya (sanash)', sub: it.name + ' · tizimda: ' + kg(it.weightKg) + (Number(it.reservedKg) > 0 ? ' · zaxira: ' + kg(it.reservedKg) : ''), icon: 'fa-list-check', submit: 'Qoldiqni tuzatish',
        fields: [
            { name: 'countedKg', label: 'Haqiqiy sanalgan miqdor (kg)', type: 'number', min: Number(it.reservedKg) || 0, required: true, value: Number(it.weightKg) },
            { name: 'note', label: 'Izoh', placeholder: 'Masalan: kamomad, qurib qolish' }
        ],
        onSubmit: function (v) { return authed('POST', '/warehouse/items/' + it.id + '/count', { countedKg: v.countedKg, note: v.note }); },
        done: 'Qoldiq tuzatildi va jurnalga yozildi.'
    });
}
async function whDetailDialog(code) {
    let it;
    try { it = await authed('GET', '/warehouse/scan/' + encodeURIComponent(code)); }
    catch (err) { if (err.status !== 401) showToast(err.status === 404 ? "Bu kod bo'yicha yuk topilmadi." : err.messages[0], 4500); return; }
    let full;
    try { full = await authed('GET', '/warehouse/items/' + it.id); } catch (err) { return; }
    const box = el('div', 'space-y-4');
    box.appendChild(buildWhOpsCard(full, true));
    if (full.code) {
        box.appendChild(sectionTitle('Shtrix-kod / QR'));
        box.appendChild(buildCodeVisual(full.code, full.name, full.farmer.farmName));
    }
    box.appendChild(sectionTitle('Harakatlar jurnali'));
    const list = el('div', 'rounded-2xl border border-white/10 divide-y divide-white/5 max-h-64 overflow-y-auto');
    const TYPE = { RECEIVE: 'Qabul qilindi', INSPECT_REJECT: 'Tekshiruvda chiqarildi', MOVE: "Zona o'zgardi", SORT_WASTE: 'Saralashda chiqit', DISPATCH: "Jo'natildi", ADJUST: 'Inventarizatsiya' };
    full.movements.forEach(function (m) {
        const r = el('div', 'flex items-center justify-between gap-3 px-4 py-2.5 text-sm');
        const l = el('div', 'min-w-0');
        l.appendChild(el('div', 'font-bold text-white', (TYPE[m.type] || m.type) + (m.toZone && m.fromZone !== m.toZone ? ': ' + (m.fromZone ? WH_ZONES[m.fromZone].short + ' → ' : '') + WH_ZONES[m.toZone].short : '')));
        l.appendChild(el('div', 'text-xs text-slate-500', formatDateTime(m.createdAt) + (m.note ? ' · ' + m.note : '')));
        r.appendChild(l);
        const d = Number(m.deltaKg);
        r.appendChild(el('span', 'shrink-0 font-extrabold ' + (d > 0 ? 'text-emerald-300' : d < 0 ? 'text-rose-300' : 'text-slate-500'), d === 0 ? '—' : (d > 0 ? '+' : '') + formatNumber(d) + ' kg'));
        list.appendChild(r);
    });
    box.appendChild(list);
    openWhModal('Yuk ma\'lumoti', it.code || '', box, true);
}

// Dispetcher uchun ixcham yuk kartasi va holatiga mos amallar
function buildWhOpsCard(it, inModal) {
    const card = el('div', (inModal ? '' : 'glass ') + 'rounded-2xl border border-white/10 p-4 space-y-3 bg-slate-950/30');
    const top = el('div', 'flex items-start justify-between gap-2');
    const l = el('div', 'min-w-0');
    l.appendChild(el('div', 'font-extrabold text-white truncate', it.name));
    l.appendChild(el('div', 'text-xs text-slate-400 truncate', it.farmer.farmName + ' · ' + it.farmer.fullName));
    top.appendChild(l);
    const st = WH_STATUS[it.status];
    top.appendChild(whPill(st.label, st.cls));
    card.appendChild(top);
    if (it.code) {
        const c = el('button', 'text-[11px] font-mono font-bold text-slate-300 bg-slate-950/60 border border-white/10 rounded-lg px-2 py-1 flex items-center gap-1.5 hover:border-emerald-500/40 transition');
        c.type = 'button'; c.title = "Batafsil ma'lumot";
        c.appendChild(el('i', 'fa-solid fa-barcode text-emerald-400'));
        c.appendChild(document.createTextNode(it.code));
        if (!inModal) c.addEventListener('click', function () { whDetailDialog(it.code); });
        card.appendChild(c);
    }
    const g = el('div', 'grid grid-cols-3 gap-2');
    g.appendChild(whStat('Qoldiq', kg(it.weightKg)));
    g.appendChild(whStat('Zaxira', kg(it.reservedKg || 0), Number(it.reservedKg) > 0 ? 'text-amber-300' : 'text-white'));
    g.appendChild(whStat('Sifat', it.grade || '—'));
    card.appendChild(g);
    const place = [];
    if (it.climate.unit) place.push(it.climate.unit.name);
    if (it.sizeClass) place.push(SIZE_LABELS[it.sizeClass]);
    if (it.packagingType) place.push(it.packagingType);
    const needs = STORAGE_TYPES[it.storageType];
    card.appendChild(el('div', 'text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-1',
        'Talab: ' + needs.label + (place.length ? ' · ' + place.join(' · ') : '') + (whExpiry(it) ? ' · muddat: ' + whExpiry(it).text : '')));
    if (it.climate.unit && (it.climate.unit.status === 'ALARM' || it.climate.unit.status === 'WARN')) {
        card.appendChild(el('div', 'text-xs font-bold ' + CLIMATE_STATUS[it.climate.unit.status].text, '⚠ Kamera sharoiti: ' + CLIMATE_STATUS[it.climate.unit.status].label));
    }

    const act = el('div', 'flex flex-wrap gap-1.5');
    const b = function (label, icon, fn, primary) {
        const x = el('button', 'flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold border transition ' + (primary
            ? 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400' : 'border-white/15 text-slate-200 hover:bg-white/10'));
        x.type = 'button';
        x.appendChild(el('i', 'fa-solid ' + icon));
        x.appendChild(el('span', '', label));
        x.addEventListener('click', function () { if (inModal) closeWhModal(); fn(); });
        act.appendChild(x);
    };
    if (it.status === 'ANNOUNCED') b('Qabul qilish', 'fa-dolly', function () { whReceiveDialog(it); }, true);
    else if (it.status === 'RECEIVED') b('Sifat tekshiruvi', 'fa-clipboard-check', function () { whInspectDialog(it); }, true);
    else if (it.status === 'ACTIVE') {
        const z = it.zone;
        if (z === 'INBOUND') { b('Saqlashga', 'fa-warehouse', function () { whMoveDialog(it, 'STORAGE'); }, true); b('Saralashga', 'fa-boxes-packing', function () { whMoveDialog(it, 'SORTING'); }); }
        if (z === 'STORAGE') { b('Saralashga', 'fa-boxes-packing', function () { whMoveDialog(it, 'SORTING'); }); b("Jo'natishga", 'fa-truck-ramp-box', function () { whMoveDialog(it, 'OUTBOUND'); }, true); }
        if (z === 'SORTING') { b('Saralash / qadoq', 'fa-sliders', function () { whSortDialog(it); }, true); b('Saqlashga', 'fa-warehouse', function () { whMoveDialog(it, 'STORAGE'); }); b("Jo'natishga", 'fa-truck-ramp-box', function () { whMoveDialog(it, 'OUTBOUND'); }); }
        if (z === 'OUTBOUND') { b('Saqlashga qaytarish', 'fa-rotate-left', function () { whMoveDialog(it, 'STORAGE'); }); b('Saralashga', 'fa-boxes-packing', function () { whMoveDialog(it, 'SORTING'); }); }
        b('Sanash', 'fa-list-check', function () { whCountDialog(it); });
    }
    if (act.childNodes.length) card.appendChild(act);
    return card;
}

let whShowArchive = false;
async function renderWhBoard(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Ombor zonalari yuklanmoqda...'));
    let res;
    try { res = await Promise.all(WH_ZONE_ORDER.map(function (z) { return authed('GET', '/warehouse/items?zone=' + z + '&limit=50'); })); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderWhBoard(user); }));
    }
    if (rid !== dashRenderId) return;
    const head = el('div', 'space-y-3');
    const row = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    row.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Ombor zonalari'));
    const rb = el('div', 'flex gap-2');
    rb.appendChild(refreshButton(function () { renderWhBoard(user); }));
    row.appendChild(rb);
    head.appendChild(row);

    const scan = el('form', 'flex gap-2');
    const sin = el('input', 'auth-input'); sin.placeholder = 'Shtrix-kod yoki RFID kodni skanerlang / kiriting...'; sin.autocomplete = 'off'; sin.maxLength = 80; sin.id = 'wh-scan';
    const sb = el('button', 'shrink-0 px-5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold hover:bg-emerald-400 transition flex items-center gap-2');
    sb.type = 'submit'; sb.appendChild(el('i', 'fa-solid fa-barcode')); sb.appendChild(el('span', 'hidden sm:inline', 'Topish'));
    scan.append(sin, sb);
    if (cameraScanSupported()) {
        const cb2 = el('button', 'shrink-0 px-4 rounded-xl border border-white/15 text-slate-200 font-extrabold hover:bg-white/10 transition flex items-center gap-2');
        cb2.type = 'button'; cb2.title = 'Kamera bilan skanerlash';
        cb2.appendChild(el('i', 'fa-solid fa-camera'));
        cb2.appendChild(el('span', 'hidden sm:inline', 'Kamera'));
        cb2.addEventListener('click', openCameraScan);
        scan.appendChild(cb2);
    }
    scan.addEventListener('submit', function (e) { e.preventDefault(); const v = sin.value.trim(); if (v) { whDetailDialog(v); sin.value = ''; } });
    head.appendChild(scan);
    const arch = el('label', 'flex items-center gap-2 text-xs text-slate-400 cursor-pointer w-fit');
    const cb = el('input', 'accent-emerald-500'); cb.type = 'checkbox'; cb.checked = whShowArchive;
    cb.addEventListener('change', function () { whShowArchive = cb.checked; renderWhBoard(user); });
    arch.append(cb, document.createTextNode("Rad etilgan va to'liq jo'natilganlarni ham ko'rsatish"));
    head.appendChild(arch);

    const cols = el('div', 'grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-4 gap-4');
    WH_ZONE_ORDER.forEach(function (z, i) {
        const data = res[i];
        const items = data.items.filter(function (it) { return whShowArchive || (it.status !== 'REJECTED' && it.status !== 'DEPLETED'); });
        const col = el('section', 'rounded-3xl border border-white/10 bg-slate-900/40 p-4 space-y-3 min-w-0');
        const h = el('div', 'flex items-center justify-between gap-2');
        const t = el('div', 'flex items-center gap-2 font-extrabold text-white');
        t.appendChild(el('i', 'fa-solid text-emerald-400 ' + WH_ZONES[z].icon));
        t.appendChild(el('span', '', WH_ZONES[z].label));
        h.appendChild(t);
        h.appendChild(el('span', 'text-xs font-black px-2.5 py-1 rounded-full bg-white/10 text-slate-200', String(items.length)));
        col.appendChild(h);
        if (items.length) items.forEach(function (it) { col.appendChild(buildWhOpsCard(it, false)); });
        else col.appendChild(el('p', 'text-xs text-slate-500 text-center py-6', "Bu zonada yuk yo'q"));
        if (data.total > data.items.length) col.appendChild(el('p', 'text-[11px] text-slate-500 text-center', "Eng so'nggi " + data.items.length + ' ta ko\'rsatildi (jami ' + data.total + ')'));
        cols.appendChild(col);
    });
    dashContent.replaceChildren(head, cols);
}

// ----- Kameralar va harorat nazorati -----
function whUnitCard(u) {
    const card = el('div', 'glass rounded-2xl border border-white/10 p-5 space-y-4');
    const top = el('div', 'flex items-start justify-between gap-3');
    const l = el('div', 'min-w-0');
    l.appendChild(el('h4', 'font-extrabold text-white truncate', u.name));
    const ty = STORAGE_TYPES[u.type];
    const sub = el('div', 'text-xs text-slate-400 font-semibold flex items-center gap-1.5');
    sub.appendChild(el('i', 'fa-solid text-emerald-400 ' + ty.icon));
    sub.appendChild(document.createTextNode(ty.label));
    l.appendChild(sub);
    top.appendChild(l);
    const cs = CLIMATE_STATUS[u.status];
    const pill = el('span', 'shrink-0 flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border border-white/10 bg-slate-950/50 ' + cs.text);
    pill.appendChild(el('span', 'w-2 h-2 rounded-full ' + cs.dot));
    pill.appendChild(document.createTextNode(cs.label));
    top.appendChild(pill);
    card.appendChild(top);

    const g = el('div', 'grid grid-cols-2 gap-4');
    g.appendChild(whGauge('Harorat', ' °C', u.target.tempMinC, u.target.tempMaxC, u.tempC, u.target.tempMinC - 8, u.target.tempMaxC + 8));
    g.appendChild(whGauge('Namlik', ' %', u.target.humidityMin, u.target.humidityMax, u.humidity, 0, 100));
    card.appendChild(g);
    if (u.readingAt) card.appendChild(el('div', 'text-[11px] text-slate-500', "Oxirgi o'lchov: " + timeAgo(u.readingAt)));

    const used = Number(u.usedKg), cap = Number(u.capacityKg), pct = Math.min(100, Math.round(used / cap * 100));
    const cb = el('div', 'space-y-1.5');
    const cr = el('div', 'flex justify-between text-[11px] font-semibold text-slate-400');
    cr.appendChild(el('span', '', "Band: " + kg(used) + ' (' + u.itemCount + ' ta yuk)'));
    cr.appendChild(el('span', '', "Sig'im: " + kg(cap)));
    cb.appendChild(cr);
    const tr = el('div', 'h-2 rounded-full bg-white/10 overflow-hidden');
    const fl = el('div', 'h-full rounded-full ' + (pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-500'));
    fl.style.width = pct + '%';
    tr.appendChild(fl); cb.appendChild(tr);
    card.appendChild(cb);

    const act = el('div', 'flex flex-wrap gap-2');
    const mk = function (icon, label, fn) {
        const b = el('button', 'flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-extrabold border border-white/15 text-slate-200 hover:bg-white/10 transition');
        b.type = 'button'; b.appendChild(el('i', 'fa-solid ' + icon)); b.appendChild(el('span', '', label));
        b.addEventListener('click', fn); act.appendChild(b);
    };
    mk('fa-temperature-half', "Ko'rsatkich kiritish", function () {
        openWhForm({
            title: "Datchik ko'rsatkichi", sub: u.name, icon: 'fa-temperature-half', submit: 'Saqlash',
            fields: [
                { name: 'tempC', label: 'Harorat (°C)', type: 'number', min: -40, max: 60, required: true, value: u.tempC !== null ? Number(u.tempC) : undefined },
                { name: 'humidity', label: 'Namlik (%)', type: 'number', min: 0, max: 100, required: true, value: u.humidity !== null ? Number(u.humidity) : undefined }
            ],
            onSubmit: function (v) { return authed('POST', '/warehouse/units/' + u.id + '/readings', { tempC: v.tempC, humidity: v.humidity }); },
            done: "Ko'rsatkich saqlandi."
        });
    });
    mk('fa-flask', 'Datchik simulyatsiyasi', async function () {
        const r = function (a, b) { return Math.round((a + Math.random() * (b - a)) * 10) / 10; };
        const t = u.target;
        const tempC = r(t.tempMinC - 0.5, t.tempMaxC + 0.5), humidity = r(Math.max(0, t.humidityMin - 2), Math.min(100, t.humidityMax + 2));
        try { await authed('POST', '/warehouse/units/' + u.id + '/readings', { tempC: tempC, humidity: humidity }); showToast("Demo ko'rsatkich yuborildi: " + tempC + ' °C, ' + humidity + ' %', 3000); whRefresh(); }
        catch (err) { if (err.status !== 401) showToast(err.messages[0], 4000); }
    });
    card.appendChild(act);
    return card;
}

async function renderWhUnits(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Kameralar yuklanmoqda...'));
    let units;
    try { units = await authed('GET', '/warehouse/units'); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderWhUnits(user); }));
    }
    if (rid !== dashRenderId) return;
    const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    head.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Kameralar va harorat nazorati'));
    const bt = el('div', 'flex gap-2 flex-wrap');
    bt.appendChild(refreshButton(function () { renderWhUnits(user); }));
    bt.appendChild(actionBtn('fa-plus', 'Yangi kamera', true, function () {
        openWhForm({
            title: 'Yangi kamera / ombor', icon: 'fa-plus', submit: 'Yaratish',
            fields: [
                { name: 'name', label: 'Nomi', required: true, maxLength: 60, placeholder: 'Masalan: Sovitkich kamera 3' },
                { name: 'type', label: 'Turi', type: 'select', options: Object.keys(STORAGE_TYPES).map(function (k) { return [k, STORAGE_TYPES[k].label]; }), value: 'COLD' },
                { name: 'capacityKg', label: "Sig'im (kg)", type: 'number', min: 1, required: true },
                { name: 'tempMinC', label: 'Min harorat (°C) — ixtiyoriy', type: 'number', min: -30, max: 40 },
                { name: 'tempMaxC', label: 'Max harorat (°C) — ixtiyoriy', type: 'number', min: -30, max: 40 },
                { name: 'humidityMin', label: 'Min namlik (%) — ixtiyoriy', type: 'number', min: 0, max: 100 },
                { name: 'humidityMax', label: 'Max namlik (%) — ixtiyoriy', type: 'number', min: 0, max: 100 }
            ],
            onSubmit: function (v) { return authed('POST', '/warehouse/units', { name: v.name, type: v.type, capacityKg: v.capacityKg, tempMinC: v.tempMinC, tempMaxC: v.tempMaxC, humidityMin: v.humidityMin, humidityMax: v.humidityMax }); },
            done: 'Kamera yaratildi.'
        });
    }));
    head.appendChild(bt);
    const nodes = [head];
    if (units.length) {
        const grid = el('div', 'fluid-cards-lg');
        units.forEach(function (u) { grid.appendChild(whUnitCard(u)); });
        nodes.push(grid);
    } else {
        nodes.push(emptyState({ art: 'warehouse', title: 'Hali kamera/ombor yaratilmagan', text: "Quruq ombor va sovutgichli kameralarni bir bosishda yarating, keyin harorat/namlikni kuzating.",
            cta: { label: 'Standart 4 ta joyni yaratish', icon: 'fa-wand-magic-sparkles', fn: async function () {
                try { await authed('POST', '/warehouse/units/defaults'); showToast('Standart kameralar yaratildi.'); renderWhUnits(user); }
                catch (err) { if (err.status !== 401) showToast(err.messages[0], 4000); }
            } } }));
    }
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Inventarizatsiya (WMS hisoboti) -----
async function renderWhInventory(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Inventarizatsiya yuklanmoqda...'));
    let inv;
    try { inv = await authed('GET', '/warehouse/inventory'); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderWhInventory(user); }));
    }
    if (rid !== dashRenderId) return;
    const nodes = [];
    const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    head.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Inventarizatsiya (real vaqt)'));
    head.appendChild(refreshButton(function () { renderWhInventory(user); }));
    nodes.push(head);

    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
    stats.appendChild(statCard('fa-weight-hanging', 'Jami qoldiq', kg(inv.totalKg), 'text-emerald-400'));
    stats.appendChild(statCard('fa-hourglass-half', 'Kutilayotgan yuklar', String((inv.awaiting.ANNOUNCED || 0) + (inv.awaiting.RECEIVED || 0)), 'text-amber-400'));
    const openN = Object.keys(inv.openOrders).reduce(function (a, k) { return a + inv.openOrders[k]; }, 0);
    stats.appendChild(statCard('fa-clipboard-list', 'Ochiq buyurtmalar', String(openN), 'text-blue-400'));
    stats.appendChild(statCard('fa-triangle-exclamation', 'Kamera ogohlantirishlari', String(inv.alarms.length), inv.alarms.length ? 'text-rose-400' : 'text-emerald-400'));
    nodes.push(stats);

    nodes.push(sectionTitle('Zonalar bo\'yicha qoldiq'));
    const maxKg = Math.max.apply(null, inv.byZone.map(function (z) { return Number(z.weightKg); }).concat([1]));
    const zb = el('div', 'glass rounded-2xl border border-white/10 p-5 space-y-4');
    inv.byZone.forEach(function (z) {
        const r = el('div', 'space-y-1.5');
        const t = el('div', 'flex justify-between text-sm font-bold');
        const n = el('span', 'flex items-center gap-2 text-slate-200');
        n.appendChild(el('i', 'fa-solid text-emerald-400 w-4 text-center ' + WH_ZONES[z.zone].icon));
        n.appendChild(document.createTextNode(WH_ZONES[z.zone].label + ' (' + z.itemCount + ' ta)'));
        t.appendChild(n);
        t.appendChild(el('span', 'text-white', kg(z.weightKg) + (Number(z.reservedKg) > 0 ? ' · zaxira ' + kg(z.reservedKg) : '')));
        r.appendChild(t);
        const tr = el('div', 'h-2 rounded-full bg-white/10 overflow-hidden');
        const f = el('div', 'h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300');
        f.style.width = Math.round(Number(z.weightKg) / maxKg * 100) + '%';
        tr.appendChild(f); r.appendChild(tr);
        zb.appendChild(r);
    });
    nodes.push(zb);

    const two = el('div', 'grid grid-cols-1 lg:grid-cols-2 gap-4');
    const catBox = el('div', 'glass rounded-2xl border border-white/10 p-5 space-y-3');
    catBox.appendChild(el('h3', 'font-extrabold text-white', "Toifalar bo'yicha"));
    if (inv.byCategory.length) inv.byCategory.forEach(function (c) {
        const r = el('div', 'flex justify-between text-sm');
        r.appendChild(el('span', 'text-slate-300 flex items-center gap-2', c.category + ' (' + c.itemCount + ')'));
        r.appendChild(el('span', 'font-bold text-white', kg(c.weightKg)));
        catBox.appendChild(r);
    }); else catBox.appendChild(el('p', 'text-sm text-slate-500', "Hozircha omborda mahsulot yo'q."));
    two.appendChild(catBox);
    const stBox = el('div', 'glass rounded-2xl border border-white/10 p-5 space-y-3');
    stBox.appendChild(el('h3', 'font-extrabold text-white', "Saqlash turlari bo'yicha"));
    if (inv.byStorageType.length) inv.byStorageType.forEach(function (c) {
        const r = el('div', 'flex justify-between text-sm');
        const n = el('span', 'text-slate-300 flex items-center gap-2');
        n.appendChild(el('i', 'fa-solid text-emerald-400 w-4 text-center ' + STORAGE_TYPES[c.storageType].icon));
        n.appendChild(document.createTextNode(STORAGE_TYPES[c.storageType].label + ' (' + c.itemCount + ')'));
        r.appendChild(n);
        r.appendChild(el('span', 'font-bold text-white', kg(c.weightKg)));
        stBox.appendChild(r);
    }); else stBox.appendChild(el('p', 'text-sm text-slate-500', "Ma'lumot yo'q."));
    two.appendChild(stBox);
    nodes.push(two);

    nodes.push(sectionTitle('Kamera ogohlantirishlari'));
    if (inv.alarms.length) {
        const box = el('div', 'space-y-2');
        inv.alarms.forEach(function (a) {
            const cs = CLIMATE_STATUS[a.status];
            const r = el('div', 'flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ' + (a.status === 'ALARM' ? 'border-rose-500/40 bg-rose-500/10' : 'border-amber-500/30 bg-amber-500/10'));
            r.appendChild(el('span', 'font-bold text-white', a.name));
            r.appendChild(el('span', 'text-sm font-bold ' + cs.text, cs.label + (a.tempC !== null ? ' · ' + a.tempC + ' °C, ' + a.humidity + ' %' : '')));
            box.appendChild(r);
        });
        nodes.push(box);
    } else nodes.push(dashMessage('fa-circle-check text-emerald-400', "Barcha kameralar me'yorda."));

    nodes.push(sectionTitle("Muddati yaqinlashayotgan yuklar", "3 kun ichida yoki o'tib ketgan"));
    if (inv.expiringSoon.length) {
        const box = el('div', 'glass rounded-2xl border border-white/10 divide-y divide-white/5');
        inv.expiringSoon.forEach(function (x) {
            const d = Math.ceil((new Date(x.expiresAt).getTime() - Date.now()) / 86400000);
            const r = el('div', 'flex items-center justify-between gap-3 px-4 py-3');
            const l = el('div', 'min-w-0');
            l.appendChild(el('div', 'font-bold text-white truncate', x.name));
            l.appendChild(el('div', 'text-xs text-slate-500', (x.code || '') + ' · ' + WH_ZONES[x.zone].short + ' · ' + kg(x.weightKg)));
            r.appendChild(l);
            r.appendChild(el('span', 'shrink-0 text-sm font-extrabold ' + (d <= 0 ? 'text-rose-400' : 'text-amber-300'), d <= 0 ? 'Muddati tugagan' : d + ' kun qoldi'));
            box.appendChild(r);
        });
        nodes.push(box);
    } else nodes.push(dashMessage('fa-calendar-check', "Muddati yaqin yuklar yo'q."));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Kirish nuqtalari -----
function openWarehouse() {
    const user = currentUser();
    if (sidebar.classList.contains('open')) toggleSidebar();
    if (!user) {
        afterLoginAction = openWarehouse;
        openAuthModal('login');
        showAuthAlert("Omborxonadan foydalanish uchun tizimga kiring yoki ro'yxatdan o'ting.", 'info');
        return;
    }
    openDashboard(user.role === 'ADMIN' ? adminHomeTab(user) : isStaffRole(user) ? 'whboard' : user.role === 'DRIVER' ? 'loads' : 'warehouse');
}
function openStaffHub() {
    if (sidebar.classList.contains('open')) toggleSidebar();
    const user = currentUser();
    if (isStaffRole(user)) return openDashboard(user.role === 'ADMIN' ? adminHomeTab(user) : 'whboard');
    if (user) return showToast("Dispetcher kabineti faqat ombor xodimlari uchun. Akkauntlar administrator tomonidan yaratiladi.", 5000);
    afterLoginAction = function () { const u = currentUser(); if (isStaffRole(u)) openDashboard('whboard'); };
    openAuthModal('login');
    showAuthAlert("Dispetcher akkauntlari administrator tomonidan yaratiladi. Telefon va parolingiz bilan kiring.", 'info');
}
