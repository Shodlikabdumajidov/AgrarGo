/* ===== GPS kuzatuv, haydovchi tracker, ELD =====
 * js/app.js'dan ajratilgan (2-bosqich). app.js'dan keyin yuklanadi; global nomlar o'zgarmagan. */
// ===== GPS KUZATUV: xarita (Leaflet), haydovchi tracker'i va ELD jurnali =====
const TRACK_POLL_MS = 10000;   // fermer/market xaritasi yangilanishi
const TRACK_SEND_MS = 12000;   // haydovchi koordinata yuborish davri
const TRACK_STALE_MS = 90000;  // shundan uzoq signal kelmasa "aloqa yo'q"
const SIM_SPEED_KMH = 120;
const LEAFLET_JS = { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', sri: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=' };
const LEAFLET_CSS = { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', sri: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=' };
const TRUCK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2h2.6a2 2 0 0 1 1.6.8l2.1 2.8c.4.5.7 1.2.7 1.8V16a2 2 0 0 1-2 2h-.3a3 3 0 0 1-5.4 0H10.7a3 3 0 0 1-5.4 0H5a2 2 0 0 1-2-2V6zm12 4v3h4.9l-1.5-2a.5.5 0 0 0-.4-.2L15 10zM8 17.2a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm10.7 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z"/></svg>';

// Xarita plitkalari: standart OpenStreetMap (API kalit talab qilmaydi; O'zbekiston bo'yicha tuman va qishloqlargacha to'liq)
const MAP_TILES = {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
        subdomains: 'abc', maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
    }
};
let leafletPromise = null;
// Xarita kutubxonasi faqat kerak bo'lganda (SRI bilan) yuklanadi
function loadLeaflet() {
    if (window.L && window.L.map) return Promise.resolve(window.L);
    if (leafletPromise) return leafletPromise;
    leafletPromise = new Promise(function (resolve, reject) {
        const css = document.createElement('link');
        css.rel = 'stylesheet'; css.href = LEAFLET_CSS.src; css.integrity = LEAFLET_CSS.sri; css.crossOrigin = '';
        document.head.appendChild(css);
        const js = document.createElement('script');
        js.src = LEAFLET_JS.src; js.integrity = LEAFLET_JS.sri; js.crossOrigin = '';
        js.onload = function () { window.L && window.L.map ? resolve(window.L) : reject(new Error('Leaflet')); };
        js.onerror = function () { reject(new Error('Leaflet')); };
        document.head.appendChild(js);
    }).catch(function (e) { leafletPromise = null; throw e; });
    return leafletPromise;
}

function distanceKm(a, b) {
    const R = 6371.0088, rad = function (d) { return d * Math.PI / 180; };
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function ageText(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 5) return 'hozirgina';
    if (s < 60) return s + ' soniya oldin';
    if (s < 3600) return Math.floor(s / 60) + ' daqiqa oldin';
    return Math.floor(s / 3600) + ' soat oldin';
}

function fmtMin(m) {
    const h = Math.floor(m / 60), r = m % 60;
    return h ? h + ' soat ' + r + ' daq' : r + ' daq';
}

function fmtClock(iso) {
    return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' });
}

function osmLink(lat, lng) {
    return 'https://www.openstreetmap.org/?mlat=' + encodeURIComponent(lat) + '&mlon=' + encodeURIComponent(lng) + '#map=14/' + encodeURIComponent(lat) + '/' + encodeURIComponent(lng);
}

// ----- Jonli xarita (LiveTrackingMap): Telegram Mini App bilan bir xil komponent; SSE + animatsiyali yuk mashinasi, tezlik, qolgan km va ETA -----
function buildLiveTrackPanel(s, opts) {
    const box = el('div', 'ltm-host');
    const map = new window.LiveTrackingMap(box, {
        shipmentId: s.id, apiBase: API_URL, getToken: function () { return storageGet(TOKEN_KEY); }, t: T, originKind: opts.originKind,
        onData: function (d) {
            if (opts.onData) opts.onData(d);
            if (d.tracking === false) setTimeout(function () { if (dashboardView.classList.contains('open') && ['overview', 'shipments', 'myloads'].indexOf(dashTab) !== -1) selectDashTab(dashTab); }, 1200);
        }
    });
    map.start();
    box._stop = function () { map.destroy(); };
    box._refresh = function () { map.refresh(); };
    return box;
}

