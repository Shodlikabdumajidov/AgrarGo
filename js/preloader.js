/* ===== Interactive Particle Logo preloader: toza JS + HTML5 canvas, tashqi kutubxonasiz =====
 * Logo piksellari (images/newlogo.png) offscreen canvasdan o'qiladi → rangli nuqtalar: "Agrar" #102A43, "Go" #16A34A / #16DD11.
 * Sikl: yig'ilish (prujina) → 1.2 s tutib turish → shamoldek sochilish → qayta yig'ilish. Sichqoncha/barmoq nuqtalarni to'lqin kabi surib yuboradi.
 * Sayt tayyor bo'lgach (kamida 1 ta to'liq yig'ilish tugagach) 0.4 s fade-out bilan yopiladi.
 */
(function () {
    'use strict';
    var root = document.getElementById('preloader'); if (!root) return;
    var cv = document.getElementById('pl-canvas'), ctx = cv && cv.getContext && cv.getContext('2d');
    var t0 = Date.now(), loaded = document.readyState === 'complete', held = false, closing = false, raf = 0;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function finish() { if (closing) return; closing = true; cancelAnimationFrame(raf); root.classList.add('pl-hide'); setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); window.removeEventListener('resize', onResize); }, 450); }
    if (!ctx) { window.addEventListener('load', function () { setTimeout(finish, 300); }); setTimeout(finish, 6000); return; }
    setTimeout(finish, 8000); // zaxira: hech qachon qotib qolmasin
    if (!loaded) window.addEventListener('load', function () { loaded = true; maybeClose(); });

    var GREEN_DARK = '#16A34A', GREEN_LIGHT = '#16DD11', NAVY = '#102A43';
    var W = 0, H = 0, dpr = 1, P = [], phase = 'gather', phaseT = 0, last = 0, ptr = { x: -999, y: -999, on: false }, img = null, built = false;

    function maybeClose() { if (loaded && held && !closing) finish(); }

    function logoSource(w, h) {
        var oc = document.createElement('canvas'); oc.width = w; oc.height = h; var o = oc.getContext('2d', { willReadFrequently: true });
        if (img && img.complete && img.naturalWidth) o.drawImage(img, 0, 0, w, h);
        else { // zaxira: rasm yuklanmasa matn bilan chizamiz
            o.textBaseline = 'middle'; o.font = '800 ' + Math.round(h * 0.85) + 'px Inter, system-ui, sans-serif';
            var a = 'Agrar', tw = o.measureText(a + 'Go').width, x0 = (w - tw) / 2;
            o.fillStyle = '#000'; o.fillText(a, x0, h / 2); o.fillStyle = '#16DD11'; o.fillText('Go', x0 + o.measureText(a).width, h / 2);
        }
        return o.getImageData(0, 0, w, h).data;
    }

    function build() {
        var vw = window.innerWidth, vh = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 2);
        W = vw; H = vh; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
        var desktop = vw >= 768;
        var lw = Math.min(desktop ? vw * 0.5 : vw * 0.8, desktop ? 760 : 420), lh = lw * 123 / 502;
        var cols = desktop ? 170 : 110, step = lw / cols;                       // nuqtalar zichligi
        var sw = Math.round(lw), sh = Math.round(lh), data;
        try { data = logoSource(sw, sh); } catch (e) { img = null; try { data = logoSource(sw, sh); } catch (e2) { return false; } }
        var ox = (W - lw) / 2, oy = (H - lh) / 2, rad = Math.max(0.9, step * 0.55); P = [];
        for (var y = 0; y < sh; y += step) for (var x = 0; x < sw; x += step) {
            var i = ((Math.floor(y) * sw) + Math.floor(x)) * 4; if (data[i + 3] < 128) continue;
            var r = data[i], g = data[i + 1], b = data[i + 2], green = g > r + 40 && g > b + 40;
            var col = green ? (g > 190 ? GREEN_LIGHT : GREEN_DARK) : NAVY;
            var hx = ox + x, hy = oy + y, ang = Math.random() * 6.283, d = 90 + Math.random() * 220;
            P.push({ x: Math.random() * W, y: H * (Math.random() < 0.5 ? -0.1 : 1.1) * Math.random() + (Math.random() - .5) * 40, vx: 0, vy: 0, hx: hx, hy: hy, c: col, r: rad,
                     sx: Math.cos(ang) * d + 140 + Math.random() * 160, sy: Math.sin(ang) * d * 0.7 - 30, ph: Math.random() * 6.283 });
        }
        return P.length > 0;
    }

    function setPhase(p) { phase = p; phaseT = 0; }
    function step(dt) {
        phaseT += dt;
        if (phase === 'gather' && phaseT > 1.1) { setPhase('hold'); }
        else if (phase === 'hold' && phaseT >= 1.2) { held = true; if (loaded) { maybeClose(); } else setPhase('scatter'); }
        else if (phase === 'scatter' && phaseT > 1.3) setPhase('gather');
        if (phase === 'hold' && held && loaded) maybeClose();
        var k = phase === 'scatter' ? 7 : 22, c = phase === 'scatter' ? 3.2 : 7.5, t = (Date.now() - t0) / 1000;
        for (var n = 0; n < P.length; n++) {
            var p = P[n], tx = p.hx, ty = p.hy;
            if (phase === 'scatter') { var wind = Math.min(1, phaseT / 0.8); tx += p.sx * wind; ty += p.sy * wind + Math.sin(t * 2 + p.ph) * 14 * wind; }
            else if (phase === 'hold') { tx += Math.sin(t * 2 + p.ph) * 0.9; ty += Math.cos(t * 1.7 + p.ph) * 0.9; } // nafas olish
            var ax = (tx - p.x) * k - p.vx * c, ay = (ty - p.y) * k - p.vy * c;
            if (ptr.on) { // sichqoncha / barmoq: itarish + to'lqin
                var dx = p.x - ptr.x, dy = p.y - ptr.y, d2 = dx * dx + dy * dy, R = Math.max(70, Math.min(W, 900) * 0.12);
                if (d2 < R * R) { var d = Math.sqrt(d2) || 1, f = (1 - d / R); var wv = Math.sin(d * 0.12 - t * 9); ax += (dx / d) * f * 2600 + (-dy / d) * wv * f * 700; ay += (dy / d) * f * 2600 + (dx / d) * wv * f * 700; }
            }
            p.vx += ax * dt; p.vy += ay * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        }
    }
    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#F7F5EE'; ctx.fillRect(0, 0, W, H);
        var cur = '';
        for (var n = 0; n < P.length; n++) { var p = P[n]; if (p.c !== cur) { cur = p.c; ctx.fillStyle = cur; } ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill(); }
    }
    function frame(ts) {
        if (closing) return; var dt = last ? Math.min(0.033, (ts - last) / 1000) : 0.016; last = ts;
        step(dt); draw(); raf = requestAnimationFrame(frame);
    }
    function onResize() { if (!built || closing) return; var ph = phase; if (build()) { phase = ph; } }
    function pointer(e, on) { var t = e.touches && e.touches[0] ? e.touches[0] : e; ptr.on = on; if (on) { ptr.x = t.clientX; ptr.y = t.clientY; } }
    root.addEventListener('pointermove', function (e) { pointer(e, true); }); root.addEventListener('pointerdown', function (e) { pointer(e, true); });
    root.addEventListener('pointerleave', function () { ptr.on = false; }); root.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') ptr.on = false; });
    root.addEventListener('touchmove', function (e) { pointer(e, true); }, { passive: true }); root.addEventListener('touchend', function () { ptr.on = false; });
    window.addEventListener('resize', onResize);

    function start() {
        built = build();
        if (!built) { window.addEventListener('load', function () { setTimeout(finish, 300); }); return; }
        if (reduce) { for (var n = 0; n < P.length; n++) { P[n].x = P[n].hx; P[n].y = P[n].hy; } draw(); held = true; if (loaded) setTimeout(finish, 500); else window.addEventListener('load', function () { setTimeout(finish, 500); }); return; }
        raf = requestAnimationFrame(frame);
    }
    img = new Image(); img.decoding = 'async';
    img.onload = start; img.onerror = function () { img = null; start(); };
    img.src = 'images/newlogo.png';
})();
