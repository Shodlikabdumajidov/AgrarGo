/* ===== AgrarGo Standartlashtirilgan Sovutkich Ombori (120×64 m): interaktiv 3D maket =====
 * Three.js CDN'dan faqat maket ochilganda yuklanadi (sayt tezligiga ta'sir qilmaydi). 1 birlik = 2 m (bino 60×32 birlik).
 * Zonalar: Qabul va Metrologik Nazorat · Sovutkichli Saqlash · Karantin · Jo'natish rampasi. Zona bosilsa kamera silliq yaqinlashadi, yon panelda rasmiy standart chiqadi.
 */
(function () {
    'use strict';
    var THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
    var T = function (s) { var a = Array.prototype.slice.call(arguments, 1); var f = window.T; if (f) return f.apply(null, [s].concat(a)); return String(s); };
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }

    var ZONES = {
        overview: { name: "AgrarGo Standartlashtirilgan Sovutkich Ombori (120×64 m)", std: "O'z DSt 8.003:2005 · GOST 8.417 · GOST 21133-87 · GOST 17812-72", temp: '+2.0 °C | RH 90%', icon: '🏭',
            req: ["Bino 120×64 m: qabul, sovutkichli saqlash, karantin va jo'natish zonalari", "Har bir partiya QR-pasport bilan kuzatiladi (Brutto / Tara / Netto)", "Istalgan zonani bosing — kamera yaqinlashadi va rasmiy talablar chiqadi"],
            view: { t: [0, 0, 0], r: 66, phi: 0.95, th: 0.35 } },
        reception: { name: "Qabul va Metrologik Nazorat Zonasi", std: "O'z DSt 8.003:2005 · GOST 8.417", temp: "+8…+12 °C (qabul vaqtida, 2 soatgacha)", icon: '⚖️',
            req: ["Platformali elektron tarozi har yili davlat qiyoslovidan o'tadi (±0.5%)", "Brutto − Tara = Netto: har bir yashik tortiladi", "Saralash stolida nav aniqlanadi (Oliy / 1-nav / 2-nav)", "Har bir partiyaga QR-pasport yorlig'i yopishtiriladi"],
            view: { t: [-22, 0, 0], r: 26, phi: 0.9, th: 0.5 } },
        storage: { name: "Sovutkichli Saqlash Stelajlari", std: "GOST 21133-87 poddonlar · GOST 17812-72 yashiklar", temp: '+2.0 °C | RH 90%', icon: '🧊',
            req: ["Ko'p qavatli po'lat stelaj: har qavatda standart poddon", "Harorat va namlik datchiklari jurnalga avtomatik yoziladi", "Netto vazn va partiya kodi stelaj yorlig'ida ko'rinadi", "Yashiklar GOST 17812-72 bo'yicha (600×400 mm, 20 kg)"],
            view: { t: [-2, 1, -5], r: 30, phi: 0.85, th: -0.35 } },
        quarantine: { name: "Karantin Zonasi", std: "SanPIN · GOST 12.1.004", temp: '+2 °C (alohida havo aylanishi)', icon: '⚠️',
            req: ["Sariq chiziq bilan ajratilgan alohida hudud: ruxsatsiz kirish taqiqlanadi", "Nuqsoni 10% dan yuqori yoki shubhali partiyalar shu yerda turadi", "Laboratoriya xulosasigacha partiya jo'natilmaydi", "Yong'in xavfsizligi: GOST 12.1.004 talablari"],
            view: { t: [-2, 0, 11], r: 17, phi: 0.95, th: 0.2 } },
        dispatch: { name: "Jo'natish Rampasi (Dispatch Dock)", std: "FIFO · GOST 17812-72 · e-BOL", temp: '+2…+6 °C (refrijerator)', icon: '🚚',
            req: ["FIFO: avval kelgan partiya avval jo'natiladi (poldagi yashil yo'nalish chiziqlari)", "Refrijeratorli yuk mashinasi harorati yuklashdan oldin tekshiriladi", "Yuklash oldidan Netto va QR-pasport skanerlanadi", "Jo'natish e-BOL yuk xati bilan rasmiylashtiriladi"],
            view: { t: [20, 0, -3], r: 26, phi: 0.85, th: -0.6 } }
    };
    var ORDER = ['overview', 'reception', 'storage', 'quarantine', 'dispatch'];
    var BTN = { overview: 'Umumiy ko\'rinish', reception: 'Qabul va Metrologiya', storage: 'Sovutkichli saqlash', quarantine: 'Karantin', dispatch: "Jo'natish rampasi" };
    var COLOR = { reception: 0x38bdf8, storage: 0x16dd11, quarantine: 0xfacc15, dispatch: 0xa78bfa };

    var ui = null, three = null, loading = null;

    function loadThree() { if (three) return Promise.resolve(three); if (!loading) loading = import(/* webpackIgnore: true */ THREE_URL).then(function (m) { three = m; return m; }); return loading; }

    function build(THREE, host, onPick) {
        var scene = new THREE.Scene(); scene.background = new THREE.Color(0xf4f1e8); scene.fog = new THREE.Fog(0xf4f1e8, 90, 170);
        var camera = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
        var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); host.appendChild(renderer.domElement); renderer.domElement.style.touchAction = 'none';
        scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc8b8, 0.95)); var sun = new THREE.DirectionalLight(0xffffff, 0.8); sun.position.set(30, 50, 25); scene.add(sun);
        var targets = [], mats = {};
        function M(c, o) { var k = c + (o ? JSON.stringify(o) : ''); return mats[k] || (mats[k] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}))); }
        function box(w, h, d, c, x, y, z, zone, o) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, o)); m.position.set(x, y, z); scene.add(m); if (zone) { m.userData.zone = zone; targets.push(m); } return m; }
        function label(text, sub, x, z, zone) {
            var c = document.createElement('canvas'); c.width = 512; c.height = 160; var g = c.getContext('2d');
            g.fillStyle = 'rgba(255,255,255,.94)'; g.strokeStyle = '#' + (COLOR[zone] || 0x16dd11).toString(16).padStart(6, '0'); g.lineWidth = 8; g.beginPath(); g.roundRect ? g.roundRect(6, 6, 500, 148, 40) : g.rect(6, 6, 500, 148); g.fill(); g.stroke();
            g.fillStyle = '#102A43'; g.font = '800 40px sans-serif'; g.textAlign = 'center'; g.fillText(text, 256, 72); g.fillStyle = '#0B7A0A'; g.font = '700 30px sans-serif'; g.fillText(sub, 256, 120);
            var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); s.scale.set(8, 2.5, 1); s.position.set(x, 7.5, z); s.renderOrder = 10; scene.add(s); s.userData.zone = zone; targets.push(s);
        }
        // pol + devorlar
        box(60, 0.3, 32, 0xd9d4c7, 0, -0.15, 0); box(60, 3, 0.3, 0xe9e6dc, 0, 1.5, -16.15); box(0.3, 3, 32, 0xe9e6dc, -30.15, 1.5, 0);
        box(0.3, 3, 11, 0xe9e6dc, 30.15, 1.5, 10.5); box(0.3, 3, 4, 0xe9e6dc, 30.15, 1.5, -14); // o'ng devor: dock eshiklari oralig'i ochiq
        var zones = {}; function zoneFloor(name, x0, x1, z0, z1) { var m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ color: COLOR[name], transparent: true, opacity: 0.16, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); m.userData.zone = name; scene.add(m); targets.push(m); zones[name] = m; }
        zoneFloor('reception', -30, -14, -16, 16); zoneFloor('storage', -14, 10, -16, 6); zoneFloor('quarantine', -14, 10, 6, 16); zoneFloor('dispatch', 10, 30, -16, 16);
        // 1) Qabul: rampa, tarozi, saralash stoli
        var ramp = box(5, 0.2, 7, 0x9ca3af, -29, 0.35, 0, 'reception'); ramp.rotation.z = 0.12; box(5, 0.5, 0.2, 0xfacc15, -28.5, 0.3, -3.6, 'reception'); box(5, 0.5, 0.2, 0xfacc15, -28.5, 0.3, 3.6, 'reception');
        box(5, 0.25, 3.6, 0x374151, -21, 0.13, -6, 'reception'); box(4.2, 0.08, 2.9, 0x6b7280, -21, 0.3, -6, 'reception'); box(0.5, 1.4, 0.4, 0x111827, -18.2, 0.8, -6, 'reception'); box(0.38, 0.22, 0.04, 0x16dd11, -18.2, 1.3, -5.78, 'reception');
        box(4.2, 0.12, 1.5, 0xcbd5e1, -21, 1.0, 6, 'reception'); [-1.8, 1.8].forEach(function (dx) { [-0.55, 0.55].forEach(function (dz) { box(0.12, 1, 0.12, 0x64748b, -21 + dx, 0.5, 6 + dz, 'reception'); }); });
        for (var i = 0; i < 6; i++) box(0.6, 0.4, 0.4, 0x22c55e, -22.5 + (i % 3) * 0.7, 1.26 + Math.floor(i / 3) * 0.4, 6, 'reception');
        for (i = 0; i < 8; i++) box(0.6, 0.4, 0.4, 0x22c55e, -26 + (i % 4) * 0.7, 0.2 + Math.floor(i / 4) * 0.4, -2, 'reception');
        // 2) Saqlash: po'lat stelajlar + poddon (GOST 21133-87) + yashil yashiklar (GOST 17812-72)
        var pallets = [], rackMat = M(0x2563eb), beamMat = M(0xf97316), post = new THREE.BoxGeometry(0.18, 4.6, 0.18), beam = new THREE.BoxGeometry(5.4, 0.14, 0.2);
        var rackGroup = new THREE.Group(); scene.add(rackGroup);
        for (var row = 0; row < 4; row++) for (var seg = 0; seg < 4; seg++) {
            var rx = -11.4 + seg * 5.8, rz = -14 + row * 4.2;
            [0, 2.7, 5.4].forEach(function (dx) { [-0.35, 0.35].forEach(function (dz) { var p = new THREE.Mesh(post, rackMat); p.position.set(rx + dx - 2.7, 2.3, rz + dz); rackGroup.add(p); p.userData.zone = 'storage'; targets.push(p); }); });
            for (var lv = 0; lv < 3; lv++) {
                [-0.35, 0.35].forEach(function (dz) { var b = new THREE.Mesh(beam, beamMat); b.position.set(rx, 0.7 + lv * 1.5, rz + dz); rackGroup.add(b); });
                for (var k = 0; k < 4; k++) pallets.push([rx - 2.0 + k * 1.35, 0.85 + lv * 1.5, rz]);
            }
        }
        var pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 0.16, 0.8), M(0xc08a4a), pallets.length), cm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.58, 0.4, 0.38), M(0x22c55e), pallets.length * 4), mt = new THREE.Matrix4(), ci = 0;
        pallets.forEach(function (p, n) { mt.setPosition(p[0], p[1], p[2]); pm.setMatrixAt(n, mt); for (var a = 0; a < 2; a++) for (var b2 = 0; b2 < 2; b2++) { mt.setPosition(p[0] - 0.3 + a * 0.6, p[1] + 0.28 + 0.0, p[2] - 0.2 + b2 * 0.4); cm.setMatrixAt(ci++, mt); } });
        pm.userData.zone = cm.userData.zone = 'storage'; scene.add(pm); scene.add(cm); targets.push(pm, cm);
        // 3) Karantin: sariq chiziq bilan ajratilgan hudud
        [[-2, 6.05, 24, 0.25], [-2, 15.9, 24, 0.25]].forEach(function (l) { box(l[2], 0.05, l[3], 0xfacc15, l[0], 0.06, l[1], 'quarantine'); });
        [[-13.9, 11, 0.25, 10], [9.9, 11, 0.25, 10]].forEach(function (l) { box(l[2], 0.05, l[3], 0xfacc15, l[0], 0.06, l[1], 'quarantine'); });
        for (i = 0; i < 12; i++) box(0.6, 0.4, 0.4, 0xf59e0b, -9 + (i % 6) * 0.75, 0.2 + Math.floor(i / 6) * 0.4, 11.5, 'quarantine'); box(1.6, 1.1, 0.1, 0xfacc15, 7, 1.4, 6.3, 'quarantine'); box(0.1, 1.4, 0.1, 0x374151, 7, 0.7, 6.3, 'quarantine');
        // 4) Jo'natish: rampa, refrijeratorli yuk mashinasi, yashil FIFO chiziqlari
        box(1.4, 0.5, 14, 0x9ca3af, 29.2, 0.25, -6, 'dispatch'); [-9, -3].forEach(function (z) { box(0.2, 2.2, 2.6, 0x475569, 30.2, 1.1, z, 'dispatch'); });
        var tz = -6; box(8, 1.7, 1.5, 0xf8fafc, 24, 1.35, tz, 'dispatch'); box(1.6, 1.2, 1.4, 0x2563eb, 18.8, 0.95, tz, 'dispatch'); box(1.5, 0.9, 0.3, 0x0ea5e9, 19.3, 1.9, tz, 'dispatch'); box(0.8, 0.8, 1.2, 0x94a3b8, 20.3, 2.0, tz, 'dispatch'); box(8, 0.1, 1.5, 0x16dd11, 24, 2.25, tz, 'dispatch');
        var wg = new THREE.CylinderGeometry(0.35, 0.35, 0.3, 14); [[19.2], [22], [26], [27.4]].forEach(function (a) { [-0.7, 0.7].forEach(function (dz) { var w = new THREE.Mesh(wg, M(0x111827)); w.rotation.x = Math.PI / 2; w.position.set(a[0], 0.35, tz + dz); scene.add(w); }); });
        var arrow = new THREE.Shape(); arrow.moveTo(0, -0.25); arrow.lineTo(1.2, -0.25); arrow.lineTo(1.2, -0.6); arrow.lineTo(2.2, 0); arrow.lineTo(1.2, 0.6); arrow.lineTo(1.2, 0.25); arrow.lineTo(0, 0.25); arrow.closePath();
        var ag = new THREE.ShapeGeometry(arrow), am = new THREE.MeshBasicMaterial({ color: 0x16dd11, side: THREE.DoubleSide });
        [4, 9, 13].forEach(function (z) { for (var a = 0; a < 5; a++) { var m = new THREE.Mesh(ag, am); m.rotation.x = -Math.PI / 2; m.position.set(11.5 + a * 3.3, 0.08, z - 6 + (z === 4 ? -2 : 0)); m.userData.zone = 'dispatch'; scene.add(m); targets.push(m); } });
        // belgilar
        label(T('QABUL'), "O'z DSt 8.003:2005", -22, -1, 'reception'); label(T('SAQLASH'), '+2.0°C | RH 90%', -2, -8, 'storage'); label(T('KARANTIN'), 'SanPIN / GOST 12.1.004', -2, 11, 'quarantine'); label(T("JO'NATISH"), 'FIFO · Dock', 20, 4, 'dispatch');

        // kamera: orbit + tween
        var cam = { t: new THREE.Vector3(0, 0, 0), r: 66, phi: 0.95, th: 0.35 }, tw = null, dirty = true, raf = 0, dead = false;
        function place() { var s = Math.sin(cam.phi); camera.position.set(cam.t.x + cam.r * s * Math.sin(cam.th), cam.t.y + cam.r * Math.cos(cam.phi), cam.t.z + cam.r * s * Math.cos(cam.th)); camera.lookAt(cam.t); }
        function fly(v) { var from = { x: cam.t.x, y: cam.t.y, z: cam.t.z, r: cam.r, phi: cam.phi, th: cam.th }; tw = { t0: performance.now(), d: 950, from: from, to: v }; dirty = true; }
        function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
        function step(now) {
            if (dead) return; raf = requestAnimationFrame(step);
            if (tw) { var k = Math.min(1, (now - tw.t0) / tw.d), e = ease(k), f = tw.from, v = tw.to; cam.t.set(f.x + (v.t[0] - f.x) * e, f.y + (v.t[1] - f.y) * e, f.z + (v.t[2] - f.z) * e); cam.r = f.r + (v.r - f.r) * e; cam.phi = f.phi + (v.phi - f.phi) * e; cam.th = f.th + (v.th - f.th) * e; dirty = true; if (k >= 1) tw = null; }
            if (dirty) { place(); renderer.render(scene, camera); dirty = false; }
        }
        function resize() { var w = host.clientWidth || 300, h = host.clientHeight || 300; renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; }
        var ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(host); else window.addEventListener('resize', resize);
        // sichqoncha / barmoq
        var pts = {}, moved = 0, pinch = 0, ray = new THREE.Raycaster(), cv = renderer.domElement;
        cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); pts[e.pointerId] = { x: e.clientX, y: e.clientY }; moved = 0; tw = null; });
        cv.addEventListener('pointermove', function (e) {
            var p = pts[e.pointerId]; if (!p) return; var ids = Object.keys(pts);
            if (ids.length === 2) { var o = pts[ids.find(function (i) { return +i !== e.pointerId; })]; var d = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (pinch) { cam.r = Math.max(10, Math.min(85, cam.r * pinch / d)); dirty = true; } pinch = d; p.x = e.clientX; p.y = e.clientY; return; }
            var dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
            cam.th -= dx * 0.006; cam.phi = Math.max(0.25, Math.min(1.35, cam.phi - dy * 0.005)); dirty = true;
        });
        function up(e) { var had = pts[e.pointerId]; delete pts[e.pointerId]; pinch = 0; if (had && moved < 6 && Object.keys(pts).length === 0) pick(e); }
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', function (e) { delete pts[e.pointerId]; pinch = 0; });
        cv.addEventListener('wheel', function (e) { e.preventDefault(); cam.r = Math.max(10, Math.min(85, cam.r * (1 + Math.sign(e.deltaY) * 0.08))); dirty = true; }, { passive: false });
        function pick(e) { var r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera); var hit = ray.intersectObjects(targets, false)[0]; if (hit && hit.object.userData.zone) onPick(hit.object.userData.zone); }
        resize(); raf = requestAnimationFrame(step); place();
        return {
            fly: function (name) { fly(ZONES[name].view); Object.keys(zones).forEach(function (k) { zones[k].material.opacity = k === name ? 0.38 : 0.16; }); dirty = true; },
            destroy: function () { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); else window.removeEventListener('resize', resize); renderer.dispose(); if (cv.parentNode) cv.parentNode.removeChild(cv); scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
        };
    }

    function close() { if (!ui) return; if (ui.api) ui.api.destroy(); ui.root.remove(); document.removeEventListener('keydown', ui.key); ui = null; document.documentElement.classList.remove('wh3-lock'); if (location.hash === '#warehouse') history.replaceState(null, '', location.pathname + location.search); }
    function select(name) {
        if (!ui) return; var z = ZONES[name]; ui.cur = name;
        ui.btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.z === name)); });
        ui.title.textContent = z.icon + ' ' + T(z.name); ui.std.textContent = T(z.std); ui.temp.textContent = T(z.temp);
        ui.list.replaceChildren(); z.req.forEach(function (r) { ui.list.appendChild(el('li', '', T(r))); });
        if (ui.api) ui.api.fly(name);
    }
    function open() {
        if (ui) return; document.documentElement.classList.add('wh3-lock');
        var root = el('div', 'wh3'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T('3D ombor maketi'));
        var top = el('div', 'wh3-top'); var h = el('div', 'wh3-h'); h.appendChild(el('strong', '', '🏭 ' + T('3D standart ombor maketi'))); var nw = el('span', 'ph-new g s', 'NEW'); h.appendChild(nw); top.appendChild(h);
        var x = el('button', 'wh3-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', T('Yopish')); x.onclick = close; top.appendChild(x); root.appendChild(top);
        var bar = el('div', 'wh3-bar'); var btns = ORDER.map(function (k) { var b = el('button', 'wh3-zb', T(BTN[k])); b.type = 'button'; b.dataset.z = k; b.onclick = function () { select(k); }; bar.appendChild(b); return b; }); root.appendChild(bar);
        var main = el('div', 'wh3-main'); var host = el('div', 'wh3-view'); var msg = el('div', 'wh3-msg', T('3D maket yuklanmoqda…')); host.appendChild(msg); main.appendChild(host);
        var side = el('aside', 'wh3-side'); var title = el('h3', 'wh3-t'); side.appendChild(title);
        function kv(k) { var d = el('div', 'wh3-kv'); d.appendChild(el('span', 'wh3-k', T(k))); var v = el('b', 'wh3-v'); d.appendChild(v); side.appendChild(d); return v; }
        var std = kv('Rasmiy standart'), temp = kv('Harorat rejimi'); side.appendChild(el('div', 'wh3-k wh3-rq', T('Metrologik va texnik talablar'))); var list = el('ul', 'wh3-list'); side.appendChild(list);
        var cab = el('button', 'wh3-cab', T('Omborxona kabinetiga o\'tish')); cab.type = 'button'; cab.onclick = function () { close(); if (typeof window.openWarehouse === 'function') window.openWarehouse(); }; side.appendChild(cab);
        main.appendChild(side); root.appendChild(main); document.body.appendChild(root);
        ui = { root: root, btns: btns, title: title, std: std, temp: temp, list: list, api: null, cur: 'overview', key: function (e) { if (e.key === 'Escape') close(); } };
        document.addEventListener('keydown', ui.key); select('overview'); x.focus();
        loadThree().then(function (THREE) { if (!ui) return; msg.remove(); ui.api = build(THREE, host, select); ui.api.fly(ui.cur); }).catch(function () {
            msg.textContent = T('3D maket yuklanmadi. Internetni tekshirib, qayta urinib ko\'ring.'); var r = el('button', 'wh3-cab', T('Qayta urinish')); r.type = 'button'; r.onclick = function () { loading = null; close(); open(); }; msg.appendChild(document.createElement('br')); msg.appendChild(r);
        });
    }
    window.openWarehouse3D = open;
    function route() { if (location.hash === '#warehouse') open(); }
    window.addEventListener('hashchange', route); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route); else route();
})();