// ----- Xarita paneli (fermer, market va haydovchi uchun) -----
// opts.onData(data) — har bir muvaffaqiyatli yangilanishda chaqiriladi
function buildTrackPanel(s, opts) {
    opts = opts || {};
    if (window.LiveTrackingMap) return buildLiveTrackPanel(s, opts);
    const box = el('div', 'rounded-2xl border border-white/10 bg-slate-950/40 overflow-hidden');
    const head = el('div', 'flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3');
    const title = el('div', 'flex items-center gap-2 text-sm font-extrabold text-white');
    title.appendChild(el('span', 'trk-live-dot'));
    title.appendChild(el('span', '', 'Jonli kuzatuv'));
    const demo = el('span', 'hidden text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40', 'Demo (simulyatsiya)');
    title.appendChild(demo);
    head.appendChild(title);
    const meta = el('div', 'text-xs text-slate-400 font-semibold', 'Joylashuv yuklanmoqda...');
    head.appendChild(meta);
    box.appendChild(head);

    const banner = el('div', 'hidden mx-4 mb-3 rounded-xl border px-3 py-2 text-xs font-semibold');
    banner.setAttribute('role', 'status');
    box.appendChild(banner);

    const mapBox = el('div', 'trk-map h-64 sm:h-80 w-full bg-slate-900');
    box.appendChild(mapBox);
    const foot = el('div', 'px-4 py-2.5 text-[11px] text-slate-500 leading-relaxed');
    box.appendChild(foot);

    let L = null, map = null, truck = null, trail = null, line = null, fitted = false;
    let data = null, fetchedAt = 0, timer = null, ticker = null, stopped = false, mapFailed = false, inflight = false;

    const alive = function () { return !stopped && box.isConnected; };
    const showBanner = function (text, tone) {
        if (!text) { banner.className = 'hidden'; return; }
        banner.className = 'mx-4 mb-3 rounded-xl border px-3 py-2 text-xs font-semibold ' + (tone === 'warn'
            ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
            : tone === 'err' ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            : 'border-blue-500/30 bg-blue-500/10 text-blue-300');
        banner.textContent = text;
    };
    const stop = function () {
        stopped = true;
        clearTimeout(timer);
        clearInterval(ticker);
        if (map) { try { map.remove(); } catch (e) {} map = null; }
    };
    const age = function () {
        if (!data || !data.location) return null;
        return new Date(data.serverTime) - new Date(data.location.recordedAt) + (Date.now() - fetchedAt);
    };

    const paintMeta = function () {
        if (!alive()) return stop();
        const loc = data && data.location;
        if (!loc) { meta.textContent = data ? "Haydovchi joylashuvi hali kelmadi" : 'Joylashuv yuklanmoqda...'; return; }
        const a = age();
        const parts = ['Oxirgi signal: ' + ageText(a)];
        if (loc.speedKmh !== null && loc.speedKmh !== undefined) parts.push(Math.round(loc.speedKmh) + ' km/soat');
        const dest = data.route.destination.center;
        if (dest) parts.push("Manzilgacha ≈ " + formatNumber(Math.round(distanceKm(loc, dest))) + ' km');
        meta.textContent = parts.join(' · ');
        demo.classList.toggle('hidden', loc.source !== 'SIMULATED');
        if (a > TRACK_STALE_MS) {
            showBanner("Haydovchidan " + ageText(a) + " signal kelmadi: aloqa uzilgan yoki telefon o'chiq bo'lishi mumkin.", 'warn');
            banner.dataset.kind = 'stale';
        } else if (banner.dataset.kind === 'stale') {
            showBanner('');
            banner.dataset.kind = '';
        }
    };

    const paintMap = function () {
        if (!data) return;
        const loc = data.location;
        const o = data.route.origin.center, d = data.route.destination.center;
        if (mapFailed || !map) {
            if (mapFailed) {
                mapBox.className = 'px-4 py-6 text-sm text-slate-300 space-y-2';
                mapBox.replaceChildren();
                mapBox.appendChild(el('p', '', "Xaritani yuklab bo'lmadi (internetni tekshiring)."));
                if (loc) {
                    const a = el('a', 'text-emerald-400 font-bold underline break-all', loc.lat.toFixed(5) + ', ' + loc.lng.toFixed(5) + " — xaritada ochish");
                    a.href = osmLink(loc.lat, loc.lng); a.target = '_blank'; a.rel = 'noopener noreferrer';
                    mapBox.appendChild(a);
                }
            }
            return;
        }
        const pts = [];
        if (o) pts.push([o.lat, o.lng]);
        if (d) pts.push([d.lat, d.lng]);
        const path = data.trail.map(function (p) { return [p.lat, p.lng]; });
        if (trail) trail.setLatLngs(path);
        if (line && o && d) line.setLatLngs([[o.lat, o.lng], [d.lat, d.lng]]);
        if (loc) {
            const ll = [loc.lat, loc.lng];
            if (!truck) truck = L.marker(ll, { icon: markerIcon(L, 'truck'), zIndexOffset: 1000, keyboard: false }).addTo(map);
            else truck.setLatLng(ll);
            pts.push(ll);
        }
        if (!fitted && pts.length) { map.fitBounds(pts, { padding: [36, 36], maxZoom: 12 }); fitted = true; }
        else if (loc && !map.getBounds().pad(-0.1).contains([loc.lat, loc.lng])) map.panTo([loc.lat, loc.lng]);
    };

    const initMap = function () {
        loadLeaflet().then(function (lib) {
            if (!alive()) return;
            L = lib;
            map = L.map(mapBox, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
            L.tileLayer(MAP_TILES.url, MAP_TILES.options).addTo(map);
            map.setView([41.3, 64.6], 5);
            const o = data && data.route.origin.center, d = data && data.route.destination.center;
            line = L.polyline([], { color: '#94a3b8', weight: 3, opacity: 0.8, dashArray: '8 8' }).addTo(map);
            trail = L.polyline([], { color: '#10b981', weight: 5, opacity: 0.95 }).addTo(map);
            const tip = function (m, t) { m.bindTooltip(t, { direction: 'top', offset: [0, -12] }); };
            if (o) tip(L.marker([o.lat, o.lng], { icon: markerIcon(L, opts.originKind || 'farm'), keyboard: false }).addTo(map), "Yuk olingan joy: " + data.route.origin.region);
            if (d) tip(L.marker([d.lat, d.lng], { icon: markerIcon(L, 'store'), keyboard: false }).addTo(map), 'Yetkaziladi: ' + data.route.destination.region);
            setTimeout(function () { if (map) { map.invalidateSize(); paintMap(); } }, 80);
        }).catch(function () { mapFailed = true; paintMap(); });
    };

    const schedule = function () { if (!stopped) timer = setTimeout(refresh, TRACK_POLL_MS); };
    async function refresh() {
        if (!alive()) return stop();
        if (document.hidden) return schedule();
        if (inflight) return;
        inflight = true;
        let res;
        try {
            res = await authed('GET', '/shipments/' + s.id + '/location');
        } catch (err) {
            inflight = false;
            if (err.status === 401) return stop();
            showBanner(err.raw || err.messages[0] || "Joylashuvni olib bo'lmadi.", 'err');
            return schedule();
        }
        inflight = false;
        if (!alive()) return stop();
        const first = !data;
        data = res; fetchedAt = Date.now();
        if (first && !stopped) initMap();
        if (opts.onData) opts.onData(data);
        if (!data.tracking) {
            stop();
            showBanner("Yuk endi yo'lda emas (" + (SHIPMENT_STATUS[data.status] || {}).label + "). Ro'yxat yangilanmoqda...", 'info');
            setTimeout(function () { if (dashboardView.classList.contains('open') && ['overview', 'shipments', 'myloads'].indexOf(dashTab) !== -1) selectDashTab(dashTab); }, 1200);
            return;
        }
        if (!data.location) showBanner("Haydovchi hali joylashuv yubormadi. Birinchi nuqta kelishi bilan xaritada ko'rinadi.", 'info');
        else if (banner.dataset.kind !== 'stale') showBanner('');
        foot.textContent = data.route.approximate
            ? "Marshrut viloyat markazlari orasida taxminiy chizilgan. Yashil chiziq — haydovchining haqiqiy yo'li."
            : '';
        paintMeta();
        paintMap();
        schedule();
    }
    ticker = setInterval(paintMeta, 1000);
    timer = setTimeout(refresh, 0);
    box._stop = stop;
    box._refresh = function () { if (alive() && !inflight) { clearTimeout(timer); refresh(); } };
    return box;
}

// ----- Haydovchi: koordinata yuborish (brauzer GPS yoki demo simulyatsiya) -----
const tracker = {
    shipmentId: null, mode: null, state: 'idle', message: '', lastSentAt: 0, lastFix: null, lastSentFixTs: 0,
    watchId: null, timer: null, busy: false, backoffUntil: 0, sim: null, wake: null, listeners: new Set()
};
function trackerEmit() { tracker.listeners.forEach(function (fn) { try { fn(); } catch (e) {} }); }

async function acquireWake() {
    try { if (navigator.wakeLock && !tracker.wake && !document.hidden) tracker.wake = await navigator.wakeLock.request('screen'); } catch (e) {}
    if (tracker.wake) tracker.wake.addEventListener('release', function () { tracker.wake = null; });
}
document.addEventListener('visibilitychange', function () { if (!document.hidden && tracker.state !== 'idle') acquireWake(); });

function stopTracker(message) {
    if (tracker.watchId !== null && navigator.geolocation) navigator.geolocation.clearWatch(tracker.watchId);
    clearInterval(tracker.timer);
    if (tracker.wake) { try { tracker.wake.release(); } catch (e) {} }
    Object.assign(tracker, { shipmentId: null, mode: null, state: 'idle', message: message || '', watchId: null, timer: null, lastFix: null, sim: null, wake: null, busy: false, lastSentAt: 0, lastSentFixTs: 0 });
    trackerEmit();
}

async function startTracker(shipmentId, mode) {
    stopTracker('');
    Object.assign(tracker, { shipmentId: shipmentId, mode: mode, state: 'searching', message: '' });
    if (mode === 'gps') {
        if (!navigator.geolocation || !window.isSecureContext) {
            return stopTracker("Bu brauzerda GPS mavjud emas yoki sahifa xavfsiz (HTTPS) emas. Demo rejimidan foydalaning.");
        }
        tracker.watchId = navigator.geolocation.watchPosition(function (pos) {
            const first = !tracker.lastFix;
            tracker.lastFix = pos;
            if (first) trackerTick();
        }, function (err) {
            if (err.code === 1) return stopTracker("Geolokatsiya ruxsati rad etildi. Brauzer sozlamalarida ruxsat bering.");
            tracker.state = 'searching';
            tracker.message = 'GPS signali topilmadi. Ochiq joyga chiqing.';
            trackerEmit();
        }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
    } else {
        try {
            const info = await authed('GET', '/shipments/' + shipmentId + '/location');
            if (tracker.shipmentId !== shipmentId) return;
            const o = info.route.origin.center, d = info.route.destination.center;
            if (!d || !(info.location || o)) return stopTracker("Demo uchun marshrut koordinatalari topilmadi.");
            const from = info.location || o;
            tracker.sim = { lat: from.lat, lng: from.lng, dest: d, lastAt: Date.now() };
        } catch (err) {
            if (err.status !== 401) stopTracker(err.raw || err.messages[0]);
            return;
        }
        trackerTick();
    }
    tracker.timer = setInterval(trackerTick, TRACK_SEND_MS);
    acquireWake();
    trackerEmit();
}

async function trackerTick() {
    if (tracker.busy || tracker.state === 'idle' || Date.now() < tracker.backoffUntil) return;
    const id = tracker.shipmentId;
    let payload;
    if (tracker.mode === 'gps') {
        const fix = tracker.lastFix;
        if (!fix) { tracker.state = 'searching'; trackerEmit(); return; }
        const c = fix.coords;
        if (c.accuracy > 500) { tracker.state = 'searching'; tracker.message = "GPS aniqligi past (" + Math.round(c.accuracy) + " m). Ochiq joyga chiqing."; trackerEmit(); return; }
        let ts = fix.timestamp;
        if (ts <= tracker.lastSentFixTs) {
            if (Date.now() - ts > 40000) { tracker.state = 'searching'; tracker.message = 'Yangi GPS signali kutilmoqda...'; trackerEmit(); return; }
            ts = Date.now(); // joyida turibdi: qurilma yangi nuqta bermadi, lekin oxirgi nuqta hali yangi
        } else tracker.lastSentFixTs = ts;
        payload = { lat: c.latitude, lng: c.longitude, timestamp: new Date(Math.min(ts, Date.now())).toISOString(), accuracyM: Math.round(c.accuracy), source: 'GPS' };
        if (typeof c.speed === 'number' && c.speed >= 0 && isFinite(c.speed)) payload.speedKmh = Math.min(300, Math.round(c.speed * 3.6));
    } else {
        const sim = tracker.sim;
        // Haqiqiy o'tgan vaqtga mos qadam: server "sakrash" deb rad etmasligi uchun
        const nowMs = Date.now();
        const stepKm = SIM_SPEED_KMH * Math.min(nowMs - sim.lastAt, 30000) / 3600000;
        sim.lastAt = nowMs;
        const left = distanceKm(sim, sim.dest);
        const moving = left > stepKm;
        if (moving) {
            const f = stepKm / left;
            sim.lat += (sim.dest.lat - sim.lat) * f;
            sim.lng += (sim.dest.lng - sim.lng) * f;
        }
        payload = { lat: sim.lat, lng: sim.lng, timestamp: new Date().toISOString(), speedKmh: moving ? SIM_SPEED_KMH : 0, accuracyM: 5, source: 'SIMULATED' };
    }
    tracker.busy = true;
    try {
        await authed('POST', '/shipments/' + id + '/location', payload);
        if (tracker.shipmentId !== id) return;
        tracker.lastSentAt = Date.now();
        tracker.state = 'active';
        tracker.message = '';
    } catch (err) {
        if (tracker.shipmentId !== id) return;
        if (err.status === 401) return stopTracker('');
        if (err.status === 409 || err.status === 404) return stopTracker("Yuk endi yo'lda emas: joylashuv yuborish to'xtatildi.");
        if (err.status === 403) return stopTracker(err.raw || "Demo rejimi bu serverda o'chirilgan.");
        if (err.status === 429) { tracker.backoffUntil = Date.now() + 30000; tracker.message = "Juda tez yuborildi, biroz kutilmoqda."; }
        else if (err.status === 422) tracker.message = "GPS signali noaniq: oxirgi nuqta o'tkazib yuborildi.";
        else if (err.status === 0) tracker.message = "Aloqa yo'q. Internet qaytgach avtomatik davom etadi.";
        else tracker.message = err.raw || err.messages[0];
    } finally {
        tracker.busy = false;
        trackerEmit();
    }
}

// Haydovchi kartasi: boshqaruv + xarita
function buildDriverTracking(s) {
    const wrap = el('div', 'space-y-3');
    const ctl = el('div', 'rounded-2xl border px-4 py-3 space-y-3');
    const line = el('div', 'flex items-start gap-3');
    const dot = el('span', 'mt-1.5 w-2.5 h-2.5 rounded-full shrink-0');
    const text = el('div', 'text-sm font-semibold min-w-0');
    line.append(dot, text);
    const btns = el('div', 'flex flex-wrap gap-2');
    ctl.append(line, btns);
    let simAllowed = false, seen = false, lastSent = 0, panel = null;

    const mkBtn = function (icon, label, primary, fn) {
        const b = el('button', 'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold border transition ' + (primary
            ? 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400' : 'border-white/15 text-slate-200 hover:bg-white/10'));
        b.type = 'button';
        b.appendChild(el('i', 'fa-solid ' + icon));
        b.appendChild(el('span', '', label));
        b.addEventListener('click', fn);
        return b;
    };
    const paint = function () {
        // Yangi nuqta yuborilgani zahoti xarita ham yangilanadi
        if (tracker.shipmentId === s.id && tracker.lastSentAt !== lastSent) { lastSent = tracker.lastSentAt; if (panel && panel._refresh) panel._refresh(); }
        if (ctl.isConnected) seen = true;
        else if (seen) { tracker.listeners.delete(paint); clearInterval(iv); return; }
        const mine = tracker.shipmentId === s.id && tracker.state !== 'idle';
        let tone, msg;
        if (mine && tracker.state === 'active') {
            tone = 'ok';
            msg = (tracker.mode === 'sim' ? 'Demo rejim: simulyatsiya qilingan harakat yuborilmoqda' : 'Joylashuv yuborilmoqda') + ' · oxirgi: ' + ageText(Date.now() - tracker.lastSentAt);
        } else if (mine) {
            tone = 'warn';
            msg = tracker.message || (tracker.mode === 'sim' ? 'Demo boshlanmoqda...' : 'GPS signali qidirilmoqda...');
        } else {
            tone = 'off';
            msg = tracker.message || "Joylashuv yuborilmayapti. Fermer va xaridor sizni xaritada ko'rishi uchun yoqing.";
        }
        if (mine && tracker.state === 'active' && tracker.message) msg += ' — ' + tracker.message;
        ctl.className = 'rounded-2xl border px-4 py-3 space-y-3 ' + (tone === 'ok' ? 'border-emerald-500/30 bg-emerald-500/10' : tone === 'warn' ? 'border-amber-500/30 bg-amber-500/10' : 'border-rose-500/30 bg-rose-500/10');
        dot.className = 'mt-1.5 w-2.5 h-2.5 rounded-full shrink-0 ' + (tone === 'ok' ? 'bg-emerald-400 animate-pulse' : tone === 'warn' ? 'bg-amber-400 animate-pulse' : 'bg-rose-400');
        text.className = 'text-sm font-semibold min-w-0 ' + (tone === 'ok' ? 'text-emerald-300' : tone === 'warn' ? 'text-amber-300' : 'text-rose-300');
        text.textContent = msg;
        const nodes = [];
        if (mine) nodes.push(mkBtn('fa-stop', "Yuborishni to'xtatish", false, function () { stopTracker("Joylashuv yuborish to'xtatildi."); }));
        else {
            nodes.push(mkBtn('fa-location-crosshairs', 'GPS orqali yuborish', true, function () { startTracker(s.id, 'gps'); }));
            if (simAllowed) nodes.push(mkBtn('fa-flask', 'Demo (simulyatsiya)', false, function () { startTracker(s.id, 'sim'); }));
        }
        btns.replaceChildren.apply(btns, nodes);
    };
    const iv = setInterval(paint, 1000);
    tracker.listeners.add(paint);
    paint();

    wrap.appendChild(ctl);
    wrap.appendChild(el('p', 'text-[11px] text-slate-500', "Yo'lda ekranni yoqilgan va sahifani ochiq qoldiring: brauzer orqa fonda GPS'ni cheklashi mumkin."));
    panel = buildTrackPanel(s, { originKind: s.source === 'WAREHOUSE' ? 'warehouse' : 'farm', onData: function (d) { if (d.simulationAllowed !== simAllowed) { simAllowed = !!d.simulationAllowed; paint(); } } });
    wrap.appendChild(panel);
    return wrap;
}

// ----- ELD jurnali (haydovchi) -----
function fmtDay(key) { const p = key.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }

function buildEldSummary(eld, compact) {
    const todayKey = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
    const today = eld.days.find(function (d) { return d.date === todayKey; }) || { drivingMin: 0, stoppedMin: 0, distanceKm: 0, maxSpeedKmh: 0, stops: [], firstPingAt: null, lastPingAt: null, overLimit: false };
    const limit = eld.dailyDrivingLimitMinutes;
    const wrap = el('div', 'space-y-4');
    const card = el('div', 'glass rounded-3xl border border-white/10 p-5 space-y-4');
    const top = el('div', 'flex flex-wrap items-center justify-between gap-2');
    top.appendChild(el('h3', 'text-lg font-extrabold text-white', "Bugungi harakat jurnali (ELD)"));
    const cur = eld.current;
    const live = cur && cur.lastLocationAt && (Date.now() - new Date(cur.lastLocationAt)) < TRACK_STALE_MS;
    top.appendChild(el('span', 'text-xs font-bold px-3 py-1 rounded-full border ' + (live
        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' : cur
        ? 'bg-amber-500/15 text-amber-400 border-amber-500/30' : 'bg-slate-500/20 text-slate-300 border-slate-500/30'),
        live ? "Yo'lda · signal bor" : cur ? "Yo'lda · signal yo'q" : "Faol yuk yo'q"));
    card.appendChild(top);

    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-3');
    stats.appendChild(statCard('fa-gauge-high', 'Haydash vaqti', fmtMin(today.drivingMin), 'text-emerald-400'));
    stats.appendChild(statCard('fa-pause', "To'xtash vaqti", fmtMin(today.stoppedMin), 'text-amber-400'));
    stats.appendChild(statCard('fa-road', 'Masofa', formatNumber(today.distanceKm) + ' km', 'text-blue-400'));
    stats.appendChild(statCard('fa-bolt', 'Maks. tezlik', today.maxSpeedKmh + ' km/soat', 'text-rose-400'));
    card.appendChild(stats);

    const pct = Math.min(100, Math.round(today.drivingMin / limit * 100));
    const bar = el('div', 'space-y-1.5');
    const barRow = el('div', 'flex justify-between text-xs font-bold text-slate-400');
    barRow.appendChild(el('span', '', 'Kunlik haydash chegarasi (' + fmtMin(limit) + ')'));
    barRow.appendChild(el('span', today.overLimit ? 'text-rose-400' : '', pct + '%'));
    bar.appendChild(barRow);
    const track = el('div', 'h-2.5 rounded-full bg-white/10 overflow-hidden');
    const fill = el('div', 'h-full rounded-full transition-all ' + (today.overLimit ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-400' : 'bg-emerald-500'));
    fill.style.width = pct + '%';
    track.appendChild(fill);
    bar.appendChild(track);
    if (today.overLimit) bar.appendChild(el('p', 'text-xs font-semibold text-rose-300', "Kunlik haydash chegarasidan oshdingiz. Dam oling: charchoq xavfli."));
    else if (pct >= 80) bar.appendChild(el('p', 'text-xs font-semibold text-amber-300', "Chegaraga yaqinlashyapsiz. Qisqa dam olishni rejalashtiring."));
    card.appendChild(bar);
    if (today.firstPingAt) card.appendChild(el('p', 'text-xs text-slate-500', 'Bugungi birinchi signal: ' + fmtClock(today.firstPingAt) + ' · oxirgisi: ' + fmtClock(today.lastPingAt) + ' (Toshkent vaqti)'));
    wrap.appendChild(card);
    if (compact) return wrap;

    wrap.appendChild(sectionTitle("So'nggi to'xtashlar", "Kamida 3 daqiqa joyida turgan holatlar"));
    if (eld.recentStops.length) {
        const list = el('div', 'glass rounded-2xl border border-white/10 divide-y divide-white/5');
        eld.recentStops.forEach(function (st) {
            const row = el('div', 'flex items-center justify-between gap-3 px-4 py-3');
            const left = el('div', 'min-w-0');
            left.appendChild(el('div', 'text-sm font-bold text-white', fmtDay(new Date(new Date(st.startedAt).getTime() + 5 * 3600000).toISOString().slice(0, 10)) + ' · ' + fmtClock(st.startedAt) + '–' + fmtClock(st.endedAt)));
            left.appendChild(el('div', 'text-xs text-slate-400', fmtMin(st.durationMin)));
            row.appendChild(left);
            const a = el('a', 'shrink-0 text-xs font-bold text-emerald-400 hover:underline', 'Xaritada');
            a.href = osmLink(st.lat, st.lng); a.target = '_blank'; a.rel = 'noopener noreferrer';
            row.appendChild(a);
            list.appendChild(row);
        });
        wrap.appendChild(list);
    } else wrap.appendChild(dashMessage('fa-pause', "So'nggi kunlarda to'xtashlar qayd etilmagan."));

    wrap.appendChild(sectionTitle("Kunlar bo'yicha", "Toshkent vaqti (UTC+5), so'nggi 7 kun"));
    if (eld.days.length) {
        const tbl = el('div', 'glass rounded-2xl border border-white/10 overflow-x-auto');
        const t = el('table', 'w-full text-sm text-left min-w-[30rem]');
        const hr = el('tr', 'text-xs uppercase tracking-wider text-slate-400');
        ['Sana', 'Haydash', "To'xtash", 'Masofa', "To'xtashlar"].forEach(function (h) { hr.appendChild(el('th', 'px-4 py-3 font-bold', h)); });
        const thead = el('thead'); thead.appendChild(hr); t.appendChild(thead);
        const tb = el('tbody', 'divide-y divide-white/5');
        eld.days.forEach(function (d) {
            const r = el('tr', 'text-slate-200');
            r.appendChild(el('td', 'px-4 py-3 font-bold text-white', fmtDay(d.date)));
            r.appendChild(el('td', 'px-4 py-3 ' + (d.overLimit ? 'text-rose-400 font-bold' : ''), fmtMin(d.drivingMin) + (d.overLimit ? ' ⚠' : '')));
            r.appendChild(el('td', 'px-4 py-3', fmtMin(d.stoppedMin)));
            r.appendChild(el('td', 'px-4 py-3', formatNumber(d.distanceKm) + ' km'));
            r.appendChild(el('td', 'px-4 py-3', String(d.stops.length)));
            tb.appendChild(r);
        });
        t.appendChild(tb); tbl.appendChild(t); wrap.appendChild(tbl);
    } else wrap.appendChild(emptyState({ art: 'shipments', compact: true, title: "Hali harakat jurnali yo'q", text: "Yukni yo'lga olib chiqqaningizda joylashuv avtomatik yozib boriladi." }));
    if (eld.truncated) wrap.appendChild(el('p', 'text-xs text-amber-300', "Jurnal juda katta: eng so'nggi yozuvlar ko'rsatildi."));
    return wrap;
}

async function renderDashEld(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Jurnal yuklanmoqda...'));
    let eld;
    try {
        eld = await authed('GET', '/shipments/eld?days=7');
    } catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashEld(user); }));
    }
    if (rid !== dashRenderId) return;
    const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    head.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Harakat jurnali (ELD)'));
    head.appendChild(refreshButton(function () { renderDashEld(user); }));
    dashContent.replaceChildren(head, buildEldSummary(eld, false));
}

// ----- Yuk tashish (Shipments) -----
const SHIPMENT_STEPS = [
    { key: 'OPEN',       label: 'Haydovchi kutilmoqda', icon: 'fa-hourglass-half' },
    { key: 'LOADING',    label: 'Yuklanmoqda',          icon: 'fa-boxes-packing' },
    { key: 'IN_TRANSIT', label: "Yo'lda",               icon: 'fa-truck-fast' },
    { key: 'DELIVERED',  label: 'Yetkazib berildi',     icon: 'fa-circle-check' }
];
const SHIPMENT_STATUS = {
    OPEN:       { label: 'Haydovchi kutilmoqda', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
    LOADING:    { label: 'Yuklanmoqda',          cls: 'bg-blue-500/15 text-blue-400 border-blue-500/30' },
    IN_TRANSIT: { label: "Yo'lda",               cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
    DELIVERED:  { label: 'Yetkazib berildi',     cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
    PARTIALLY_COMPLETED: { label: 'Qisman qabul qilindi', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    CANCELLED:  { label: 'Bekor qilingan',       cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
};
// Yuk belgisi marshrut chizig'ida shu foizda turadi
const SHIPMENT_PROGRESS = { OPEN: 0, LOADING: 12, IN_TRANSIT: 58, DELIVERED: 100, PARTIALLY_COMPLETED: 100, CANCELLED: 0 };
let dashShipFilter = 'ALL';

function routeEnd(icon, title, place, align) {
    const box = el('div', 'min-w-0 flex-1 ' + align);
    const head = el('div', 'text-[10px] uppercase tracking-wider text-slate-500 font-bold flex items-center gap-1.5 ' + (align === 'text-right' ? 'justify-end' : ''));
    head.appendChild(el('i', 'fa-solid text-emerald-400 ' + icon));
    head.appendChild(el('span', '', title));
    box.appendChild(head);
    box.appendChild(el('div', 'font-extrabold text-white text-sm sm:text-base break-words', place.region));
    box.appendChild(el('div', 'text-xs text-slate-400 break-words', place.district + (place.address ? ' · ' + place.address : '')));
    return box;
}

function shipmentRoute(s) {
    const pct = SHIPMENT_PROGRESS[s.status] / 100;
    const box = el('div', 'space-y-2');
    const ends = el('div', 'flex items-start justify-between gap-4');
    ends.appendChild(routeEnd('fa-location-dot', 'Yuk olinadi', s.origin, 'text-left'));
    ends.appendChild(routeEnd('fa-flag-checkered', 'Yetkaziladi', s.destination, 'text-right'));
    box.appendChild(ends);

    const track = el('div', 'relative h-9 mx-1');
    track.appendChild(el('div', 'absolute left-3 right-3 top-1/2 -translate-y-1/2 h-1 rounded-full bg-white/10'));
    const fill = el('div', 'absolute left-3 top-1/2 -translate-y-1/2 h-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-1000');
    fill.style.width = 'calc((100% - 1.5rem) * ' + pct + ')';
    track.appendChild(fill);
    track.appendChild(el('div', 'absolute left-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-emerald-400 ring-4 ring-emerald-500/20'));
    track.appendChild(el('div', 'absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 ' + (s.status === 'DELIVERED' ? 'bg-emerald-400 border-emerald-400' : 'border-white/30 bg-slate-900')));
    const truck = el('div', 'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-slate-900 border border-emerald-400 text-emerald-300 flex items-center justify-center text-sm shadow-lg shadow-emerald-500/30 transition-all duration-1000');
    truck.style.left = 'calc(0.75rem + (100% - 1.5rem) * ' + pct + ')';
    truck.appendChild(el('i', 'fa-solid fa-truck'));
    track.appendChild(truck);
    box.appendChild(track);
    return box;
}

function shipmentStepper(s) {
    const idx = SHIPMENT_STEPS.findIndex(function (x) { return x.key === s.status; });
    const wrap = el('div', 'relative grid grid-cols-4 gap-1');
    wrap.appendChild(el('div', 'absolute top-[18px] left-[12.5%] right-[12.5%] h-0.5 bg-white/10'));
    const bar = el('div', 'absolute top-[18px] left-[12.5%] h-0.5 bg-emerald-400 transition-all duration-1000');
    bar.style.width = 'calc(75% * ' + (idx / 3) + ')';
    wrap.appendChild(bar);
    SHIPMENT_STEPS.forEach(function (st, i) {
        const reached = i <= idx;
        const current = i === idx && s.status !== 'DELIVERED';
        const done = reached && !current;
        const col = el('div', 'relative flex flex-col items-center text-center gap-1');
        const circle = el('div', 'w-9 h-9 rounded-full flex items-center justify-center text-sm border-2 z-10 ' + (done
            ? 'bg-emerald-500 border-emerald-500 text-slate-950'
            : current ? 'bg-slate-900 border-emerald-400 text-emerald-300 ring-4 ring-emerald-500/20 animate-pulse'
            : 'bg-slate-900 border-white/15 text-slate-500'));
        circle.appendChild(el('i', 'fa-solid ' + (done ? 'fa-check' : st.icon)));
        col.appendChild(circle);
        col.appendChild(el('div', 'text-[10px] sm:text-xs font-bold leading-tight ' + (reached ? 'text-white' : 'text-slate-500'), st.label));
        if (reached) {
            const evs = s.events.filter(function (e) { return e.status === st.key; });
            if (evs.length) col.appendChild(el('div', 'text-[10px] text-slate-400', formatDateTime(evs[evs.length - 1].createdAt)));
        }
        wrap.appendChild(col);
    });
    return wrap;
}

function partyBox(title, name, sub, phone, address, penalty) {
    const box = el('div', 'rounded-xl bg-slate-950/50 border border-white/10 px-4 py-3 flex items-center justify-between gap-3');
    const who = el('div', 'min-w-0');
    who.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-emerald-400 font-bold', title));
    const nm = el('div', 'text-sm font-bold text-white truncate', name);
    if (penalty > 0) { nm.classList.remove('truncate'); withPenalty(nm, penalty); }
    who.appendChild(nm);
    if (sub) who.appendChild(el('div', 'text-xs text-slate-400 truncate', sub));
    if (address) who.appendChild(el('div', 'text-xs text-slate-400 break-words', address));
    box.appendChild(who);
    if (phone) {
        const call = el('a', 'shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs sm:text-sm font-extrabold hover:bg-emerald-400 transition');
        call.href = 'tel:' + phone;
        call.appendChild(el('i', 'fa-solid fa-phone'));
        call.appendChild(el('span', '', phone));
        box.appendChild(call);
    }
    return box;
}

const SHIPMENT_DONE_MSG = {
    accept: "Yuk sizga biriktirildi. Manzil va aloqa ma'lumotlari ochildi.",
    release: "Yuk qaytarildi va boshqa haydovchilar uchun ochiq.",
    arrived: "Fermerga xabar yuborildi: yuklash PIN-kodingizni ayting.",
    LOADING: "Yo'lga chiqdingiz. Holat: Yo'lda.",
    IN_TRANSIT: "Yuk yetkazib berildi. Rahmat!"
};

async function shipmentAction(s, kind, button) {
    if (kind === 'assign') return openAssignModal(s);
    let ack = false;
    if (kind === 'accept' && s.penalty) {
        const worst = Math.max(s.penalty.farmer || 0, s.penalty.market || 0);
        if (!(await confirmRisk(worst))) return;
        ack = worst >= RISK_POINTS;
    }
    button.disabled = true;
    try {
        if (kind === 'receive') {
            await authed('POST', '/payments/release', { bookingId: s.bookingId });
            showToast("Yuk qabul qilindi: to'lov haydovchi va fermerga o'tkazildi", 4500);
            selectDashTab(dashTab);
            return;
        }
        const done = kind === 'advance' ? await authed('PATCH', '/shipments/' + s.id + '/advance') : await authed('POST', '/shipments/' + s.id + '/' + kind, ack ? { acknowledgeRisk: true } : undefined);
        if (done && done.__queued) { button.disabled = false; return; }
        if (kind === 'arrived' && done && done.telegramLinked === false) showToast(T("Fermer Telegram botni ulamagan: xabar bormadi. Fermerga botni ulashni ayting: {0}", done.botLink || ''), 9000, 'info');
        else showToast(SHIPMENT_DONE_MSG[kind === 'advance' ? s.status : kind], 3500);
        if (kind === 'accept') {
            dashShipFilter = 'ALL';
            selectDashTab('myloads');
            if (done && done.ltl) openLtlOffer(s.id, done.ltl); // smart-taklif: qolgan joyga boshqa yuklar
            return;
        }
        if (kind === 'advance' && s.status === 'LOADING') startTracker(s.id, 'gps'); // yo'lga chiqdi: joylashuv yuborish boshlanadi
        if (kind === 'advance' && s.status === 'IN_TRANSIT') { stopTracker(''); if (done && done.rewards) celebrateDelivery(done.rewards, T('Yuk topshirildi!'), ''); }
    } catch (err) {
        if (err.status === 401) return;
        showToast(err.messages[0], 5000);
    }
    selectDashTab(dashTab);
}

// PIN-kod tasdiqlash: ko'rsatish (kod egasi) va kiritish (tasdiqlovchi) bloklari
/**
 * PIN-kodlar Telegram bot orqali ham yuboriladi. Foydalanuvchi botni ulamagan bo'lsa: «Telegram botni ulash»
 * tugmasi (t.me/<bot>?start=...) chiqadi, ulangach holat avtomatik yangilanadi.
 */
function tgLinkNote() {
    const box = el('div', 'w-full text-xs');
    const paint = function (st) {
        if (!box.isConnected && box.dataset.done) return;
        if (!st || !st.enabled) { box.replaceChildren(); return; }
        if (st.linked) { box.replaceChildren(el('p', 'text-emerald-300 font-semibold', '✅ ' + T('PIN-kodlar Telegram botdagi chatingizga ham yuboriladi'))); return; }
        const row = el('div', 'rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2');
        row.appendChild(el('span', 'text-sky-100 font-semibold', T('PIN-kod Telegramga kelishi uchun botni ulang')));
        const b = el('button', 'px-3 py-2 min-h-[44px] rounded-lg bg-sky-500 text-white font-extrabold hover:bg-sky-400');
        b.type = 'button'; b.textContent = T('Telegram botni ulash');
        b.addEventListener('click', async function () {
            b.disabled = true;
            try {
                const link = await authed('POST', '/profile/telegram/link');
                window.open(link.url, '_blank', 'noopener');
                const a = el('a', 'block underline break-all text-sky-200 mt-1', link.url); a.href = link.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
                row.appendChild(a);
                const until = new Date(link.expiresAt).getTime();
                const t = setInterval(async function () {
                    if (!box.isConnected || Date.now() > until) return clearInterval(t);
                    try { const cur = await authed('GET', '/profile/telegram'); if (cur.linked) { clearInterval(t); paint(cur); } } catch (e) {}
                }, 3000);
            } catch (err) { if (err.status !== 401) showToast(err.raw || (err.messages && err.messages[0]) || '', 5000, 'error'); }
            b.disabled = false;
        });
        row.appendChild(b);
        box.replaceChildren(row);
    };
    authed('GET', '/profile/telegram').then(paint).catch(function () {});
    return box;
}
function pinShowBox(title, pin, hint) {
    const b = el('div', 'w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 flex items-center justify-between gap-3');
    b.dataset.pinShow = pin;
    const l = el('div', 'min-w-0');
    l.appendChild(el('div', 'text-[11px] font-bold uppercase tracking-wider text-emerald-300', title));
    l.appendChild(el('div', 'text-xs text-slate-300', hint));
    b.appendChild(l);
    b.appendChild(el('div', 'text-3xl font-black tracking-[.3em] text-white', pin));
    return b;
}
function pinEntryBox(title, btnLabel, onSubmit, extra) {
    const b = el('form', 'w-full rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 space-y-2');
    b.dataset.pinEntry = '1'; b.noValidate = true;
    b.appendChild(el('div', 'text-[11px] font-bold uppercase tracking-wider text-sky-300', title));
    const row = el('div', 'flex gap-2');
    const inp = el('input', 'auth-input !w-32 text-center text-xl font-black tracking-[.3em]'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.maxLength = 4; inp.placeholder = '••••'; inp.autocomplete = 'one-time-code';
    inp.setAttribute('aria-label', title);
    inp.addEventListener('input', function () { inp.value = inp.value.replace(/\D/g, '').slice(0, 4); });
    const go = el('button', 'flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-extrabold border bg-sky-500 border-sky-500 text-slate-950 hover:bg-sky-400 disabled:opacity-50'); go.type = 'submit';
    go.appendChild(el('i', 'fa-solid fa-key')); go.appendChild(el('span', '', btnLabel));
    row.appendChild(inp); row.appendChild(go); b.appendChild(row);
    if (extra) b.appendChild(extra); // masalan: «Sifatsiz yuk / Rad etish (Dispute)» tugmasi — «Tasdiqlash (PIN)» yonida
    b.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!/^\d{4}$/.test(inp.value)) return showToast(T('PIN-kod 4 ta raqamdan iborat bo\'lishi kerak.'), 3500, 'error');
        go.disabled = true;
        try { await onSubmit(inp.value); } catch (err) { if (err.status !== 401) showToast((err.messages && err.messages[0]) || 'Xatolik', 5000, 'error'); go.disabled = false; inp.select(); }
    });
    return b;
}

// viewer: 'driver-open' | 'driver-own' | 'farmer' | 'market'
function buildShipmentCard(s, viewer) {
    const meta = SHIPMENT_STATUS[s.status];
    const card = el('div', 'glass rounded-2xl border border-white/10 hover:border-emerald-500/40 transition p-5 space-y-5');
    card.id = 'shc-' + s.id;

    const top = el('div', 'flex items-start justify-between gap-3');
    const title = el('div', 'min-w-0');
    title.appendChild(el('h4', 'font-extrabold text-white text-lg truncate', s.cargoName));
    const sub = el('p', 'text-xs text-slate-400 font-semibold uppercase tracking-wider');
    sub.appendChild(document.createTextNode(s.category + ' · '));
    sub.appendChild(el('span', 'text-emerald-300', formatNumber(s.weightKg) + ' kg'));
    if (s.distanceKm !== undefined) sub.appendChild(el('span', 'text-sky-300', ' · 📏 ' + T('{0} km uzoqlikda', formatNumber(s.distanceKm))));
    title.appendChild(sub);
    top.appendChild(title);
    const badges = el('div', 'shrink-0 flex flex-col items-end gap-1.5');
    badges.appendChild(el('span', 'text-xs font-bold px-3 py-1 rounded-full border ' + meta.cls, meta.label));
    if (s.urgent) {
        const ub = el('span', 'inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-300');
        ub.appendChild(el('i', 'fa-solid fa-bolt'));
        ub.appendChild(el('span', '', 'Shoshilinch'));
        badges.appendChild(ub);
    }
    if (s.source === 'WAREHOUSE') {
        const wb = el('span', 'inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-teal-500/30 bg-teal-500/10 text-teal-300');
        wb.appendChild(el('i', 'fa-solid fa-warehouse'));
        wb.appendChild(el('span', '', 'Omborxona'));
        badges.appendChild(wb);
    }
    if (s.paymentStatus && s.status !== 'CANCELLED') badges.appendChild(paymentPill(s.paymentStatus, true));
    top.appendChild(badges);
    card.appendChild(top);

    card.appendChild(shipmentRoute(s));
    if (s.price && s.status !== 'CANCELLED') card.appendChild(buildPriceStrip(s, viewer));
    if (s.status === 'CANCELLED') {
        const banner = el('div', 'rounded-xl border border-slate-500/30 bg-slate-500/10 px-4 py-3 text-sm text-slate-300 flex items-center gap-3');
        banner.appendChild(el('i', 'fa-solid fa-ban text-slate-400'));
        banner.appendChild(el('span', '', "Buyurtma bekor qilingan, yuk tashish to'xtatilgan."));
        card.appendChild(banner);
    } else if (viewer !== 'driver-open') {
        card.appendChild(shipmentStepper(s));
    }

    if (s.status === 'IN_TRANSIT' && viewer !== 'driver-open') {
        card.appendChild(viewer === 'driver-own' ? buildDriverTracking(s) : buildTrackPanel(s, { originKind: s.source === 'WAREHOUSE' ? 'warehouse' : 'farm' }));
    } else if (s.status === 'LOADING' && (viewer === 'farmer' || viewer === 'market')) {
        const wait = el('p', 'text-xs text-slate-400 flex items-center gap-2');
        wait.appendChild(el('i', 'fa-solid fa-map-location-dot text-emerald-400'));
        wait.appendChild(document.createTextNode(s.source === 'WAREHOUSE' ? "Dispetcher yuklanganini tasdiqlab jo'natgach, jonli xarita shu yerda paydo bo'ladi." : "Haydovchi yo'lga chiqqach, jonli xarita shu yerda paydo bo'ladi."));
        card.appendChild(wait);
    }
    // Kontaktlar: faqat backend ruxsat bergan bo'lsa to'ldiriladi
    const people = el('div', 'space-y-2');
    if (viewer === 'driver-own') {
        if (s.farmer) people.appendChild(partyBox('Yuk olinadigan joy', s.farmer.farmName, s.farmer.fullName, s.farmer.phone, s.origin.address, s.penalty && s.penalty.farmer));
        if (s.market) people.appendChild(partyBox('Yetkaziladigan joy', s.market.companyName, s.market.fullName, s.market.phone, s.destination.address, s.penalty && s.penalty.market));
    } else if (viewer === 'farmer' || viewer === 'market') {
        if (viewer === 'farmer' && s.market) people.appendChild(partyBox('Xaridor', s.market.companyName, s.market.fullName, s.market.phone, undefined, s.penalty && s.penalty.market));
        if (viewer === 'market' && s.farmer) people.appendChild(partyBox(s.source === 'WAREHOUSE' ? 'Omborxona' : 'Fermer', s.farmer.farmName, s.farmer.fullName, s.farmer.phone, undefined, s.penalty && s.penalty.farmer));
        if (s.driver) people.appendChild(decorateDriverBox(partyBox('Haydovchi', s.driver.fullName, s.driver.vehicleType + ' · ' + s.driver.plateNumber, s.driver.phone, undefined, s.driver.penaltyPoints), s.driver.trust));
        else {
            const wait = el('p', 'text-xs text-slate-400 flex items-center gap-2');
            wait.appendChild(el('i', 'fa-solid fa-hourglass-half text-amber-400'));
            wait.appendChild(document.createTextNode('Haydovchi hali biriktirilmagan. Biriktirilganda ma\'lumotlari shu yerda ko\'rinadi.'));
            people.appendChild(wait);
        }
    } else {
        const lock = el('p', 'text-[11px] text-slate-500 flex items-center gap-1.5');
        lock.appendChild(el('i', 'fa-solid fa-lock'));
        lock.appendChild(document.createTextNode("Aniq manzil va aloqa ma'lumotlari yukni biriktirgandan keyin ochiladi."));
        people.appendChild(lock);
        if (s.paymentStatus !== 'HELD') {
            const unpaid = el('p', 'text-xs font-semibold text-amber-300 flex items-center gap-2');
            unpaid.appendChild(el('i', 'fa-solid fa-hourglass-half'));
            unpaid.appendChild(document.createTextNode("Xaridor to'lovi kutilmoqda. To'lov kafolat hisobiga o'tgach yukni olish mumkin."));
            people.appendChild(unpaid);
        } else {
            const safe = el('p', 'text-xs font-semibold text-blue-300 flex items-center gap-2');
            safe.appendChild(el('i', 'fa-solid fa-shield-halved'));
            safe.appendChild(document.createTextNode("To'lov kafolatlangan: yetkazganingizdan keyin pul fermerga o'tadi."));
            people.appendChild(safe);
        }
        if (s.fitsCapacity === false) {
            const warn = el('p', 'text-xs font-semibold text-amber-300 flex items-center gap-2');
            warn.appendChild(el('i', 'fa-solid fa-triangle-exclamation'));
            warn.appendChild(document.createTextNode("Yuk transportingiz sig'imidan og'ir."));
            people.appendChild(warn);
        }
    }
    if (typeof pbDisputeBanner === 'function') { const db = pbDisputeBanner(s); if (db) card.appendChild(db); }
    if (people.childNodes.length) card.appendChild(people);
    if (s.deliveredAt) card.appendChild(el('p', 'text-xs text-emerald-400 font-semibold', 'Yetkazib berilgan: ' + formatDateTime(s.deliveredAt)));

    const btn = function (icon, label, cls, kind) {
        const b = el('button', 'flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-extrabold border transition disabled:opacity-50 disabled:cursor-not-allowed ' + cls);
        b.type = 'button';
        b.appendChild(el('i', 'fa-solid ' + icon));
        b.appendChild(el('span', '', label));
        b.addEventListener('click', function () { shipmentAction(s, kind, b); });
        return b;
    };
    const actions = el('div', 'flex flex-wrap gap-2');
    if (viewer === 'driver-open') {
        const take = btn('fa-hand', 'Yukni olish', 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25', 'accept');
        if (s.fitsCapacity === false || s.paymentStatus !== 'HELD') take.disabled = true;
        actions.appendChild(take);
        const bidForm = typeof pbBidInput === 'function' && s.fitsCapacity !== false ? pbBidInput(s) : null; // Counter-Offer: o'z narxini taklif qilish
        if (bidForm) actions.appendChild(bidForm);
    } else if (viewer === 'driver-own' && s.status === 'LOADING') {
        if (s.source === 'WAREHOUSE') {
            const note = el('p', 'w-full rounded-xl border border-teal-500/30 bg-teal-500/10 px-4 py-2.5 text-xs font-semibold text-teal-200 flex items-start gap-2');
            note.appendChild(el('i', 'fa-solid fa-warehouse mt-0.5'));
            note.appendChild(document.createTextNode("Omborxonaga boring: dispetcher yukni yuklab, jo'natishni tasdiqlaydi. Shundan so'ng GPS kuzatuv va harakat jurnali ishga tushadi."));
            actions.appendChild(note);
        } else {
            // PIN-kod: haydovchi kodini fermerga aytadi, fermer o'z kabinetida kiritadi (yoqilgan bo'lsa «Yo'lga chiqdim» o'rniga)
            if (s.pin && s.pin.pickup) actions.appendChild(pinShowBox(T('Yuklash PIN-kodingiz'), s.pin.pickup, T('Yuk ortilganda shu kodni fermerga ayting: u o\'z kabinetida kiritadi.')));
            if (s.pin && s.pin.pickup) actions.appendChild(tgLinkNote());
            if (s.pin && s.pin.enforced) actions.appendChild(btn('fa-location-dot', 'Yetib keldim (fermerga xabar)', 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20', 'arrived'));
            if (!(s.pin && s.pin.enforced)) {
            // e-BOL: fermer SMS-kodi bilan imzo. Majburiy bo'lmasa (ebolRequired=false) oddiy «Yo'lga chiqdim» ham ishlaydi
            actions.appendChild(ebolPanel({ kind: 'SHIPMENT', id: s.id, signed: s.isSigned, onSigned: function () { startTracker(s.id, 'gps'); selectDashTab(dashTab); } }));
            if (!s.isSigned && !s.ebolRequired) actions.appendChild(btn('fa-truck-fast', "Yo'lga chiqdim", 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25', 'advance'));
            }
        }
        actions.appendChild(btn('fa-rotate-left', 'Qaytarish', 'border-white/15 text-slate-300 hover:bg-white/10', 'release'));
    } else if (viewer === 'driver-own' && s.status === 'IN_TRANSIT' && s.pin && s.pin.enforced) {
        // Topshirish: marketning 4 xonali PIN-kodi kiritilgandagina DELIVERED va escrow chiqariladi
        actions.appendChild(pinEntryBox(T('Marketning PIN-kodi'), T('Topshirish'), async function (pin) {
            const r = await authed('POST', '/shipments/' + s.id + '/deliver', { pin: pin });
            stopTracker('');
            celebrateDelivery(r && r.rewards, T('Yuk topshirildi!'), r && r.paymentReleased ? T("To'lov fermer va haydovchiga o'tkazildi") : '');
            selectDashTab(dashTab);
        }, typeof pbDisputeButton === 'function' && !s.dispute ? pbDisputeButton(s, function () { selectDashTab(dashTab); }, true) : null));
    } else if (viewer === 'driver-own' && s.status === 'IN_TRANSIT') {
        actions.appendChild(btn('fa-circle-check', 'Yetkazib berdim', 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25', 'advance'));
    }
    // Fermer: haydovchi yuk ortishda aytgan PIN-kodni kiritadi
    if (viewer === 'farmer' && s.status === 'LOADING' && s.driver && s.pin && s.pin.awaiting === 'PICKUP') {
        actions.appendChild(tgLinkNote());
        actions.appendChild(pinEntryBox(T('Haydovchining PIN-kodi'), T('Yuklashni tasdiqlash'), async function (pin) {
            await authed('POST', '/shipments/' + s.id + '/confirm-pickup', { pin: pin });
            showToast(T("Yuk yo'lga chiqdi"), 3500, 'success');
            selectDashTab(dashTab);
        }));
    }
    // Market: o'z qabul PIN-kodini ko'radi va yetkazganda haydovchiga aytadi
    if (viewer === 'market' && s.pin && s.pin.delivery && (s.status === 'LOADING' || s.status === 'IN_TRANSIT')) {
        actions.appendChild(pinShowBox(T('Qabul PIN-kodingiz'), s.pin.delivery, T("Yuk yetib kelganda shu kodni haydovchiga ayting. Boshqa hech kimga bermang.")));
        actions.appendChild(tgLinkNote());
    }
    // Qisman qabul qilish va foto-dalil (Partial Escrow): xaridor tugmasi, hamma ishtirokchilar uchun holat kartochkasi
    if (window.PartialEscrow) {
        if (viewer === 'market' && s.status === 'IN_TRANSIT' && s.pin && s.pin.delivery && !s.partial && !s.dispute) {
            const peBtn = window.PartialEscrow.button(function () {
                openWhModal(T('Qisman qabul qilish / Muammo bor'), s.cargoName, window.PartialEscrow.form(s.id, { onDone: function () { closeWhModal(); showToast(T("Qisman qabul so'rovi yuborildi. Fermer javobi kutilmoqda."), 4500, 'success'); selectDashTab(dashTab); } }), true);
            });
            peBtn.classList.add('w-full'); actions.appendChild(peBtn);
        }
        if (s.partial && viewer !== 'driver-open') { const peSt = window.PartialEscrow.status(s.id, { onChange: function () { selectDashTab(dashTab); } }); peSt.style.width = '100%'; actions.appendChild(peSt); }
    }
    if (viewer === 'market' && s.status === 'IN_TRANSIT' && !s.dispute && typeof pbDisputeButton === 'function') actions.appendChild(pbDisputeButton(s, function () { selectDashTab(dashTab); }, true));
    if ((viewer === 'farmer' || viewer === 'market') && typeof pbBidsPanel === 'function') { const bp = pbBidsPanel(s, function () { selectDashTab(dashTab); }); if (bp) actions.appendChild(bp); }
    if ((viewer === 'farmer' || viewer === 'dispatcher') && s.status === 'OPEN' && !s.driver) {
        actions.appendChild(btn('fa-user-plus', 'Haydovchiga biriktirish', 'border-sky-500/40 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20', 'assign'));
    }
    if (viewer === 'market' && s.bookingId && s.paymentStatus === 'HELD' && ['LOADING', 'IN_TRANSIT', 'DELIVERED'].indexOf(s.status) !== -1 && window.PreHarvest) actions.appendChild(window.PreHarvest.balanceControl(s.bookingId, function () { selectDashTab(dashTab); }));
    if (viewer === 'market' && s.status === 'DELIVERED' && s.paymentStatus === 'HELD' && s.bookingId) {
        const note = el('p', 'w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-200 flex items-start gap-2');
        note.appendChild(el('i', 'fa-solid fa-box-open mt-0.5'));
        note.appendChild(document.createTextNode("Yuk yetib keldi. Qabul qilganingizdan so'ng kafolat hisobidagi pul avtomatik bo'linadi: haydovchiga yetkazish haqi, fermerga mahsulot puli."));
        actions.appendChild(note);
        actions.appendChild(btn('fa-box-open', 'Yukni qabul qildim', 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25', 'receive'));
    }
    if (actions.childNodes.length) card.appendChild(actions);
    if (viewer !== 'driver-open' && s.status !== 'CANCELLED') card.appendChild(buildDocActions(s));
    if (viewer !== 'driver-open' && s.status === 'DELIVERED') card.appendChild(buildRateActions(s, viewer));
    // Bosqichli bitim: haydovchi yuklash dalilini (3 rasm + og'irlik) shu yerdan yuboradi
    if (viewer === 'driver-own' && s.bookingId && s.status !== 'CANCELLED' && window.DealFlow) card.appendChild(window.DealFlow.mountById(s.bookingId, { role: 'DRIVER' }));
    return card;
}

function refreshButton(onClick) {
    const b = el('button', 'flex items-center gap-2 px-4 py-2 rounded-xl border border-white/15 text-slate-300 text-sm font-bold hover:border-emerald-500/50 hover:text-emerald-400 transition');
    b.type = 'button';
    b.appendChild(el('i', 'fa-solid fa-rotate'));
    b.appendChild(el('span', '', 'Yangilash'));
    b.addEventListener('click', onClick);
    return b;
}

// Mening yuklarim (haydovchi) / Yuk tashish (fermer, market)
async function renderDashShipments(user) {
    const rid = ++dashRenderId;
    const driver = user.role === 'DRIVER';
    const viewer = driver ? 'driver-own' : user.role === 'FARMER' ? 'farmer' : 'market';
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Yuklar yuklanmoqda...'));
    let list;
    try {
        const both = await Promise.all([authed('GET', '/shipments/mine'), authed('GET', '/ratings/mine').catch(function () { return ratingsMine; })]);
        list = both[0]; ratingsMine = both[1];
    } catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashShipments(user); }));
    }
    if (rid !== dashRenderId) return;

    const head = el('div', 'space-y-3');
    const row = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    row.appendChild(el('h2', 'text-2xl font-extrabold text-white', driver ? 'Mening yuklarim' : user.role === 'MARKET' ? "Yo'ldagi va yetib kelgan yuklar" : 'Yuk tashish'));
    row.appendChild(refreshButton(function () { renderDashShipments(user); }));
    head.appendChild(row);
    if (!driver) head.appendChild(el('p', 'text-sm text-slate-400', "Tasdiqlangan bronlar uchun yuk tashish buyurtmalari va ularning holati."));
    const chips = el('div', 'flex flex-wrap gap-2');
    const isActive = function (s) { return s.status !== 'DELIVERED' && s.status !== 'CANCELLED'; };
    [['ALL', 'Hammasi', list.length], ['ACTIVE', 'Faol', list.filter(isActive).length], ['DELIVERED', 'Yakunlangan', list.filter(function (s) { return !isActive(s); }).length]].forEach(function (f) {
        const c = el('button', 'mp-chip px-4 py-1.5 rounded-full border border-white/15 text-xs font-bold text-slate-300 transition hover:border-emerald-500/50' + (dashShipFilter === f[0] ? ' active' : ''), f[1] + ' (' + f[2] + ')');
        c.type = 'button';
        c.addEventListener('click', function () { dashShipFilter = f[0]; renderDashShipments(user); });
        chips.appendChild(c);
    });
    head.appendChild(chips);

    const items = list.filter(function (s) {
        return dashShipFilter === 'ALL' || (dashShipFilter === 'ACTIVE' ? isActive(s) : !isActive(s));
    });
    const nodes = [head];
    const widget = driver ? await ltlWidget() : null;
    if (rid !== dashRenderId) return;
    if (widget) nodes.push(widget);
    if (items.length) items.forEach(function (s) { nodes.push(buildShipmentCard(s, viewer)); });
    else nodes.push(list.length
        ? emptyState({ art: 'search', compact: true, title: "Bu holatdagi yuklar yo'q", text: "Boshqa holatni tanlab ko'ring." })
        : driver
            ? emptyState({ art: 'shipments', title: 'Hali yuk biriktirmagansiz', text: "To'lovi kafolatlangan yuklar ro'yxatidan o'zingizga mosini tanlang.", cta: { label: "Mavjud yuklarni ko'rish", icon: 'fa-boxes-packing', fn: function () { selectDashTab('loads'); } } })
            : user.role === 'FARMER'
                ? emptyState({ art: 'shipments', title: "Hali yuk tashish buyurtmalari yo'q", text: "Bronni tasdiqlaganingizda yuk tashish buyurtmasi avtomatik yaratiladi.", cta: { label: "Kelgan bronlarni ko'rish", icon: 'fa-inbox', fn: function () { selectDashTab('bookings'); } } })
                : emptyState({ art: 'shipments', title: "Hali yuk tashish buyurtmalari yo'q", text: "Fermer bronni tasdiqlaganda yuk tashish buyurtmasi avtomatik yaratiladi.", cta: { label: "Katalogga o'tish", icon: 'fa-store', fn: goCatalog } }));
    dashContent.replaceChildren.apply(dashContent, nodes);
    if (driver) mountOwnTriHaul(list);
}

// Mavjud yuklar (haydovchi): bo'sh yuklarni ko'rish va biriktirish
let dashLoadsRegion = '';
let dashLoadsFilter = { dest: '', category: '', tonnage: '' }; // Qayerga / Yuk turi / Tonnaj
const TONNAGE_RANGES = [['', 'Barcha tonnaj'], ['0-1000', '1 t gacha'], ['1000-3000', '1-3 t'], ['3000-5000', '3-5 t'], ['5000-10000', '5-10 t'], ['10000-', '10 t dan ko\'p']];
function loadsFilterQuery() {
    const q = [], f = dashLoadsFilter;
    if (dashLoadsRegion) q.push('originRegion=' + encodeURIComponent(dashLoadsRegion));
    if (f.dest) q.push('destRegion=' + encodeURIComponent(f.dest));
    if (f.category) q.push('category=' + encodeURIComponent(f.category));
    if (f.tonnage) { const r = f.tonnage.split('-'); if (r[0]) q.push('minKg=' + r[0]); if (r[1]) q.push('maxKg=' + r[1]); }
    return q;
}
let loadsRadar = null;
async function renderDashLoads(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', "Bo'sh yuklar yuklanmoqda..."));
    let list;
    try {
        const lq = loadsFilterQuery().concat(radarQuery(radarLoads));
        list = await authed('GET', '/shipments/available' + (lq.length ? '?' + lq.join('&') : ''));
    } catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashLoads(user); }));
    }
    if (rid !== dashRenderId) return;
    setTabBadge('loads', list.length);

    const head = el('div', 'space-y-3');
    const row = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    row.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Mavjud yuklar'));
    row.appendChild(refreshButton(function () { renderDashLoads(user); }));
    head.appendChild(row);
    head.appendChild(el('p', 'text-sm text-slate-400', "Yukni biriktirganingizdan keyin manzil va aloqa ma'lumotlari ochiladi. Oddiy rejimda bir vaqtda bitta yuk olib yura olasiz; LTL e'loni bo'lsa — bo'sh joy yetguncha bir nechta."));
    // Filtrlar: Yo'nalish (qayerdan -> qayerga), Yuk turi, Tonnaj
    const filters = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-3');
    const mkSelect = function (label, options, value, onChange) {
        const wrap = el('label', 'block');
        wrap.appendChild(el('span', 'block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1', T(label)));
        const sel = el('select', 'auth-input');
        options.forEach(function (o) { sel.appendChild(new Option(T(o[1]), o[0])); });
        sel.value = value;
        sel.addEventListener('change', function () { onChange(sel.value); renderDashLoads(user); });
        wrap.appendChild(sel);
        return wrap;
    };
    const regionOpts = function (all, suffix) { return [['', all]].concat(REGIONS.map(function (r) { return [r, r + suffix]; })); };
    const cats = Array.prototype.map.call(productForm.category.options, function (o) { return o.value; }).filter(Boolean);
    filters.appendChild(mkSelect('Qayerdan', regionOpts('Barcha hududlardan', ' dan'), dashLoadsRegion, function (v) { dashLoadsRegion = v; }));
    filters.appendChild(mkSelect('Qayerga', regionOpts('Barcha yo\'nalishlar', ' ga'), dashLoadsFilter.dest, function (v) { dashLoadsFilter.dest = v; }));
    filters.appendChild(mkSelect('Yuk turi', [['', 'Barcha yuk turlari']].concat(cats.map(function (c) { return [c, c]; })), dashLoadsFilter.category, function (v) { dashLoadsFilter.category = v; }));
    filters.appendChild(mkSelect('Tonnaj', TONNAGE_RANGES, dashLoadsFilter.tonnage, function (v) { dashLoadsFilter.tonnage = v; }));
    filters.dataset.tour = 'primary';
    head.appendChild(filters);
    const filtered = loadsFilterQuery().length > 0;
    if (filtered) head.appendChild(actionBtn('fa-filter-circle-xmark', 'Filtrlarni tozalash', false, function () { dashLoadsRegion = ''; dashLoadsFilter = { dest: '', category: '', tonnage: '' }; renderDashLoads(user); }));

    if (loadsRadar) loadsRadar.destroy();
    loadsRadar = createRadar(radarLoads, function () { renderDashLoads(user); }, 'load');
    head.appendChild(loadsRadar.node);
    const nodes = [head];
    const widget = await ltlWidget();
    if (rid !== dashRenderId) return;
    // Fermer/dispetcher biriktirgan (taklif qilgan) yuklar eng tepada
    const myOffers = (await authed('GET', '/driver-posts/offers/mine').catch(function () { return []; })).filter(function (o) { return o.open; });
    if (rid !== dashRenderId) return;
    if (myOffers.length) nodes.push(buildOffersSection(myOffers, true));
    if (widget) nodes.push(widget);
    if (list.length) {
        const car = gcMount(list.map(function (s) {
            return gcSlide({ icon: 'fa-truck-fast', title: s.cargoName, chip: s.urgent ? T('Shoshilinch') : s.category, price: s.price ? bdMoney(s.price.deliveryFee) : '—', qty: gcKg(s.weightKg), loc: s.origin.region + ' → ' + s.destination.region, pin: gcPinOfShipment(s), quick: 'Batafsil', detail: buildShipmentCard(s, 'driver-open') });
        }), "Mavjud yuklar karuseli");
        if (car) nodes.push(car);
    }
    else nodes.push(filtered
        ? emptyState({ art: 'search', compact: true, title: "Filtrga mos yuk yo'q", text: "Yo'nalish, yuk turi yoki tonnajni o'zgartirib ko'ring.", cta: { label: 'Filtrlarni tozalash', icon: 'fa-filter-circle-xmark', fn: function () { dashLoadsRegion = ''; dashLoadsFilter = { dest: '', category: '', tonnage: '' }; renderDashLoads(user); } } })
        : emptyState({ art: 'shipments', title: "Hozircha bo'sh yuklar yo'q", text: "Fermer bronni tasdiqlaganda yangi yuk shu yerda paydo bo'ladi.", cta: { label: 'Yangilash', icon: 'fa-rotate', fn: function () { renderDashLoads(user); } } }));
    dashContent.replaceChildren.apply(dashContent, nodes);
    mountTriHaul(list);
    loadsRadar.update(list.map(function (s) { return { id: s.id, cardId: 'shc-' + s.id, lat: s.origin.lat, lng: s.origin.lng, title: s.cargoName, sub: s.origin.region + ' → ' + s.destination.region + ' · ' + formatNumber(s.weightKg) + ' kg' }; }));
}

// ----- Fermer: «Mening e'lonlarim» (oddiy ro'yxat; 3D kitob hisob menyusida qoldi) -----
const LISTING_STATUS = {
    ACTIVE: ['Faol', 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'], BOOKED: ['Bron qilingan', 'bg-amber-500/15 text-amber-300 border-amber-500/30'],
    SOLD: ['Sotilgan', 'bg-slate-500/20 text-slate-300 border-slate-500/30'], ARCHIVED: ['Arxivda', 'bg-slate-500/20 text-slate-400 border-slate-500/30'],
    FROZEN: ['Muzlatilgan', 'bg-rose-500/15 text-rose-300 border-rose-500/30']
};
async function renderFarmerListings(user) {
    const rid = ++dashRenderId;
    const again = function () { renderFarmerListings(user); };
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    head.appendChild(sectionTitle("Mening e'lonlarim", T("Hosilni sotuvga qo'ying, narx va qoldiqni boshqaring")));
    const hb = el('div', 'flex flex-wrap gap-2');
    const add = actionBtn('fa-plus', "Yangi e'lon qo'shish", true, function () { openProductModal(); });
    add.dataset.tour = 'primary';
    hb.appendChild(add); hb.appendChild(refreshButton(again));
    head.appendChild(hb);
    dashContent.replaceChildren(head, skeleton('list'));
    let list;
    try { list = await authed('GET', '/products'); }
    catch (err) { if (err.status === 401 || rid !== dashRenderId) return; return dashContent.replaceChildren(head, dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], again)); }
    if (rid !== dashRenderId) return;
    if (list.length) { // «Oldingi e'lonni takrorlash»: eng so'nggi e'lon maydonlari bilan to'ldirilgan yangi forma
        const last = list[0];
        const rep = actionBtn('fa-clone', "Oldingi e'lonni takrorlash", false, function () { openProductModal(null, last); });
        rep.dataset.repeat = '1'; hb.insertBefore(rep, hb.children[1]);
    }
    if (!list.length) return dashContent.replaceChildren(head, emptyState({ art: 'listings', title: "Hali e'lon yo'q", text: "Birinchi e'loningizni joylang: do'konlar uni darhol ko'radi va bron qiladi.", cta: { label: "E'lon joylash", icon: 'fa-plus', fn: function () { openProductModal(); } } }));
    const slides = [];
    list.forEach(function (p) {
        const st = LISTING_STATUS[p.status] || LISTING_STATUS.ACTIVE;
        const c = el('article', 'rounded-2xl border border-white/10 p-4 space-y-3'); c.dataset.listing = p.id;
        const info = el('div', 'space-y-1.5 text-sm text-slate-300');
        const irow = function (icon, text) { const r = el('div', 'flex items-start gap-2.5'); r.appendChild(el('i', 'fa-solid ' + icon + ' text-emerald-400 mt-1 w-4 text-center text-xs')); r.appendChild(el('span', 'min-w-0 break-words', text)); info.appendChild(r); };
        irow('fa-calendar-plus', T('Yaratilgan sana') + ': ' + formatDateTime(p.createdAt));
        irow('fa-tag', T(st[0]) + ' · ' + p.category);
        if (p.harvestDate) irow('fa-wheat-awn', T('Hosil: {0}', formatDateTime(p.harvestDate).slice(0, 10)));
        irow('fa-align-left', p.description ? p.description : T("Tavsif kiritilmagan"));
        irow('fa-truck', payerLabel(p));
        c.appendChild(info);
        const act = el('div', 'flex flex-wrap gap-2');
        act.appendChild(actionBtn('fa-pen', 'Tahrirlash', false, function () { openProductModal(p); }));
        act.appendChild(actionBtn(p.status === 'ARCHIVED' ? 'fa-box-open' : 'fa-box-archive', p.status === 'ARCHIVED' ? 'Faollashtirish' : 'Arxivlash', false, async function () {
            try { await authed('PUT', '/products/' + p.id, { status: p.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED' }); showToast(T(p.status === 'ARCHIVED' ? "E'lon qayta faollashtirildi." : "E'lon arxivlandi.")); again(); }
            catch (err) { if (err.status !== 401) showToast(err.messages[0], 4500, 'error'); }
        }));
        act.appendChild(actionBtn('fa-trash', "O'chirish", false, async function () {
            if (!window.confirm(T("E'lon o'chirilsinmi? Bronlari bo'lsa o'chirib bo'lmaydi."))) return;
            try { await authed('DELETE', '/products/' + p.id); showToast(T("E'lon o'chirildi.")); again(); }
            catch (err) { if (err.status !== 401) showToast(err.messages[0], 4500, 'error'); }
        }));
        c.appendChild(act);
        slides.push(gcSlide({ photo: p.photos && p.photos[0], icon: 'fa-seedling', title: p.name, chip: T(st[0]), price: T("{0} so'm/kg", formatNumber(Number(p.pricePerKg))), qty: gcKg(p.quantityKg), offers: { count: Number(p.offerCount) || 0, top: Number(p.topOfferPricePerKg) || 0 }, loc: (function (f) { return f && f.region ? f.region + (f.district ? ', ' + f.district : '') : '—'; })(p.farmer || user.farmer || user.profile), pin: { text: T('PIN-himoya yoqilgan') }, quick: 'Batafsil', collapsed: true, detail: c }));
    });
    dashContent.replaceChildren(head, gcMount(slides, "E'lonlar karuseli"));
}

// ----- Haydovchi: Balans va moliya (yuklar va shahar ichi yetkazishlar bo'yicha tushum) -----
async function renderDriverFinance(user) {
    const rid = ++dashRenderId;
    const again = function () { renderDriverFinance(user); };
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    head.appendChild(sectionTitle('Balans va moliya', T("Hisobingizga tushgan va kafolat hisobida kutilayotgan yo'l haqi")));
    head.appendChild(refreshButton(again));
    dashContent.replaceChildren(head, skeleton('list'));
    let ships, local, cb;
    try {
        const all = await Promise.all([authed('GET', '/shipments/mine'), authed('GET', '/local/courier/mine').catch(function () { return []; }), cbFetch(5)]);
        ships = all[0]; local = all[1]; cb = all[2];
    } catch (err) { if (err.status === 401 || rid !== dashRenderId) return; return dashContent.replaceChildren(head, dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], again)); }
    if (rid !== dashRenderId) return;
    const fee = function (s) { return s.price ? Number(s.price.deliveryFee) || 0 : 0; };
    const paid = ships.filter(function (s) { return s.paymentStatus === 'RELEASED' && s.status === 'DELIVERED'; });
    const held = ships.filter(function (s) { return s.paymentStatus === 'HELD' && s.status !== 'CANCELLED'; });
    const sum = function (a, f) { return a.reduce(function (t, x) { return t + f(x); }, 0); };
    const lDone = local.filter(function (o) { return o.status === 'COMPLETED'; }), lWay = local.filter(function (o) { return o.status === 'DELIVERING'; });
    const earned = sum(paid, fee) + sum(lDone, function (o) { return o.courierFee || 0; });
    const pending = sum(held, fee) + sum(lWay, function (o) { return o.courierFee || 0; });
    const stats = el('div', 'grid grid-cols-1 sm:grid-cols-3 gap-4');
    stats.appendChild(statCard('fa-circle-check', "Hisobga tushgan", bdMoney(earned), 'text-emerald-400'));
    stats.appendChild(statCard('fa-shield-halved', "Kafolat hisobida kutilmoqda", bdMoney(pending), 'text-blue-400'));
    stats.appendChild(statCard('fa-coins', 'Keshbek balansi', bdMoney(cb ? cb.balance : 0), 'text-amber-300'));
    const rows = paid.map(function (s) { return { at: s.deliveredAt, title: s.cargoName + ' · ' + s.origin.region + ' → ' + s.destination.region, amount: fee(s), kind: T('Yuk tashish') }; })
        .concat(lDone.map(function (o) { return { at: o.deliveredAt, title: o.productName, amount: o.courierFee || 0, kind: T('Shahar ichi') }; }))
        .sort(function (a, b) { return new Date(b.at) - new Date(a.at); }).slice(0, 15);
    const nodes = [head, stats, sectionTitle("So'nggi tushumlar", T("Yetkazilgan va to'lov yopilgan yuklar"))];
    if (!rows.length) nodes.push(emptyState({ art: 'payments', compact: true, title: "Hali tushum yo'q", text: "Birinchi yukni yetkazganingizdan keyin yo'l haqi shu yerda ko'rinadi.", cta: { label: 'Mavjud yuklar', icon: 'fa-boxes-packing', fn: function () { selectDashTab('loads'); } } }));
    else nodes.push(admTable([
        ['Sana', function (r) { return r.at ? formatDateTime(r.at) : '—'; }],
        ['Tur', function (r) { return r.kind; }],
        ['Yuk', function (r) { return r.title; }],
        ["Yo'l haqi", function (r) { return el('b', 'text-emerald-300 whitespace-nowrap', bdMoney(r.amount)); }]
    ], rows, ''));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- To'lovlar (kafolatlangan to'lov / escrow) -----
const PAYMENT_STATUS = {
    PENDING:   { label: "To'lov kutilmoqda",                    short: 'Kutilmoqda', icon: 'fa-hourglass-half', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
    PAYMENT_REVIEW:   { label: "To'lov ko'rib chiqilmoqda", short: "Ko'rib chiqilmoqda", icon: 'fa-hourglass-half', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
    PAYMENT_REJECTED: { label: "To'lov tasdiqlanmadi",      short: 'Rad etildi',         icon: 'fa-circle-xmark',   cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
    HELD:      { label: "Mablag' xavfsiz saqlanmoqda (Escrow)", short: 'Escrow',     icon: 'fa-shield-halved',  cls: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
    RELEASED:  { label: "To'landi",                             short: "To'landi",   icon: 'fa-circle-check',   cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
    REFUNDED:  { label: 'Xaridorga qaytarilgan',                short: 'Qaytarilgan', icon: 'fa-rotate-left',   cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
    CANCELLED: { label: 'Bekor qilingan',                       short: 'Bekor',      icon: 'fa-ban',            cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
};
const PAYMENT_EVENT_LABEL = {
    PENDING: "To'lov kutilmoqda", PAYMENT_REVIEW: "Chek yuborildi, administrator tekshirmoqda", PAYMENT_REJECTED: "To'lov tasdiqlanmadi", HELD: "Mablag' kafolat hisobiga o'tkazildi", RELEASED: "Mablag' fermerga o'tkazildi",
    REFUNDED: "Mablag' xaridorga qaytarildi", CANCELLED: "To'lanmagan buyurtma bekor qilindi"
};
const PAYMENT_ACTOR = { MARKET: 'Xaridor', FARMER: 'Fermer', ADMIN: 'Administrator', SYSTEM: 'Tizim' };
const PAYMENT_STEPS = [
    { key: 'PENDING',  label: "To'lov kutilmoqda",    icon: 'fa-hourglass-half' },
    { key: 'HELD',     label: "Kafolat hisobida saqlanmoqda", icon: 'fa-shield-halved' },
    { key: 'RELEASED', label: "To'landi",              icon: 'fa-circle-check' }
];
let dashPayFilter = 'ALL';
let dashPayList = [];
let payConfirm = null; // inline tasdiq kutilayotgan amal: { bookingId, kind }

function paymentPill(status, compact) {
    const m = PAYMENT_STATUS[status];
    const pill = el('span', 'inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border ' + m.cls);
    pill.appendChild(el('i', 'fa-solid ' + m.icon));
    pill.appendChild(el('span', '', compact ? "To'lov: " + m.short : m.label));
    return pill;
}

function paymentStepper(p) {
    const idx = Math.max(0, PAYMENT_STEPS.findIndex(function (x) { return x.key === p.status; }));
    const wrap = el('div', 'relative grid grid-cols-3 gap-1');
    wrap.appendChild(el('div', 'absolute top-[18px] left-[16.6%] right-[16.6%] h-0.5 bg-white/10'));
    const bar = el('div', 'absolute top-[18px] left-[16.6%] h-0.5 bg-emerald-400 transition-all duration-1000');
    bar.style.width = 'calc(66.8% * ' + (idx / 2) + ')';
    wrap.appendChild(bar);
    PAYMENT_STEPS.forEach(function (st, i) {
        const reached = i <= idx;
        const current = i === idx && p.status !== 'RELEASED';
        const done = reached && !current;
        const col = el('div', 'relative flex flex-col items-center text-center gap-1');
        const circle = el('div', 'w-9 h-9 rounded-full flex items-center justify-center text-sm border-2 z-10 ' + (done
            ? 'bg-emerald-500 border-emerald-500 text-slate-950'
            : current ? 'bg-slate-900 border-blue-400 text-blue-300 ring-4 ring-blue-500/20' + (p.status === 'HELD' ? '' : ' animate-pulse')
            : 'bg-slate-900 border-white/15 text-slate-500'));
        circle.appendChild(el('i', 'fa-solid ' + (done ? 'fa-check' : st.icon)));
        col.appendChild(circle);
        col.appendChild(el('div', 'text-[10px] sm:text-xs font-bold leading-tight ' + (reached ? 'text-white' : 'text-slate-500'), st.label));
        const when = st.key === 'HELD' ? p.heldAt : st.key === 'RELEASED' ? p.releasedAt : p.createdAt;
        if (reached && when) col.appendChild(el('div', 'text-[10px] text-slate-400', formatDateTime(when)));
        wrap.appendChild(col);
    });
    return wrap;
}

// Bron kartalaridagi qisqa to'lov holati va (xaridor uchun) "To'lash" tugmasi
function paymentStrip(b, side) {
    const pay = b.payment;
    const strip = el('div', 'rounded-xl bg-slate-950/50 border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3');
    const left = el('div', 'space-y-1.5 min-w-0');
    left.appendChild(paymentPill(pay.status, false));
    if (pay.status === 'PENDING') {
        left.appendChild(el('p', 'text-[11px] text-slate-400', side === 'market'
            ? "Yuk faqat to'lov kafolat hisobiga o'tgandan keyin yo'lga chiqadi."
            : "Xaridor to'lovini kutmoqda. To'lov kafolatlangach yuk haydovchiga ochiladi."));
    } else if (pay.status === 'PAYMENT_REVIEW') {
        left.appendChild(el('p', 'text-[11px] text-slate-400', T("Chekingiz qabul qilindi! Adminlar tekshirib, tez orada tasdiqlashadi.")));
    } else if (pay.status === 'PAYMENT_REJECTED') {
        left.appendChild(el('p', 'text-[11px] text-rose-300', T("To'lov tasdiqlanmadi, iltimos chekni qayta tekshirib yuboring")));
    } else if (pay.status === 'HELD') {
        left.appendChild(el('p', 'text-[11px] text-slate-400', side === 'farmer'
            ? "Pul kafolatlangan: yukni xotirjam yuklashingiz mumkin. Yetkazilgach hisobingizga o'tadi."
            : "Mablag' yetkazib berilguncha xavfsiz saqlanadi."));
    }
    strip.appendChild(left);
    if (side === 'market' && (pay.status === 'PENDING' || pay.status === 'PAYMENT_REJECTED') && b.status === 'APPROVED') {
        const payBtn = el('button', 'shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-extrabold transition active:scale-95 shadow-lg shadow-emerald-500/25');
        payBtn.type = 'button';
        payBtn.appendChild(el('i', 'fa-solid fa-wallet'));
        payBtn.appendChild(el('span', '', "To'lash"));
        payBtn.addEventListener('click', function () {
            startPayment({ bookingId: b.id, amount: pay.amount, total: pay.totalPrice, serviceFee: pay.serviceFee, currency: pay.currency, provider: pay.provider, advancePercent: pay.advancePercent, productName: b.product.name });
        });
        strip.appendChild(payBtn);
    }
    return strip;
}

// ----- To'lov oynasi (xaridor) -----
const paymentModal = document.getElementById('payment-modal');
const paymentAlert = document.getElementById('payment-alert');
let paymentInfo = null;

let paymentCb = null; // keshbek katakchasi (bo'lsa)
function paymentRefresh(info, useCb, usable) {
    const total = Number(info.total || info.amount);
    const pay = info.advancePercent ? Math.round(total * info.advancePercent) / 100 : total - (useCb ? usable : 0); // Pre-Harvest: faqat avans
    const cur = info.currency === 'UZS' ? "so'm" : info.currency;
    const rows = [el('div', 'font-extrabold text-white text-lg', info.productName)];
    if (useCb) {
        rows.push(el('div', 'text-sm text-slate-400 line-through', formatNumber(total) + ' ' + cur));
        rows.push(el('div', 'text-xs font-bold text-amber-300', '🪙 − ' + formatNumber(usable) + ' ' + cur + ' (' + T('keshbek') + ')'));
    }
    rows.push(el('div', 'text-3xl font-black text-emerald-400', formatNumber(pay) + ' ' + cur));
    if (typeof pbEscrowIndicator === 'function') rows.push(pbEscrowIndicator(pay)); // Kafolatli to'lov 20/80 indikatori
    document.getElementById('payment-summary').replaceChildren.apply(document.getElementById('payment-summary'), rows);
    document.getElementById('payment-submit').querySelector('span').innerText = "To'lash — " + formatNumber(pay) + " so'm";
}

function openPaymentModal(info) {
    paymentInfo = info;
    paymentCb = null;
    hideAuthAlert(paymentAlert);
    const old = document.getElementById('payment-cb');
    if (old) old.remove();
    paymentRefresh(info, false, 0);
    document.getElementById('payment-test-note').classList.toggle('hidden', info.provider !== 'simulated');
    paymentModal.classList.add('open');
    syncScrollLock();
    // Keshbek balansi bo'lsa: «Keshbek balansidan foydalanish» katakchasi (platforma xizmat haqini qoplaydi)
    cbFetch(1).then(function (cb) {
        if (paymentInfo !== info || !cb) return;
        const box = cbCheckbox(cb, Number(info.serviceFee || 0), function (checked, usable) { paymentRefresh(info, checked, usable); });
        if (!box) return;
        paymentCb = box;
        box.node.id = 'payment-cb'; box.node.classList.add('mb-4');
        document.getElementById('payment-alert').before(box.node);
    });
}

/** To'lovni boshlash: server «chek orqali qo'lda to'lov» rejimida bo'lsa chek oynasi, aks holda oddiy to'lov oynasi */
function startPayment(info) {
    if (window.ManualPay) window.ManualPay.configure({ apiBase: API_URL, getToken: function () { return storageGet(TOKEN_KEY); }, t: window.T });
    const manual = window.ManualPay ? window.ManualPay.load(info.bookingId, { onDone: function () { if (dashboardView.classList.contains('open')) selectDashTab(dashTab); } }) : Promise.resolve(null);
    manual.then(function (form) {
        if (!form) return openPaymentModal(info);
        const host = document.getElementById('manual-pay-body');
        host.replaceChildren(form);
        document.getElementById('manual-pay-modal').classList.add('open');
        syncScrollLock();
    }).catch(function (err) { showToast(err && err.message ? err.message : "Xatolik yuz berdi", 4500, 'error'); });
}
function closeManualPayModal() {
    document.getElementById('manual-pay-modal').classList.remove('open');
    syncScrollLock();
}

function closePaymentModal() {
    paymentModal.classList.remove('open');
    syncScrollLock();
}

document.getElementById('payment-submit').addEventListener('click', async function () {
    if (!paymentInfo) return;
    const btn = this;
    hideAuthAlert(paymentAlert);
    btn.disabled = true;
    try {
        await authed('POST', '/payments/init', { bookingId: paymentInfo.bookingId, useCashback: !!(paymentCb && paymentCb.checked()) });
        closePaymentModal();
        showSuccessCheck("To'lov Kafolat hisobiga o'tdi", "Mablag' xavfsiz saqlanmoqda");
        showToast("Mablag' kafolat hisobiga o'tkazildi va xavfsiz saqlanmoqda. Yuk yetkazilgach fermerga o'tadi.", 5000);
        if (dashboardView.classList.contains('open')) selectDashTab(dashTab);
    } catch (err) {
        if (err.status !== 401) showAuthAlert(err.messages, 'error', paymentAlert);
    } finally {
        btn.disabled = false;
    }
});

const PAYMENT_DONE_MSG = {
    release_FARMER: "Mablag' hisobingizga o'tkazildi.",
    release_MARKET: "Qabul tasdiqlandi. Mablag' fermerga o'tkazildi. Rahmat!",
    release_ADMIN: "Mablag' fermerga o'tkazildi.",
    refund_PENDING: "To'lanmagan buyurtma bekor qilindi. Miqdor e'longa qaytarildi.",
    refund_HELD: "Buyurtma bekor qilindi, mablag' xaridorga qaytarildi."
};

async function paymentAction(kind, p, viewer, button) {
    button.disabled = true;
    try {
        await authed('POST', '/payments/' + kind, { bookingId: p.bookingId });
        payConfirm = null;
        showToast(PAYMENT_DONE_MSG[kind === 'release' ? 'release_' + viewer : 'refund_' + p.status], 4500);
    } catch (err) {
        if (err.status === 401) return;
        payConfirm = null;
        showToast(err.messages[0], 5000);
    }
    selectDashTab(dashTab);
}

function buildPaymentCard(p, viewer) {
    const card = el('div', 'glass rounded-2xl border border-white/10 hover:border-emerald-500/40 transition p-5 space-y-4');

    const top = el('div', 'flex items-start justify-between gap-3');
    const title = el('div', 'min-w-0');
    title.appendChild(el('h4', 'font-extrabold text-white text-lg truncate', p.order.productName));
    if (p.source === 'WAREHOUSE') {
        const wb = el('span', 'inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border border-teal-500/30 bg-teal-500/10 text-teal-300 mb-1');
        wb.appendChild(el('i', 'fa-solid fa-warehouse'));
        wb.appendChild(el('span', '', 'Omborxona buyurtmasi'));
        title.appendChild(wb);
    }
    title.appendChild(el('p', 'text-xs text-slate-400 font-semibold uppercase tracking-wider', p.order.category + ' · ' + formatNumber(p.order.quantityKg) + ' kg × ' + formatNumber(p.order.pricePerKg) + " so'm"));
    top.appendChild(title);
    const money = el('div', 'text-right shrink-0');
    // Rolga mos asosiy summa: fermer — o'z ulushi (mahsulot), market — jami to'lov
    money.appendChild(el('div', 'text-xl font-black text-emerald-400', viewer === 'farmer' ? bdMoney(p.productPrice - (p.feeAmount ? Number(p.feeAmount) : 0)) : bdMoney(p.totalPrice)));
    money.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-slate-500 font-bold', viewer === 'farmer' ? 'Sizning ulushingiz' : "Jami to'lov"));
    if (p.source === 'WAREHOUSE' && p.farmerAmount != null) {
        money.appendChild(el('div', 'text-[11px] text-slate-400 font-semibold', "Fermerga: " + moneyExact(p.farmerAmount)));
        money.appendChild(el('div', 'text-[11px] text-slate-500', "Xizmat haqi: " + moneyExact(p.feeAmount)));
    }
    top.appendChild(money);
    card.appendChild(top);
    card.appendChild(bdChips(p.breakdown, viewer === 'farmer' ? 'FARMER' : 'MARKET', function () { openPaymentDetail(p, viewer === 'farmer' ? 'FARMER' : 'MARKET'); }));

    const party = viewer === 'farmer' ? p.market : p.farmer;
    const line = el('div', 'flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-300');
    const who = el('span', 'flex items-center gap-2');
    who.appendChild(el('i', 'fa-solid text-emerald-400 text-xs ' + (viewer === 'farmer' ? 'fa-store' : 'fa-tractor')));
    who.appendChild(document.createTextNode((viewer === 'farmer' ? 'Xaridor: ' : 'Fermer: ') + party.name + ' · ' + party.region));
    line.appendChild(who);
    card.appendChild(line);

    if (p.status === 'REFUNDED' || p.status === 'CANCELLED') {
        const banner = el('div', 'rounded-xl border px-4 py-3 flex items-center gap-3 ' + PAYMENT_STATUS[p.status].cls);
        banner.appendChild(el('i', 'fa-solid text-lg ' + PAYMENT_STATUS[p.status].icon));
        const txt = el('div', 'min-w-0');
        txt.appendChild(el('div', 'text-sm font-extrabold', PAYMENT_STATUS[p.status].label));
        txt.appendChild(el('div', 'text-xs opacity-80', p.status === 'REFUNDED'
            ? (p.refundedAt ? formatDateTime(p.refundedAt) + " da mablag' xaridorga qaytarilgan" : "Mablag' xaridorga qaytarilgan")
            : "Pul harakati bo'lmagan: to'lov amalga oshirilmagan"));
        banner.appendChild(txt);
        card.appendChild(banner);
    } else {
        if (p.status === 'PAYMENT_REVIEW' || p.status === 'PAYMENT_REJECTED') card.appendChild(paymentPill(p.status, false));
        card.appendChild(paymentStepper(p));
    }

    if (p.shipmentStatus) {
        const ship = el('div', 'flex items-center gap-2 text-xs text-slate-400');
        ship.appendChild(el('i', 'fa-solid fa-truck-fast text-emerald-400'));
        ship.appendChild(document.createTextNode('Yuk holati: '));
        (function () { const sm = SHIPMENT_STATUS[p.shipmentStatus] || (typeof LOCAL_STATUS !== 'undefined' && LOCAL_STATUS[p.shipmentStatus]) || { cls: '', label: p.shipmentStatus }; ship.appendChild(el('span', 'font-bold px-2.5 py-0.5 rounded-full border ' + sm.cls, sm.label || sm.short)); })();
        card.appendChild(ship);
    }

    const a = p.actions;
    if (p.source === 'WAREHOUSE' && p.status === 'HELD') {
        const hint = el('p', 'text-[11px] text-slate-400 flex items-start gap-1.5');
        hint.appendChild(el('i', 'fa-solid fa-circle-info mt-0.5'));
        hint.appendChild(document.createTextNode("Ombor buyurtmasi: pul yuk yetkazilib, xaridor yoki dispetcher tasdiqlagach chiqariladi (\"Ombor buyurtmalari\" bo'limida)."));
        card.appendChild(hint);
    }
    // Nega hozir chiqarib bo'lmaydi: tushuntirish (masalan, xaridor tasdiqlashi uchun kutish muddati)
    if (p.status === 'HELD' && !a.canRelease && a.releaseBlockedReason) {
        const hint = el('p', 'text-[11px] text-slate-500 flex items-start gap-1.5');
        hint.appendChild(el('i', 'fa-solid fa-circle-info mt-0.5'));
        hint.appendChild(document.createTextNode(a.releaseBlockedReason));
        card.appendChild(hint);
    }

    const confirming = payConfirm && payConfirm.bookingId === p.bookingId ? payConfirm.kind : null;
    const actions = el('div', 'flex flex-wrap gap-2');
    const btn = function (icon, label, cls, onClick) {
        const b = el('button', 'flex-1 min-w-[10rem] flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-extrabold border transition disabled:opacity-50 ' + cls);
        b.type = 'button';
        b.appendChild(el('i', 'fa-solid ' + icon));
        b.appendChild(el('span', '', label));
        b.addEventListener('click', function () { onClick(b); });
        return b;
    };
    if (confirming) {
        actions.appendChild(el('span', 'w-full text-xs font-semibold text-amber-300', confirming === 'release'
            ? "Pulni fermerga o'tkazishni tasdiqlaysizmi? Bu amalni qaytarib bo'lmaydi."
            : (p.status === 'HELD' ? "Buyurtmani bekor qilib, pulni qaytarishni tasdiqlaysizmi?" : "To'lanmagan buyurtmani bekor qilishni tasdiqlaysizmi?")));
        actions.appendChild(btn('fa-check', 'Ha, tasdiqlayman', 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25', function (b) { paymentAction(confirming, p, viewer === 'farmer' ? 'FARMER' : 'MARKET', b); }));
        actions.appendChild(btn('fa-xmark', "Yo'q", 'border-white/15 text-slate-300 hover:bg-white/10', function () { payConfirm = null; renderPaymentsView(currentUser()); }));
    } else {
        if (a.canPay) actions.appendChild(btn('fa-wallet', "To'lash", 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25', function () {
            startPayment({ bookingId: p.bookingId, amount: p.amount, total: p.totalPrice, serviceFee: p.serviceFee, currency: p.currency, provider: p.provider, productName: p.order.productName });
        }));
        if (a.canRelease) actions.appendChild(btn('fa-hand-holding-dollar', viewer === 'market' ? "Yuk qabul qilindi: pulni o'tkazish" : 'Pulni olish', 'bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg shadow-emerald-500/25', function () {
            payConfirm = { bookingId: p.bookingId, kind: 'release' }; renderPaymentsView(currentUser());
        }));
        if (a.canRefund) actions.appendChild(btn('fa-rotate-left', p.status === 'PENDING' ? 'Buyurtmani bekor qilish' : (viewer === 'market' ? 'Bekor qilib pulni qaytarish' : 'Pulni qaytarish'), 'border-rose-500/40 text-rose-400 hover:bg-rose-500/10', function () {
            payConfirm = { bookingId: p.bookingId, kind: 'refund' }; renderPaymentsView(currentUser());
        }));
    }
    if (actions.childNodes.length) card.appendChild(actions);

    // Tranzaksiyalar tarixi
    const details = el('details', 'group rounded-xl bg-slate-950/40 border border-white/5');
    const summary = el('summary', 'cursor-pointer select-none px-4 py-2.5 text-xs font-bold text-slate-300 flex items-center justify-between');
    summary.appendChild(el('span', '', 'Tranzaksiyalar tarixi (' + p.events.length + ')'));
    summary.appendChild(el('i', 'fa-solid fa-chevron-down text-[10px] transition group-open:rotate-180'));
    details.appendChild(summary);
    const list = el('ol', 'px-4 pb-3 pt-1 space-y-2.5 border-t border-white/5');
    p.events.forEach(function (e) {
        const row = el('li', 'flex items-start gap-3 text-xs');
        row.appendChild(el('span', 'mt-1 w-2 h-2 rounded-full shrink-0 ' + (e.status === 'RELEASED' ? 'bg-emerald-400' : e.status === 'HELD' ? 'bg-blue-400' : e.status === 'PENDING' ? 'bg-amber-400' : 'bg-rose-400')));
        const txt = el('div', 'min-w-0');
        txt.appendChild(el('div', 'font-bold text-slate-200', PAYMENT_EVENT_LABEL[e.status]));
        txt.appendChild(el('div', 'text-slate-500', formatDateTime(e.createdAt) + ' · ' + (PAYMENT_ACTOR[e.actor] || e.actor || '')));
        if (e.note) txt.appendChild(el('div', 'text-slate-400 break-words', e.note));
        row.appendChild(txt);
        list.appendChild(row);
    });
    details.appendChild(list);
    card.appendChild(details);
    return card;
}

async function renderDashPayments(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', "To'lovlar yuklanmoqda..."));
    try {
        dashPayList = await authed('GET', '/payments');
    } catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashPayments(user); }));
    }
    if (rid !== dashRenderId) return;
    payConfirm = null;
    renderPaymentsView(user);
}

// Ro'yxatni qayta chizadi (so'rovsiz): filtr va inline tasdiq almashganda
function renderPaymentsView(user) {
    if (!user || dashTab !== 'payments') return;
    const viewer = user.role === 'FARMER' ? 'farmer' : 'market';
    const list = dashPayList;
    const sum = function (st) {
        return list.filter(function (p) { return p.status === st; }).reduce(function (s, p) { return s + Number(p.amount); }, 0);
    };
    setTabBadge('payments', viewer === 'market' ? list.filter(function (p) { return p.actions.canPay; }).length : 0);

    const nodes = [];
    const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    head.appendChild(el('h2', 'text-2xl font-extrabold text-white', "To'lovlar"));
    head.appendChild(refreshButton(function () { renderDashPayments(user); }));
    nodes.push(head);
    if (viewer === 'market') nodes.push(marketReportBar());

    const info = el('div', 'rounded-2xl bg-blue-500/10 border border-blue-500/25 px-4 py-3 flex items-start gap-3 text-sm text-blue-200');
    info.appendChild(el('i', 'fa-solid fa-shield-halved mt-0.5 text-blue-300'));
    info.appendChild(el('span', '', "Kafolatlangan to'lov: xaridor to'lagan mablag' yuk yetkazib berilguncha platformada xavfsiz saqlanadi va tasdiqlangach fermerga o'tadi." +
        (list.some(function (p) { return p.provider === 'simulated'; }) ? " Test rejimi: haqiqiy pul harakati yo'q." : '')));
    nodes.push(info);

    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
    stats.appendChild(statCard('fa-hourglass-half', viewer === 'market' ? "To'lanishi kerak" : "To'lov kutilmoqda", formatNumber(sum('PENDING') + sum('PAYMENT_REVIEW') + sum('PAYMENT_REJECTED')) + " so'm", 'text-amber-400'));
    stats.appendChild(statCard('fa-shield-halved', viewer === 'market' ? "Kafolat hisobida" : "Kafolat hisobida (kafolatlangan)", formatNumber(sum('HELD')) + " so'm", 'text-blue-400'));
    stats.appendChild(statCard('fa-circle-check', viewer === 'market' ? "To'langan" : 'Qabul qilingan', formatNumber(sum('RELEASED')) + " so'm", 'text-emerald-400'));
    stats.appendChild(statCard('fa-rotate-left', 'Qaytarilgan', formatNumber(sum('REFUNDED')) + " so'm", 'text-rose-400'));
    nodes.push(stats);

    const chips = el('div', 'flex flex-wrap gap-2');
    const groups = { ALL: null, PENDING: ['PENDING', 'PAYMENT_REVIEW', 'PAYMENT_REJECTED'], HELD: ['HELD'], RELEASED: ['RELEASED'], CLOSED: ['REFUNDED', 'CANCELLED'] };
    [['ALL', 'Hammasi'], ['PENDING', 'Kutilmoqda'], ['HELD', "Kafolat hisobida"], ['RELEASED', "To'langan"], ['CLOSED', 'Qaytarilgan / bekor']].forEach(function (f) {
        const n = groups[f[0]] ? list.filter(function (p) { return groups[f[0]].indexOf(p.status) !== -1; }).length : list.length;
        const c = el('button', 'mp-chip px-4 py-1.5 rounded-full border border-white/15 text-xs font-bold text-slate-300 transition hover:border-emerald-500/50' + (dashPayFilter === f[0] ? ' active' : ''), f[1] + ' (' + n + ')');
        c.type = 'button';
        c.addEventListener('click', function () { dashPayFilter = f[0]; payConfirm = null; renderPaymentsView(user); });
        chips.appendChild(c);
    });
    nodes.push(chips);

    const items = groups[dashPayFilter] ? list.filter(function (p) { return groups[dashPayFilter].indexOf(p.status) !== -1; }) : list;
    if (items.length) items.forEach(function (p) { nodes.push(buildPaymentCard(p, viewer)); });
    else nodes.push(list.length
        ? emptyState({ art: 'search', compact: true, title: "Bu holatdagi to'lovlar yo'q", text: "Boshqa holatni tanlab ko'ring." })
        : viewer === 'farmer'
            ? emptyState({ art: 'payments', title: "Hali to'lovlar yo'q", text: "Bron tasdiqlanganda to'lov avtomatik yaratiladi va Kafolat hisobida xavfsiz saqlanadi.", cta: { label: "Kelgan bronlarni ko'rish", icon: 'fa-inbox', fn: function () { selectDashTab('bookings'); } }, secondary: { label: "E'lon qo'shish", icon: 'fa-plus', fn: function () { openProductModal(); } } })
            : emptyState({ art: 'payments', title: "Hali to'lovlar yo'q", text: "Bron tasdiqlanganda to'lov avtomatik yaratiladi va Kafolat hisobida xavfsiz saqlanadi.", cta: { label: "Katalogga o'tish", icon: 'fa-store', fn: goCatalog } }));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Profil -----
const PROFILE_FIELDS = {
    FARMER: { key: 'farmer', fields: [['farmName', "Xo'jalik nomi", 'text', true], ['region', 'Viloyat', 'region', true], ['district', 'Tuman', 'text', true],
        ['address', 'Manzil (ixtiyoriy)', 'text', false], ['stir', 'STIR (ixtiyoriy)', 'stir', false], ['telegramUsername', 'Telegram username (ixtiyoriy)', 'tgname', false]] },
    DRIVER: { key: 'driver', fields: [['vehicleType', 'Transport turi', 'vehicle', true], ['plateNumber', 'Davlat raqami', 'plate', true],
        ['capacityKg', "Yuk sig'imi (kg)", 'number', true], ['region', 'Faoliyat viloyati', 'region', true], ['licenseNumber', 'Haydovchilik guvohnomasi (ixtiyoriy)', 'text', false], ['telegramUsername', 'Telegram username (ixtiyoriy)', 'tgname', false]] },
    CONSUMER: { key: 'consumer', fields: [['region', 'Viloyat', 'region', true], ['district', 'Tuman / shahar', 'text', true], ['address', 'Manzil (ixtiyoriy)', 'text', false], ['telegramUsername', 'Telegram username (ixtiyoriy)', 'tgname', false]] },
    MARKET: { key: 'market', fields: [['companyName', "Kompaniya / do'kon nomi", 'text', true], ['region', 'Viloyat', 'region', true],
        ['district', 'Tuman', 'text', true], ['address', 'Manzil (ixtiyoriy)', 'text', false], ['stir', 'STIR (ixtiyoriy)', 'stir', false], ['telegramUsername', 'Telegram username (ixtiyoriy)', 'tgname', false]] }
};

async function renderDashProfile() {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Profil yuklanmoqda...'));
    let u;
    try {
        u = await authed('GET', '/profile');
    } catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], renderDashProfile));
    }
    if (rid !== dashRenderId) return;
    saveUser(u);
    dashContent.replaceChildren(buildAvatarCard(u), buildProfileForm(u), buildSoundCard(), buildTelegramCard(), buildPasswordForm());
}

function buildAvatarRow(u) {
    const card = el('div', 'glass rounded-3xl border border-white/10 p-6 flex flex-col sm:flex-row items-center gap-6');
    const av = el('div', 'w-28 h-28 rounded-3xl overflow-hidden bg-emerald-500/15 border-2 border-emerald-500/40 text-emerald-300 text-3xl font-black flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/10');
    av.appendChild(avatarNode(u));
    card.appendChild(av);

    const info = el('div', 'flex-1 text-center sm:text-left space-y-1.5 min-w-0');
    info.appendChild(el('h2', 'text-2xl font-extrabold text-white truncate', u.fullName));
    const role = el('div', 'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider');
    role.appendChild(el('i', 'fa-solid ' + (ROLE_META[u.role] || {}).icon));
    role.appendChild(el('span', '', (ROLE_META[u.role] || {}).label));
    info.appendChild(role);
    info.appendChild(el('p', 'text-sm text-slate-400', u.phone));
    if (u.proUntil && new Date(u.proUntil) > new Date()) {
        const pro = el('div', 'inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300');
        pro.dataset.pro = '1';
        pro.appendChild(el('i', 'fa-solid fa-crown'));
        pro.appendChild(el('span', '', 'PRO · ' + formatDateTime(u.proUntil).slice(0, 10)));
        info.appendChild(pro);
    }
    if (u.penaltyPoints > 0) {
        const pen = el('div', 'inline-flex items-center gap-1.5 text-xs font-bold text-rose-300');
        pen.appendChild(el('i', 'fa-solid fa-star text-rose-500'));
        pen.appendChild(el('span', '', T('Qizil yulduzcha: {0}/5', u.penaltyPoints)));
        pen.dataset.ownPenalty = String(u.penaltyPoints);
        info.appendChild(pen);
    }
    card.appendChild(info);

    const actions = el('div', 'flex flex-col gap-2 w-full sm:w-auto');
    const input = el('input', 'hidden');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.addEventListener('change', function () { if (input.files[0]) uploadAvatar(input.files[0]); });
    actions.appendChild(input);
    actions.appendChild(actionBtn('fa-camera', u.avatarUrl ? "Rasmni o'zgartirish" : 'Rasm yuklash', true, function () { input.click(); }));
    if (u.avatarUrl) actions.appendChild(actionBtn('fa-trash', "Rasmni o'chirish", false, removeAvatar));
    actions.appendChild(el('p', 'text-[11px] text-slate-500 text-center', 'JPG, PNG yoki WEBP, 2 MB gacha'));
    card.appendChild(actions);
    return card;
}

async function uploadAvatar(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return showToast('Faqat JPG, PNG yoki WEBP rasm yuklang.', 4000);
    if (file.size > 2 * 1024 * 1024) return showToast('Rasm hajmi 2 MB dan oshmasligi kerak.', 4000);
    const token = storageGet(TOKEN_KEY);
    if (!token) return handleSessionExpired(reopenDash);
    const fd = new FormData();
    fd.append('file', file);
    let res;
    try {
        res = await fetch(API_URL + '/profile/avatar', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
    } catch (e) {
        return showToast("Serverga ulanib bo'lmadi. Qayta urinib ko'ring.", 4000);
    }
    if (res.status === 401) return handleSessionExpired(reopenDash);
    let data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
        const msg = data && data.message ? (Array.isArray(data.message) ? data.message[0] : data.message) : "Rasmni yuklab bo'lmadi.";
        return showToast(res.status === 413 ? 'Rasm hajmi 2 MB dan oshmasligi kerak.' : msg, 4000);
    }
    saveUser(data);
    showToast('Profil rasmi yangilandi.');
    renderDashProfile();
}

async function removeAvatar() {
    try {
        saveUser(await authed('DELETE', '/profile/avatar'));
        showToast("Profil rasmi o'chirildi.");
        renderDashProfile();
    } catch (err) {
        if (err.status !== 401) showToast(err.messages[0], 4000);
    }
}

function buildProfileForm(u) {
    const cfg = PROFILE_FIELDS[u.role];
    if (!cfg) { // ombor xodimi: profil ma'lumotlari administrator tomonidan boshqariladi
        const info = el('div', 'glass rounded-3xl border border-white/10 p-6 space-y-2');
        info.appendChild(sectionTitle("Xodim ma'lumotlari"));
        info.appendChild(el('p', 'text-sm text-slate-300', u.fullName + ' · ' + u.phone));
        info.appendChild(el('p', 'text-xs text-slate-500', "Ombor xodimi akkaunti administrator tomonidan boshqariladi. Parolni quyidagi bo'limda o'zgartirishingiz mumkin."));
        return info;
    }
    const profile = u[cfg.key] || {};
    const form = el('form', 'glass rounded-3xl border border-white/10 p-6 space-y-5');
    form.noValidate = true;
    form.appendChild(sectionTitle('Shaxsiy va ' + (u.role === 'DRIVER' ? 'transport' : u.role === 'MARKET' ? 'kompaniya' : "xo'jalik") + " ma'lumotlari"));
    const alertBox = el('div', 'hidden', '');
    alertBox.setAttribute('role', 'alert');
    form.appendChild(alertBox);

    const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
    const inputs = {};
    const addField = function (name, label, type, value, readonly) {
        const wrap = el('div', type === 'text' && name === 'address' ? 'sm:col-span-2' : '');
        const lab = el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', label);
        lab.htmlFor = 'pf-' + name;
        wrap.appendChild(lab);
        let input;
        if (type === 'region' || type === 'vehicle') {
            input = el('select', 'auth-input');
            const list = type === 'region' ? REGIONS : VEHICLE_TYPES;
            const options = list.indexOf(value) === -1 && value ? [value].concat(list) : list;
            options.forEach(function (o) { input.appendChild(new Option(o, o)); });
            input.value = value || options[0];
        } else {
            input = el('input', 'auth-input' + (readonly ? ' opacity-60 cursor-not-allowed' : ''));
            input.type = type === 'number' ? 'number' : 'text';
            if (type === 'number') { input.min = '0'; input.step = '1'; }
            if (type === 'stir') { input.maxLength = 9; input.inputMode = 'numeric'; }
            if (type === 'tgname') { input.maxLength = 33; input.placeholder = '@username'; input.autocapitalize = 'none'; }
            if (type === 'plate') bindPlateMask(input);
            input.value = value === null || value === undefined ? '' : (type === 'number' ? Number(value) : value);
            if (readonly) { input.readOnly = true; input.tabIndex = -1; }
        }
        input.id = 'pf-' + name;
        inputs[name] = input;
        wrap.appendChild(input);
        if (readonly) wrap.appendChild(el('p', 'text-[11px] text-slate-500 mt-1.5', "Telefon raqam akkaunt identifikatori bo'lgani uchun o'zgartirilmaydi."));
        grid.appendChild(wrap);
    };
    addField('fullName', u.role === 'MARKET' ? "Mas'ul shaxs (ism va familiya)" : 'Ism va familiya', 'text', u.fullName, false);
    addField('phone', 'Telefon raqam', 'text', u.phone, true);
    cfg.fields.forEach(function (f) { addField(f[0], f[1], f[2], f[0] === 'telegramUsername' ? u.telegramUsername : profile[f[0]], false); });
    form.appendChild(grid);

    const submit = el('button', 'auth-submit w-full sm:w-auto sm:px-10 bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-extrabold py-3.5 rounded-2xl transition duration-200 shadow-xl shadow-emerald-500/30 flex items-center justify-center gap-2.5');
    submit.type = 'submit';
    submit.appendChild(el('i', 'fa-solid fa-floppy-disk'));
    submit.appendChild(el('span', '', "O'zgarishlarni saqlash"));
    form.appendChild(submit);

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAuthAlert(alertBox);
        const payload = { fullName: inputs.fullName.value.trim() };
        const errors = [];
        if (payload.fullName.length < 2) errors.push('Ism va familiyani kiriting.');
        cfg.fields.forEach(function (f) {
            const raw = inputs[f[0]].value.trim();
            if (f[3] && !raw) { errors.push(f[1] + ' bo\'sh bo\'lmasligi kerak.'); return; }
            if (f[2] === 'number') { payload[f[0]] = Number(raw); if (!(payload[f[0]] > 0)) errors.push(f[1] + " 0 dan katta bo'lishi kerak."); }
            else payload[f[0]] = raw;
            if (f[2] === 'tgname' && raw && !/^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(raw)) errors.push("Telegram username 5-32 belgi bo'lsin: lotin harflari, raqam va _.");
            if (f[2] === 'stir' && raw && !/^\d{9}$/.test(raw)) errors.push("STIR 9 ta raqamdan iborat bo'lishi kerak.");
            if (f[2] === 'plate' && !PLATE_RE.test(raw)) errors.push("Davlat raqamini to'g'ri kiriting: faqat KATTA lotin harflari va raqamlar (01A777AA yoki 70777AAA).");
        });
        if (errors.length) return showAuthAlert(errors, 'error', alertBox);

        setLoading(form, true);
        try {
            const updated = await authed('PATCH', '/profile', payload);
            saveUser(updated);
            showToast('Profil yangilandi.');
            renderDashProfile();
        } catch (err) {
            if (err.status !== 401) showAuthAlert(err.messages, 'error', alertBox);
        } finally {
            setLoading(form, false);
        }
    });
    return form;
}

// ----- Telegram bot: xabarnomalarni ulash / uzish -----
// Rolga qarab Telegram orqali keladigan hodisalar
const TG_EVENTS = {
    MARKET: ["Fermer qarshi taklif yuborganda yoki bronni rad etganda (tugmalar bilan javob)", "Yuk yo'lga chiqqanda va qabul PIN-kodingiz shakllanganda", "Yuk manzilga yetib kelganda"],
    FARMER: ["Yangi bron yoki narx taklifi tushganda (Tasdiqlash / Rad etish tugmalari bilan)", "Haydovchi yukni olish uchun yetib kelganda", "Yuk yo'lda va yetkazilganda"],
    DRIVER: ["Dispetcher sizga yuk biriktirganda (yuklash PIN-kodi bilan)", "Fermer e'loningizga to'g'ridan-to'g'ri yuk taklif qilganda"],
    DISPATCHER: ["Yangi shikoyat/spam tushganda (qaror tugmalari bilan)", "Foydalanuvchi 5.0 qizil yulduz bilan avtomatik BAN bo'lganda"],
    ADMIN: ["Yangi shikoyat/spam tushganda (qaror tugmalari bilan)", "Foydalanuvchi 5.0 qizil yulduz bilan avtomatik BAN bo'lganda"]
};
function buildTelegramCard() {
    const card = el('div', 'glass rounded-3xl border border-white/10 p-6 space-y-4');
    const head = el('div', 'flex items-center gap-3');
    head.appendChild(el('i', 'fa-brands fa-telegram text-3xl text-sky-400'));
    const ht = el('div', 'min-w-0');
    ht.appendChild(el('h3', 'text-lg font-extrabold text-white', 'Telegram xabarnomalar'));
    ht.appendChild(el('p', 'text-xs text-slate-400', "Bron, taklif, PIN-kod, to'lov va yuk holati haqidagi xabarlar Telegramga keladi."));
    head.appendChild(ht);
    card.appendChild(head);
    const body = el('div', 'space-y-3');
    body.appendChild(el('p', 'text-sm text-slate-400', 'Yuklanmoqda...'));
    card.appendChild(body);
    let timer = null;
    const stopPoll = function () { if (timer) { clearInterval(timer); timer = null; } };
    const btn = function (icon, label, cls, fn) {
        const b = el('button', 'flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-extrabold border transition disabled:opacity-60 ' + cls);
        b.type = 'button';
        b.appendChild(el('i', 'fa-solid ' + icon));
        b.appendChild(el('span', '', label));
        b.addEventListener('click', function () { b.disabled = true; Promise.resolve(fn()).finally(function () { b.disabled = false; }); });
        return b;
    };
    const load = async function () {
        let st;
        try { st = await authed('GET', '/profile/telegram'); }
        catch (err) { if (err.status !== 401) body.replaceChildren(el('p', 'text-sm text-rose-300', err.messages[0])); return; }
        if (!card.isConnected) return;
        paint(st);
    };
    const paint = function (st) {
        stopPoll();
        const nodes = [];
        if (st.linked) {
            const ok = el('div', 'flex flex-wrap items-center gap-3');
            const badge = el('span', 'inline-flex items-center gap-2 text-sm font-extrabold px-4 py-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 text-emerald-300');
            badge.appendChild(el('i', 'fa-solid fa-circle-check'));
            badge.appendChild(el('span', '', 'Telegram ulandi ✅'));
            badge.dataset.tgLinked = '1';
            ok.appendChild(badge);
            if (st.botUsername) { const bl = el('a', 'text-xs font-bold text-sky-300 underline', '@' + st.botUsername); bl.href = 'https://t.me/' + st.botUsername; bl.target = '_blank'; bl.rel = 'noopener noreferrer'; ok.appendChild(bl); }
            if (st.linkedAt) ok.appendChild(el('span', 'text-xs text-slate-500', formatDateTime(st.linkedAt)));
            nodes.push(ok);
            // Shu rol uchun keladigan xabarnomalar ro'yxati
            const evs = TG_EVENTS[(currentUser() || {}).role] || [];
            if (evs.length) {
                const ul = el('ul', 'text-xs text-slate-300 space-y-1');
                evs.forEach(function (t) { ul.appendChild(el('li', '', '🔔 ' + T(t))); });
                nodes.push(el('p', 'text-[11px] font-bold uppercase tracking-wider text-slate-400', T('Sizga keladigan xabarnomalar')));
                nodes.push(ul);
            }
            nodes.push(btn('fa-link-slash', 'Uzish (Unlink)', 'border-rose-500/40 text-rose-300 hover:bg-rose-500/10', async function () {
                if (!window.confirm(T('Telegramni uzasizmi? Xabarnomalar kelmay qoladi.'))) return;
                try { paint(await authed('DELETE', '/profile/telegram')); showToast('Telegram uzildi.', 3000); }
                catch (err) { if (err.status !== 401) showToast(err.messages[0], 5000); }
            }));
        } else if (!st.enabled) {
            nodes.push(el('p', 'text-sm text-amber-300', 'Telegram bot hozircha sozlanmagan. Keyinroq urinib ko\'ring.'));
        } else {
            nodes.push(el('p', 'text-sm text-slate-300', "Botni ulash uchun tugmani bosing, Telegramda ochilgan chatda \"Start\" tugmasini bosing."));
            nodes.push(btn('fa-paper-plane', 'Telegram botni ulash', 'bg-sky-500 border-sky-500 text-white hover:bg-sky-400 shadow-lg shadow-sky-500/25', async function () {
                let link;
                try { link = await authed('POST', '/profile/telegram/link'); }
                catch (err) { if (err.status !== 401) showToast(err.raw || err.messages[0], 5000); return; }
                const opened = window.open(link.url, '_blank', 'noopener');
                const info = el('div', 'rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-100 space-y-1.5');
                info.appendChild(el('p', '', opened ? "Telegram ochildi. Botda \"Start\" tugmasini bosing, ulanish avtomatik aniqlanadi." : "Telegramni ochish uchun quyidagi havolani bosing:"));
                const a = el('a', 'inline-block font-bold underline break-all', link.url);
                a.href = link.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
                info.appendChild(a);
                info.appendChild(el('p', 'text-xs text-sky-200/70', "Havola " + Math.round((new Date(link.expiresAt) - Date.now()) / 60000) + " daqiqa amal qiladi va bir marta ishlaydi."));
                body.appendChild(info);
                const until = new Date(link.expiresAt).getTime();
                stopPoll();
                timer = setInterval(async function () {
                    if (!card.isConnected || Date.now() > until) return stopPoll();
                    try {
                        const cur = await authed('GET', '/profile/telegram');
                        if (cur.linked && card.isConnected) { paint(cur); showToast('Telegram muvaffaqiyatli ulandi!', 3500); }
                    } catch (e) {}
                }, 3000);
            }));
        }
        body.replaceChildren.apply(body, nodes);
    };
    load();
    return card;
}

function buildPasswordForm() {
    const form = el('form', 'glass rounded-3xl border border-white/10 p-6 space-y-5');
    form.noValidate = true;
    form.setAttribute('autocomplete', 'off');
    form.appendChild(sectionTitle("Parolni o'zgartirish", "Xavfsizlik uchun joriy parolingizni kiriting. O'zgartirgach, boshqa qurilmalardagi sessiyalar yopiladi."));
    const alertBox = el('div', 'hidden', '');
    alertBox.setAttribute('role', 'alert');
    form.appendChild(alertBox);

    const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4');
    const inputs = {};
    const addPw = function (name, label, autocomplete, span) {
        const wrap = el('div', span ? 'sm:col-span-2' : '');
        const lab = el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', label);
        lab.htmlFor = 'cp-' + name;
        wrap.appendChild(lab);
        const input = el('input', 'auth-input');
        input.type = 'password';
        input.id = 'cp-' + name;
        input.autocomplete = autocomplete;
        input.maxLength = 72;
        wrap.appendChild(input);
        attachPasswordToggle(input);
        inputs[name] = input;
        grid.appendChild(wrap);
        return wrap;
    };
    addPw('current', 'Joriy parol', 'current-password', true);
    const newWrap = addPw('next', 'Yangi parol', 'new-password', false);
    addPw('confirm', 'Yangi parolni takrorlang', 'new-password', false);
    const rules = el('ul', 'space-y-1 mt-2');
    newWrap.appendChild(rules);
    buildPasswordRules(inputs.next, rules);
    form.appendChild(grid);

    const submit = el('button', 'auth-submit w-full sm:w-auto sm:px-10 bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-extrabold py-3.5 rounded-2xl transition duration-200 shadow-xl shadow-emerald-500/30 flex items-center justify-center gap-2.5');
    submit.type = 'submit';
    submit.appendChild(el('i', 'fa-solid fa-key'));
    submit.appendChild(el('span', '', "Parolni yangilash"));
    form.appendChild(submit);

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAuthAlert(alertBox);
        const cur = inputs.current.value, next = inputs.next.value;
        const errors = [];
        if (!cur) errors.push('Joriy parolni kiriting.');
        const problems = passwordProblems(next);
        if (problems.length) errors.push(problems[0]);
        else if (next === cur) errors.push("Yangi parol joriy paroldan farq qilishi kerak.");
        if (next !== inputs.confirm.value) errors.push('Yangi parollar mos kelmadi.');
        if (errors.length) return showAuthAlert(errors, 'error', alertBox);

        setLoading(form, true);
        try {
            const data = await authed('POST', '/auth/change-password', { currentPassword: cur, newPassword: next });
            if (data && data.accessToken) storageSet(TOKEN_KEY, data.accessToken);
            form.reset();
            hideAllPasswords();
            inputs.next.dispatchEvent(new Event('input'));
            showAuthAlert("Parol muvaffaqiyatli o'zgartirildi. Boshqa qurilmalardagi sessiyalar yopildi.", 'success', alertBox);
            showToast("Parol yangilandi.");
        } catch (err) {
            if (err.status !== 401) showAuthAlert(err.messages, 'error', alertBox);
        } finally {
            setLoading(form, false);
        }
    });
    return form;
}
