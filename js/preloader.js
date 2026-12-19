/* ===== Interactive Particle Logo preloader: toza JS + HTML5 canvas, tashqi kutubxonasiz =====
 * Logo piksellari (images/newlogo.png) offscreen canvasdan o'qiladi → rangli nuqtalar: "Agrar" #102A43, "Go" #16DD11.
 * Sikl: yig'ilish (prujina) → 1.2 s tutib turish → shamoldek sochilish → qayta yig'ilish. Sichqoncha/barmoq nuqtalarni to'lqin kabi surib yuboradi.
 * Yengillik: nuqtalar soni cheklangan (telefon ≤ 500, kompyuter ≤ 1000), DPR ≤ 1.5, shadowBlur/filter yo'q, jami 2 ta fill() (rang guruhlari),
 * fizikada sqrt yo'q (masofa kvadrati bilan), dt ≤ 0.05. Kuchsiz qurilma (hardwareConcurrency ≤ 4) yoki prefers-reduced-motion — oddiy fade/pulse.
 */
(function () {
    'use strict';
    var root = document.getElementById('preloader'); if (!root) return;
    var cv = document.getElementById('pl-canvas'), ctx = cv && cv.getContext && cv.getContext('2d', { alpha: false });
    var t0 = Date.now(), loaded = document.readyState === 'complete', held = false, closing = false, raf = 0, resizeTimer = 0;
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var weak = !!(navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
    var lite = reduce || weak; // sochilib-yig'ilish o'rniga fade / pulse
    function finish() { if (closing) return; closing = true; cancelAnimationFrame(raf); clearTimeout(resizeTimer); root.classList.add('pl-hide'); setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); window.removeEventListener('resize', onResize); }, 450); }
    if (!ctx) { window.addEventListener('load', function () { setTimeout(finish, 300); }); setTimeout(finish, 6000); return; }
    setTimeout(finish, 8000); // zaxira: hech qachon qotib qolmasin
    if (!loaded) window.addEventListener('load', function () { loaded = true; maybeClose(); });

    var GREEN = '#16DD11', NAVY = '#102A43', BG = '#F7F5EE';
    var W = 0, H = 0, dpr = 1, P = [], NV = [], GR = [], phase = 'gather', phaseT = 0, last = 0, ptr = { x: -999, y: -999, on: false }, img = null, built = false, lastW = 0, R2 = 0, RR = 1;

    function maybeClose() { if (!loaded || closing) return; if (lite) { var left = 900 - (Date.now() - t0); setTimeout(finish, Math.max(0, left)); } else if (held) finish(); }

    function logoSource(w, h) {
        var oc = document.createElement('canvas'); oc.width = w; oc.height = h; var o = oc.getContext('2d', { willReadFrequently: true });
        if (img && img.complete && img.naturalWidth) o.drawImage(img, 0, 0, w, h);
        else { // zaxira: rasm yuklanmasa matn bilan chizamiz
            o.textBaseline = 'middle'; o.font = '800 ' + Math.round(h * 0.85) + 'px Inter, system-ui, sans-serif';
            var a = 'Agrar', tw = o.measureText(a + 'Go').width, x0 = (w - tw) / 2;
            o.fillStyle = '#000'; o.fillText(a, x0, h / 2); o.fillStyle = GREEN; o.fillText('Go', x0 + o.measureText(a).width, h / 2);
        }
        return o.getImageData(0, 0, w, h).data;
    }

    // Nuqtalarni tanlash: qadam (step) piksellarda; chegaradan oshsa qadam kattalashtiriladi
    function sample(data, sw, sh, step, cap) {
        var pts = [];
        for (;;) {
            pts = [];
            for (var y = 0; y < sh; y += step) for (var x = 0; x < sw; x += step) {
                var i = ((Math.floor(y) * sw) + Math.floor(x)) * 4; if (data[i + 3] < 128) continue;
                var r = data[i], g = data[i + 1], b = data[i + 2];
                pts.push([x, y, g > r + 40 && g > b + 40]);
            }
            if (pts.length <= cap || step > 24) return { pts: pts, step: step };
            step += 1;
        }
    }

    function build() {
        var vw = window.innerWidth, vh = window.innerHeight; dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        W = vw; H = vh; lastW = vw; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
        var desktop = vw >= 768;
        var lw = Math.min(desktop ? vw * 0.5 : vw * 0.8, desktop ? 760 : 420), lh = lw * 123 / 502;
        var sw = Math.round(lw), sh = Math.round(lh), data;
        try { data = logoSource(sw, sh); } catch (e) { img = null; try { data = logoSource(sw, sh); } catch (e2) { return false; } }
        var s = sample(data, sw, sh, desktop ? 4 : 6, lite ? (desktop ? 700 : 350) : (desktop ? 1000 : 500));
        var ox = (W - lw) / 2, oy = (H - lh) / 2, half = Math.max(0.9, s.step * 0.5); P = []; NV = []; GR = [];
        for (var n = 0; n < s.pts.length; n++) {
            var q = s.pts[n], ang = Math.random() * 6.283, d = 90 + Math.random() * 220;
            var p = { x: Math.random() * W, y: H * (Math.random() < 0.5 ? -0.1 : 1.1) * Math.random() + (Math.random() - .5) * 40, vx: 0, vy: 0, hx: ox + q[0], hy: oy + q[1],
                      sx: Math.cos(ang) * d + 140 + Math.random() * 160, sy: Math.sin(ang) * d * 0.7 - 30, ph: Math.random() * 6.283 };
            P.push(p); (q[2] ? GR : NV).push(p);
        }
        RR = Math.max(70, Math.min(W, 900) * 0.12); R2 = RR * RR; root.dataset.pts = String(P.length); root.dataset.mode = lite ? 'lite' : 'full'; root.dataset.half = String(half);
        build.half = half;
        return P.length > 0;
    }

    function setPhase(p) { phase = p; phaseT = 0; }
    function step(dt) {
        phaseT += dt;
        if (phase === 'gather' && phaseT > 1.1) { setPhase('hold'); }
        else if (phase === 'hold' && phaseT >= 1.2) { held = true; if (loaded) { maybeClose(); } else setPhase('scatter'); }
        else if (phase === 'scatter' && phaseT > 1.3) setPhase('gather');
        if (phase === 'hold' && held && loaded) maybeClose();
        var k = phase === 'scatter' ? 7 : 22, c = phase === 'scatter' ? 3.2 : 7.5, t = (Date.now() - t0) / 1000, wind = Math.min(1, phaseT / 0.8), tw = t * 2, tc = t * 1.7;
        var pushK = 2600 / RR, waveK = 700 / RR, on = ptr.on, px = ptr.x, py = ptr.y;
        for (var n = 0; n < P.length; n++) {
            var p = P[n], tx = p.hx, ty = p.hy;
            if (phase === 'scatter') { tx += p.sx * wind; ty += p.sy * wind + Math.sin(tw + p.ph) * 14 * wind; }
            else if (phase === 'hold') { tx += Math.sin(tw + p.ph) * 0.9; ty += Math.cos(tc + p.ph) * 0.9; } // nafas olish
            var ax = (tx - p.x) * k - p.vx * c, ay = (ty - p.y) * k - p.vy * c;
            if (on) { // sichqoncha / barmoq: itarish + to'lqin (sqrt'siz: masofa kvadrati)
                var dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
                if (d2 < R2) { var f = 1 - d2 / R2, wv = Math.sin(d2 * 0.0009 - t * 9); ax += dx * f * pushK - dy * wv * f * waveK; ay += dy * f * pushK + dx * wv * f * waveK; }
            }
            p.vx += ax * dt; p.vy += ay * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        }
    }
    function group(list, color, size) { // bir xil rangli nuqtalar — bitta path, bitta fill
        ctx.fillStyle = color; ctx.beginPath();
        for (var n = 0; n < list.length; n++) ctx.rect(list[n].x - size, list[n].y - size, size * 2, size * 2);
        ctx.fill();
    }
    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        var sz = build.half || 1; group(NV, NAVY, sz); group(GR, GREEN, sz);
    }
    function frame(ts) {
        if (closing) return; var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
        step(dt); draw(); raf = requestAnimationFrame(frame);
    }
    function onResize() { // debounce; faqat kenglik o'zgarsa (telefonda manzil paneli balandlikni o'zgartiradi)
        if (!built || closing) return; clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () { if (closing || window.innerWidth === lastW) return; var ph = phase; if (build()) { phase = ph; if (lite) { snap(); draw(); } } }, 150);
    }
    function snap() { for (var n = 0; n < P.length; n++) { P[n].x = P[n].hx; P[n].y = P[n].hy; } }
    function pointer(e, on) { var t = e.touches && e.touches[0] ? e.touches[0] : e; ptr.on = on; if (on) { ptr.x = t.clientX; ptr.y = t.clientY; } }
    if (!lite) {
        root.addEventListener('pointermove', function (e) { pointer(e, true); }); root.addEventListener('pointerdown', function (e) { pointer(e, true); });
        root.addEventListener('pointerleave', function () { ptr.on = false; }); root.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') ptr.on = false; });
        root.addEventListener('touchmove', function (e) { pointer(e, true); }, { passive: true }); root.addEventListener('touchend', function () { ptr.on = false; });
    }
    window.addEventListener('resize', onResize);

    function start() {
        built = build();
        if (!built) { window.addEventListener('load', function () { setTimeout(finish, 300); }); return; }
        if (lite) { // yig'ilgan logo bir marta chiziladi; faqat CSS opacity pulse (reduced-motion: pulsiz, oddiy fade)
            snap(); draw();
            if (!reduce) { var st = document.createElement('style'); st.textContent = '@keyframes plp{0%,100%{opacity:.5}50%{opacity:1}}#pl-canvas.pl-pulse{animation:plp 1.3s ease-in-out infinite}'; document.head.appendChild(st); cv.classList.add('pl-pulse'); }
            held = true; maybeClose(); return;
        }
        raf = requestAnimationFrame(frame);
    }
    img = new Image(); img.decoding = 'async';
    img.onload = start; img.onerror = function () { img = null; start(); };
    img.src = 'images/newlogo.png';
})();
