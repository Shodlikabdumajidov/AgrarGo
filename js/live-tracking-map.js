/* ===== LiveTrackingMap: jonli yuk kuzatuv xaritasi (Leaflet + OpenStreetMap) =====
 * Asosiy sayt (faol buyurtma kartochkasi) va Telegram Mini App (/tg-app) da BIR XIL ishlaydi.
 * Ma'lumot: GET {api}/tracking/:id (snapshot) + SSE GET {api}/tracking/:id/stream (real vaqt; ishlamasa polling).
 * A — yuklash joyi (yashil), B — tushirish joyi (oltin), yuk mashinasi — silliq siljiydi va yo'nalish bo'yicha buriladi.
 * Turlar: js/types/tracking.d.ts. Faqat textContent ishlatiladi (XSS yo'q).
 */
(function () {
    'use strict';

    var LEAFLET_JS = { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', sri: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=' };
    var LEAFLET_CSS = { src: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', sri: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=' };
    var TILES = { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', options: { subdomains: 'abc', maxZoom: 19, attribution: '&copy; OpenStreetMap' } };
    var SIGNAL_LOST_MS = 15 * 60000;
    var MOVE_MS = 1400;
    var TRUCK_PATH = '<path d="M3 6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v2h2.6a2 2 0 0 1 1.6.8l2.1 2.8c.4.5.7 1.2.7 1.8V16a1 1 0 0 1-1 1h-.6a2.5 2.5 0 0 1-4.8 0H9.4a2.5 2.5 0 0 1-4.8 0H4a1 1 0 0 1-1-1V6zm14 4v2.5h3.6L18.8 10H17zM7 15a1.2 1.2 0 1 0 0 2.4A1.2 1.2 0 0 0 7 15zm10 0a1.2 1.2 0 1 0 0 2.4A1.2 1.2 0 0 0 17 15z"/>';
    var PIN_GLYPH = { farm: '<path d="M12 3 3 9v12h18V9l-9-6zm0 3.2L18 10v9h-3v-5H9v5H6v-9l6-3.8z"/>', warehouse: '<path d="M12 3 2 9v12h20V9L12 3zM8 11h8v2H8v-2zm0 4h8v2H8v-2z"/>', store: '<path d="M3 9 5 4h14l2 5v2a2.5 2.5 0 0 1-4.5 1.5 2.5 2.5 0 0 1-4.5 0A2.5 2.5 0 0 1 7.5 12.5 2.5 2.5 0 0 1 3 11V9zm2 5.5h14V20H5v-5.5z"/>' };

    var leafletPromise = null;
    function loadLeaflet() {
        if (window.L && window.L.map) return Promise.resolve(window.L);
        if (leafletPromise) return leafletPromise;
        leafletPromise = new Promise(function (resolve, reject) {
            if (!document.querySelector('link[data-ltm-leaflet]')) {
                var css = document.createElement('link');
                css.rel = 'stylesheet'; css.href = LEAFLET_CSS.src; css.integrity = LEAFLET_CSS.sri; css.crossOrigin = ''; css.setAttribute('data-ltm-leaflet', '1');
                document.head.appendChild(css);
            }
            var js = document.createElement('script');
            js.src = LEAFLET_JS.src; js.integrity = LEAFLET_JS.sri; js.crossOrigin = '';
            js.onload = function () { window.L && window.L.map ? resolve(window.L) : reject(new Error('Leaflet')); };
            js.onerror = function () { reject(new Error('Leaflet')); };
            document.head.appendChild(js);
        }).catch(function (e) { leafletPromise = null; throw e; });
        return leafletPromise;
    }

    function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined) n.textContent = text;
        return n;
    }
    function bearing(a, b) {
        var r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r);
        var x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r);
        return (Math.atan2(y, x) / r + 360) % 360;
    }
    function pinHtml(kind, tone) {
        return '<div class="ltm-pin ltm-pin-' + tone + '"><svg viewBox="0 0 48 58" aria-hidden="true"><path d="M24 56S4 37 4 22a20 20 0 0 1 40 0c0 15-20 34-20 34z" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>'
            + '<circle cx="24" cy="22" r="13" fill="rgba(255,255,255,.28)"/><g transform="translate(12 10)" fill="#fff">' + (PIN_GLYPH[kind] || PIN_GLYPH.store) + '</g></svg></div>';
    }
    function truckHtml() {
        return '<div class="ltm-truck"><span class="ltm-pulse"></span><div class="ltm-truck-body"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">' + TRUCK_PATH + '</svg></div></div>';
    }

    /**
     * @param {HTMLElement} root
     * @param {import('./types/tracking').LiveTrackingMapOptions} opts
     */
    function LiveTrackingMap(root, opts) {
        var self = this;
        this.root = root;
        this.o = opts || {};
        this.t = this.o.t || window.T || function (k) { var a = Array.prototype.slice.call(arguments, 1); return String(k).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); };
        this.pollMs = this.o.pollMs || 10000;
        this.stopped = true; this.destroyed = false;
        this.data = null; this.status = 'NONE'; this.lastAt = null; this.metrics = null; this.speed = null;
        this.map = null; this.truck = null; this.trail = null; this.line = null; this.fitted = false; this.mapFailed = false;
        this.truckPos = null; this.anim = null; this.heading = null;
        this.stream = null; this.streamFails = 0; this.pollTimer = null; this.tick = null; this.reconnect = null; this.inflight = false;
        this.build();
        this._onVis = function () { if (!document.hidden && !self.stopped) self.refresh(); };
        document.addEventListener('visibilitychange', this._onVis);
    }

    LiveTrackingMap.prototype.T = function () { return this.t.apply(null, arguments); };

    LiveTrackingMap.prototype.build = function () {
        var r = this.root; r.replaceChildren(); r.classList.add('ltm');
        var head = el('div', 'ltm-head');
        var title = el('div', 'ltm-title'); this.dot = el('span', 'ltm-dot'); title.appendChild(this.dot); title.appendChild(el('span', '', this.T('Jonli kuzatuv')));
        this.badge = el('span', 'ltm-badge ltm-badge-wait', this.T('Kutilmoqda')); title.appendChild(this.badge);
        head.appendChild(title);
        this.last = el('div', 'ltm-last', this.T('Joylashuv yuklanmoqda...')); head.appendChild(this.last);
        r.appendChild(head);
        this.banner = el('div', 'ltm-banner'); this.banner.hidden = true; this.banner.setAttribute('role', 'status'); r.appendChild(this.banner);
        this.mapBox = el('div', 'ltm-map'); this.mapBox.style.height = (this.o.height || 280) + 'px'; r.appendChild(this.mapBox);
        var stats = el('div', 'ltm-stats');
        var mk = function (k, label) { var c = el('div', 'ltm-stat'); c.dataset.k = k; c.appendChild(el('div', 'ltm-stat-l', label)); var v = el('div', 'ltm-stat-v', '—'); c.appendChild(v); stats.appendChild(c); return v; };
        this.vSpeed = mk('speed', this.T('Tezlik')); this.vKm = mk('km', this.T('Qolgan masofa')); this.vEta = mk('eta', this.T('Yetib borish (ETA)'));
        r.appendChild(stats);
        this.foot = el('div', 'ltm-foot'); r.appendChild(this.foot);
    };

    // ---------- Tarmoq ----------
    LiveTrackingMap.prototype.headers = function () {
        var tok = this.o.getToken && this.o.getToken();
        var h = { Accept: 'application/json' }; if (tok) h.Authorization = 'Bearer ' + tok; return h;
    };
    LiveTrackingMap.prototype.url = function (p) { return String(this.o.apiBase).replace(/\/$/, '') + '/tracking/' + encodeURIComponent(this.o.shipmentId) + p; };

    LiveTrackingMap.prototype.refresh = async function () {
        if (this.destroyed || this.inflight) return;
        this.inflight = true;
        try {
            var res = await fetch(this.url(''), { headers: this.headers() });
            if (!res.ok) { var j = await res.json().catch(function () { return null; }); throw new Error((j && j.message && (Array.isArray(j.message) ? j.message[0] : j.message)) || ('HTTP ' + res.status)); }
            var data = await res.json();
            if (this.destroyed) return;
            this.applySnapshot(data);
        } catch (e) {
            if (!this.destroyed) this.showBanner(this.T("Joylashuvni olib bo'lmadi."), 'err');
        } finally { this.inflight = false; }
        if (!this.destroyed && !this.stopped && (!this.stream || this.streamFails >= 3)) this.schedulePoll();
    };
    /** Polling (SSE ishlamaganda zaxira): allaqachon rejalashtirilgan bo'lsa qayta o'rnatilmaydi (kechikmasligi uchun) */
    LiveTrackingMap.prototype.schedulePoll = function () {
        var self = this;
        if (this.pollTimer || this.stopped || this.destroyed) return;
        this.pollTimer = setTimeout(function () {
            self.pollTimer = null;
            if (self.stopped || self.destroyed) return;
            if (document.hidden) self.schedulePoll(); else self.refresh();
        }, this.pollMs);
    };

    /** Server-Sent Events (fetch-stream: Authorization sarlavhasi bilan) */
    LiveTrackingMap.prototype.connect = function () {
        var self = this;
        if (this.destroyed || this.stopped || this.stream || !window.fetch || !window.ReadableStream) return;
        var ctl = new AbortController(); this.stream = ctl;
        fetch(this.url('/stream'), { headers: Object.assign({ Accept: 'text/event-stream' }, this.headers()), signal: ctl.signal }).then(function (res) {
            if (!res.ok || !res.body) throw new Error('stream ' + res.status);
            self.streamFails = 0;
            var reader = res.body.getReader(), dec = new TextDecoder(), buf = '';
            function pump() {
                return reader.read().then(function (r) {
                    if (r.done) throw new Error('closed');
                    buf += dec.decode(r.value, { stream: true });
                    var parts = buf.split(/\r?\n\r?\n/); buf = parts.pop();
                    parts.forEach(function (block) {
                        var ev = 'message', data = [];
                        block.split(/\r?\n/).forEach(function (line) { if (line.indexOf('event:') === 0) ev = line.slice(6).trim(); else if (line.indexOf('data:') === 0) data.push(line.slice(5).trim()); });
                        if (ev === 'ping' || !data.length) return;
                        try { self.applyEvent(JSON.parse(data.join('\n'))); } catch (e) { /* buzuq hodisa e'tiborga olinmaydi */ }
                    });
                    return pump();
                });
            }
            return pump();
        }).catch(function () {
            if (self.destroyed || ctl.signal.aborted) return;
            self.stream = null; self.streamFails++;
            self.schedulePoll(); // SSE ishlamasa polling zaxirasi (allaqachon rejalashtirilgan bo'lsa tegmaydi)
            clearTimeout(self.reconnect);
            self.reconnect = setTimeout(function () { self.connect(); }, Math.min(3000 * self.streamFails, 30000));
        });
    };

    LiveTrackingMap.prototype.start = function () {
        var self = this;
        if (!this.stopped) return;
        this.stopped = false;
        this.refresh().then(function () { if (self.data && self.data.tracking !== false) self.connect(); });
        this.tick = setInterval(function () {
            // Kartochka DOM'dan olib tashlansa (ro'yxat yangilandi) — resurslar bo'shatiladi
            if (self.root.isConnected) self.attached = true; else if (self.attached) return self.destroy();
            self.paintLast();
        }, 1000);
    };
    LiveTrackingMap.prototype.stop = function () {
        this.stopped = true;
        clearTimeout(this.pollTimer); this.pollTimer = null; clearTimeout(this.reconnect); clearInterval(this.tick);
        if (this.stream) { try { this.stream.abort(); } catch (e) { /* */ } this.stream = null; }
    };
    LiveTrackingMap.prototype.destroy = function () {
        this.stop(); this.destroyed = true;
        document.removeEventListener('visibilitychange', this._onVis);
        if (this.anim) cancelAnimationFrame(this.anim);
        if (this.map) { try { this.map.remove(); } catch (e) { /* */ } this.map = null; }
    };

    // ---------- Holat ----------
    LiveTrackingMap.prototype.setStatus = function (st, message) {
        var changed = st !== this.status; this.status = st;
        var cls = st === 'LIVE' ? 'live' : st === 'SIGNAL_LOST' ? 'lost' : st === 'ENDED' ? 'ended' : 'wait';
        this.badge.className = 'ltm-badge ltm-badge-' + cls;
        this.badge.textContent = st === 'LIVE' ? this.T('Jonli') : st === 'SIGNAL_LOST' ? this.T('Aloqa uzildi') : st === 'ENDED' ? this.T('Yakunlandi') : this.T('Kutilmoqda');
        this.dot.className = 'ltm-dot ltm-dot-' + cls;
        this.root.dataset.status = st;
        if (st === 'SIGNAL_LOST') this.showBanner(this.T(message || "Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi"), 'warn');
        else if (st === 'ENDED') this.showBanner(this.T('Yuk yetkazildi'), 'info');
        else if (st === 'LIVE') this.showBanner('');
        if (changed && this.o.onStatus) { try { this.o.onStatus(st, message || null); } catch (e) { /* */ } }
    };
    LiveTrackingMap.prototype.showBanner = function (text, tone) {
        if (!text) { this.banner.hidden = true; this.banner.textContent = ''; return; }
        this.banner.hidden = false; this.banner.className = 'ltm-banner ltm-banner-' + (tone || 'info'); this.banner.textContent = text;
    };

    LiveTrackingMap.prototype.applySnapshot = function (d) {
        this.data = d;
        var live = d.live || { status: 'NONE' };
        if (d.location) { this.lastAt = new Date(d.location.recordedAt); this.speed = d.location.speedKmh; }
        this.metrics = live.metrics || null; this.heading = live.heading === null || live.heading === undefined ? this.heading : live.heading;
        var st = d.tracking === false ? 'ENDED' : (live.status === 'NONE' ? (d.location ? 'LIVE' : 'NONE') : live.status);
        this.setStatus(st, live.message);
        if (st === 'NONE') this.showBanner(this.T("Haydovchi hali joylashuv yubormadi. Birinchi nuqta kelishi bilan xaritada ko'rinadi."), 'info');
        this.paintStats();
        if (!this.map && !this.mapFailed) this.initMap(); else this.paintMap(true);
        this.paintLast();
        this.foot.textContent = d.route && d.route.approximate ? this.T("Marshrut viloyat markazlari orasida taxminiy chizilgan. Yashil chiziq — haydovchining haqiqiy yo'li.") : '';
        if (this.o.onData) { try { this.o.onData(d); } catch (e) { /* */ } }
        if (st === 'ENDED') this.stop();
    };

    LiveTrackingMap.prototype.applyEvent = function (e) {
        if (!e || e.shipmentId !== this.o.shipmentId) return;
        if (e.type === 'status') {
            if (e.lat !== undefined && this.data) this.data.location = Object.assign({}, this.data.location, { lat: e.lat, lng: e.lng });
            this.setStatus(e.status, e.message); if (e.status === 'ENDED') this.stop(); return;
        }
        this.lastAt = new Date(e.recordedAt || Date.now());
        this.speed = e.speedKmh === undefined ? this.speed : e.speedKmh;
        if (e.heading !== undefined && e.heading !== null) this.heading = e.heading;
        if (e.remainingKm !== undefined) this.metrics = { remainingKm: e.remainingKm, etaMinutes: e.etaMinutes, etaAt: e.etaAt, assumedSpeedKmh: this.metrics ? this.metrics.assumedSpeedKmh : 50 };
        if (this.data) { this.data.location = { lat: e.lat, lng: e.lng, speedKmh: this.speed, recordedAt: this.lastAt.toISOString(), source: 'GPS' }; this.data.trail = (this.data.trail || []).concat([{ lat: e.lat, lng: e.lng, recordedAt: this.lastAt.toISOString() }]).slice(-200); }
        this.setStatus('LIVE');
        this.paintStats(); this.paintLast(); this.paintMap(false);
    };

    // ---------- Chizish ----------
    function ageText(t, ms) {
        var s = Math.max(0, Math.round(ms / 1000));
        if (s < 60) return t('{0} soniya oldin', s);
        var m = Math.round(s / 60); if (m < 60) return t('{0} daqiqa oldin', m);
        return t('{0} soat oldin', Math.round(m / 60));
    }
    LiveTrackingMap.prototype.paintLast = function () {
        if (this.destroyed) return;
        if (!this.lastAt) { this.last.textContent = this.data ? this.T('Haydovchi joylashuvi hali kelmadi') : this.T('Joylashuv yuklanmoqda...'); return; }
        var age = Date.now() - this.lastAt.getTime();
        this.last.textContent = this.T('Oxirgi signal:') + ' ' + ageText(this.T.bind(this), age);
        if (this.status === 'LIVE' && age >= SIGNAL_LOST_MS) this.setStatus('SIGNAL_LOST');
    };
    LiveTrackingMap.prototype.paintStats = function () {
        var t = this.T.bind(this), m = this.metrics;
        this.vSpeed.textContent = this.speed === null || this.speed === undefined ? '—' : t('{0} km/soat', Math.round(this.speed));
        this.vKm.textContent = m ? t('{0} km', m.remainingKm) : '—';
        if (m && this.status !== 'SIGNAL_LOST') {
            var hh = Math.floor(m.etaMinutes / 60), mm = m.etaMinutes % 60;
            var at = new Date(m.etaAt); var clock = String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0');
            this.vEta.textContent = (hh ? t('{0} soat {1} daq', hh, mm) : t('{0} daq', mm)) + ' · ' + clock;
        } else this.vEta.textContent = '—';
    };

    LiveTrackingMap.prototype.initMap = function () {
        var self = this;
        loadLeaflet().then(function (L) {
            if (self.destroyed || self.map) return;
            self.L = L;
            self.map = L.map(self.mapBox, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, tap: true });
            L.tileLayer(TILES.url, TILES.options).addTo(self.map);
            self.map.setView([41.3, 64.6], 5);
            self.line = L.polyline([], { color: '#9aa7a0', weight: 3, opacity: 0.85, dashArray: '8 8' }).addTo(self.map);
            self.trail = L.polyline([], { color: '#2B6A58', weight: 5, opacity: 0.95 }).addTo(self.map);
            self.mapBox.classList.add('ltm-map-ready');
            setTimeout(function () { if (self.map) { self.map.invalidateSize(); self.paintMap(true); } }, 80);
        }).catch(function () { self.mapFailed = true; self.paintMap(true); });
    };

    LiveTrackingMap.prototype.paintMap = function (full) {
        var d = this.data; if (!d) return;
        var loc = d.location;
        if (this.mapFailed || !this.map) {
            if (this.mapFailed) {
                this.mapBox.className = 'ltm-map ltm-map-failed'; this.mapBox.style.height = 'auto'; this.mapBox.replaceChildren();
                this.mapBox.appendChild(el('p', '', this.T("Xaritani yuklab bo'lmadi (internetni tekshiring).")));
                if (loc) { var a = el('a', '', loc.lat.toFixed(5) + ', ' + loc.lng.toFixed(5) + ' — ' + this.T('xaritada ochish')); a.href = 'https://www.openstreetmap.org/?mlat=' + loc.lat + '&mlon=' + loc.lng + '#map=14/' + loc.lat + '/' + loc.lng; a.target = '_blank'; a.rel = 'noopener noreferrer'; this.mapBox.appendChild(a); }
            }
            return;
        }
        var L = this.L, o = d.route && (d.route.originPoint || (d.route.origin && d.route.origin.center)), b = d.route && (d.route.destinationPoint || (d.route.destination && d.route.destination.center));
        var pts = [];
        if (full) {
            if (o && !this.markerA) { this.markerA = L.marker([o.lat, o.lng], { icon: L.divIcon({ className: '', html: pinHtml(this.o.originKind || 'farm', 'green'), iconSize: [40, 48], iconAnchor: [20, 46] }), keyboard: false, title: 'A' }).addTo(this.map); this.markerA.bindTooltip('A · ' + this.T('Yuk olingan joy: {0}', d.route.origin.region), { direction: 'top', offset: [0, -36] }); }
            if (b && !this.markerB) { this.markerB = L.marker([b.lat, b.lng], { icon: L.divIcon({ className: '', html: pinHtml('store', 'gold'), iconSize: [40, 48], iconAnchor: [20, 46] }), keyboard: false, title: 'B' }).addTo(this.map); this.markerB.bindTooltip('B · ' + this.T('Yetkaziladi: {0}', d.route.destination.region), { direction: 'top', offset: [0, -36] }); }
            if (o && b) this.line.setLatLngs([[o.lat, o.lng], [b.lat, b.lng]]);
            this.trail.setLatLngs((d.trail || []).map(function (p) { return [p.lat, p.lng]; }));
        } else if (d.trail && d.trail.length) {
            var last = d.trail[d.trail.length - 1]; this.trail.addLatLng([last.lat, last.lng]);
        }
        if (o) pts.push([o.lat, o.lng]); if (b) pts.push([b.lat, b.lng]);
        if (loc) { this.moveTruck({ lat: loc.lat, lng: loc.lng }); pts.push([loc.lat, loc.lng]); }
        if (!this.fitted && pts.length) { this.map.fitBounds(pts, { padding: [34, 34], maxZoom: 12 }); this.fitted = true; }
        else if (loc && !this.map.getBounds().pad(-0.1).contains([loc.lat, loc.lng])) this.map.panTo([loc.lat, loc.lng], { animate: true });
    };

    /** Yuk mashinasi: eski nuqtadan yangisiga silliq siljiydi (requestAnimationFrame) va harakat yo'nalishiga buriladi */
    LiveTrackingMap.prototype.moveTruck = function (to) {
        var L = this.L, self = this;
        if (!this.truck) {
            this.truck = L.marker([to.lat, to.lng], { icon: L.divIcon({ className: '', html: truckHtml(), iconSize: [44, 44], iconAnchor: [22, 22] }), zIndexOffset: 1000, keyboard: false }).addTo(this.map);
            this.truckPos = to; this.rotate(this.heading === null ? 90 : this.heading); return;
        }
        var from = this.truckPos || to;
        if (from.lat === to.lat && from.lng === to.lng) return;
        var h = this.heading !== null && this.heading !== undefined ? this.heading : bearing(from, to);
        this.rotate(h);
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (this.anim) cancelAnimationFrame(this.anim);
        if (reduce) { this.truck.setLatLng([to.lat, to.lng]); this.truckPos = to; return; }
        var t0 = performance.now();
        var step = function (now) {
            var k = Math.min(1, (now - t0) / MOVE_MS), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            var p = { lat: from.lat + (to.lat - from.lat) * e, lng: from.lng + (to.lng - from.lng) * e };
            if (self.truck) self.truck.setLatLng([p.lat, p.lng]);
            self.truckPos = p;
            if (k < 1 && !self.destroyed) self.anim = requestAnimationFrame(step); else self.truckPos = to;
        };
        this.anim = requestAnimationFrame(step);
    };
    LiveTrackingMap.prototype.rotate = function (headingDeg) {
        var node = this.truck && this.truck.getElement && this.truck.getElement();
        var body = node && node.querySelector('.ltm-truck-body');
        if (body) body.style.transform = 'rotate(' + (headingDeg - 90) + 'deg)'; // SVG sharqqa qaragan: 0° = shimol
        this.root.dataset.heading = String(Math.round(headingDeg));
    };

    window.LiveTrackingMap = LiveTrackingMap;
})();
