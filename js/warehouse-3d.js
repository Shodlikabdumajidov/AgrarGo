/* ===== AgrarGo Standartlashtirilgan Sovutkich Ombori (120×64 m): interaktiv 3D maket =====
 * Three.js (vendor/three.module.min.js) faqat maket ochilganda yuklanadi (sayt tezligiga ta'sir qilmaydi). 1 birlik = 2 m (bino 60×32 birlik).
 * Zonalar: Qabul va Metrologik Nazorat · Sovutkichli Saqlash · Karantin · Jo'natish rampasi. Zona bosilsa kamera silliq yaqinlashadi, yon panelda rasmiy standart chiqadi.
 */
(function () {
    'use strict';
    // Three.js r160 (MIT) o'zimizning serverdan beriladi (tashqi CDN va SRI'siz yuklash xavfi yo'q); faqat maket ochilganda import qilinadi
    var THREE_URL = new URL('vendor/three.module.min.js', document.baseURI).href;
    var T = function (s) { var a = Array.prototype.slice.call(arguments, 1); var f = window.T; if (f) return f.apply(null, [s].concat(a)); return String(s); };
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; }

    var ZONES = {
        overview: { name: "AgrarGo Standartlashtirilgan Sovutkich Ombori (120×64 m)", std: "O'z DSt 8.003:2005 · GOST 8.417 · GOST 21133-87 · GOST 17812-72", temp: '+2.0 °C | RH 90%', icon: '🏭',
            req: ["Bino 120×64 m: qabul, sovutkichli saqlash, karantin va jo'natish zonalari", "Har bir partiya QR-pasport bilan kuzatiladi (Brutto / Tara / Netto)", "Istalgan zonani bosing — kamera yaqinlashadi va rasmiy talablar chiqadi"],
            view: { t: [-1, 0, 3], r: 90, phi: 1.0, th: -0.45 } },
        reception: { name: "Qabul va Metrologik Nazorat Zonasi", std: "O'z DSt 8.003:2005 · GOST 8.417", temp: "+8…+12 °C (qabul vaqtida, 2 soatgacha)", icon: '⚖️',
            req: ["Platformali elektron tarozi har yili davlat qiyoslovidan o'tadi (±0.5%)", "Brutto − Tara = Netto: har bir yashik tortiladi", "Saralash stolida nav aniqlanadi (Oliy / 1-nav / 2-nav)", "Har bir partiyaga QR-pasport yorlig'i yopishtiriladi"],
            view: { t: [-23, 0, 1], r: 34, phi: 0.9, th: -0.7 } },
        storage: { name: "Sovutkichli Saqlash Stelajlari", std: "GOST 21133-87 poddonlar · GOST 17812-72 yashiklar", temp: '+2.0 °C | RH 90%', icon: '🧊',
            req: ["Ko'p qavatli po'lat stelaj: har qavatda standart poddon", "Harorat va namlik datchiklari jurnalga avtomatik yoziladi", "Netto vazn va partiya kodi stelaj yorlig'ida ko'rinadi", "Yashiklar GOST 17812-72 bo'yicha (600×400 mm, 20 kg)"],
            view: { t: [-2, 1.5, -7], r: 38, phi: 0.85, th: -0.5 } },
        quarantine: { name: "Karantin Zonasi", std: "SanPIN · GOST 12.1.004", temp: '+2 °C (alohida havo aylanishi)', icon: '⚠️',
            req: ["Sariq chiziq bilan ajratilgan alohida hudud: ruxsatsiz kirish taqiqlanadi", "Nuqsoni 10% dan yuqori yoki shubhali partiyalar shu yerda turadi", "Laboratoriya xulosasigacha partiya jo'natilmaydi", "Yong'in xavfsizligi: GOST 12.1.004 talablari"],
            view: { t: [-2, 0, 11], r: 23, phi: 0.9, th: 0.25 } },
        dispatch: { name: "Jo'natish Rampasi (Dispatch Dock)", std: "FIFO · GOST 17812-72 · e-BOL", temp: '+2…+6 °C (refrijerator)', icon: '🚚',
            req: ["FIFO: avval kelgan partiya avval jo'natiladi (poldagi yashil yo'nalish chiziqlari)", "Refrijeratorli yuk mashinasi harorati yuklashdan oldin tekshiriladi", "Yuklash oldidan Netto va QR-pasport skanerlanadi", "Jo'natish e-BOL yuk xati bilan rasmiylashtiriladi"],
            view: { t: [21, 0, 4], r: 36, phi: 0.85, th: -0.6 } }
    };
    ZONES.lab = { name: "Sifat Laboratoriyasi va Admin Ofisi", std: "GOST 8.417 · O'z DSt 8.003:2005", temp: "+18…+22 °C (ish xonasi)", icon: '🔬',
        req: ["Namuna olinadi va nav (Oliy / 1-nav / 2-nav) laboratoriyada tasdiqlanadi", "Karantindagi partiyalar bo'yicha xulosa shu yerda chiqariladi", "Tarozi qiyoslash va QR-pasport hujjatlari admin ofisida ko'rib chiqiladi"],
        view: { t: [20, 0, -12], r: 27, phi: 0.9, th: -0.35 } };
    var ORDER = ['overview', 'reception', 'storage', 'quarantine', 'dispatch'];
    var BTN = { overview: 'Umumiy ko\'rinish', reception: 'Qabul va Metrologiya', storage: 'Sovutkichli saqlash', quarantine: 'Karantin', dispatch: "Jo'natish rampasi" };
    var COLOR = { reception: 0x38bdf8, storage: 0x16dd11, quarantine: 0xfacc15, dispatch: 0xa78bfa };

    var ui = null, three = null, loading = null;

    function loadThree() { if (three) return Promise.resolve(three); if (!loading) loading = import(/* webpackIgnore: true */ THREE_URL).then(function (m) { three = m; return m; }); return loading; }

    function build(THREE, host, onPick) {
        var BG = 0xf1eee4, i;
        var scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 150, 300);
        var camera = new THREE.PerspectiveCamera(40, 1, 0.5, 500);
        var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        // Past quvvatli qurilma (<=4 yadro): soyasiz yengil rejim. DPR hamma joyda 1.5 bilan cheklanadi (lite'da 1).
        var LITE = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LITE ? 1 : 1.5));
        renderer.shadowMap.enabled = !LITE; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
        host.appendChild(renderer.domElement); renderer.domElement.style.touchAction = 'none';
        // Yorug'lik: yumshoq quyosh + atrof-muhit + osmon/yer gemisferasi
        scene.add(new THREE.AmbientLight(0xffffff, 0.35));
        scene.add(new THREE.HemisphereLight(0xeaf3ff, 0xcfc6b2, 0.75));
        var sun = new THREE.DirectionalLight(0xfff3dc, 1.35); sun.position.set(38, 64, 34); sun.castShadow = !LITE;
        sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
        var sc = sun.shadow.camera; sc.left = -62; sc.right = 62; sc.top = 42; sc.bottom = -42; sc.near = 10; sc.far = 170; scene.add(sun);

        var targets = [], mats = {};
        function S(c, o) { var k = c + (o ? JSON.stringify(o) : ''); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.72, metalness: 0.05 }, o || {}))); }
        var STEEL = { roughness: 0.45, metalness: 0.25 }, GLASS = { transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false };
        function tag(m, zone) { if (zone) { m.userData.zone = zone; targets.push(m); } return m; }
        function box(w, h, d, c, x, y, z, zone, o) {
            var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? S(c, o) : c); m.position.set(x, y, z);
            m.castShadow = h > 0.12 && !(o && o.transparent); m.receiveShadow = true; scene.add(m); return tag(m, zone);
        }
        function cyl(r, h, c, x, y, z, o, rx, rz, zone) {
            var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), typeof c === 'number' ? S(c, o) : c); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; m.castShadow = true; m.receiveShadow = true; scene.add(m); return tag(m, zone);
        }
        function canvasTex(w, h, draw, rx, ry) { var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4; return t; }
        function label(text, sub, x, y, z, zone) {
            var c = document.createElement('canvas'); c.width = 512; c.height = 160; var g = c.getContext('2d');
            g.fillStyle = 'rgba(255,255,255,.95)'; g.strokeStyle = '#' + (COLOR[zone] || 0x16dd11).toString(16).padStart(6, '0'); g.lineWidth = 8; g.beginPath(); if (g.roundRect) g.roundRect(6, 6, 500, 148, 40); else g.rect(6, 6, 500, 148); g.fill(); g.stroke();
            g.fillStyle = '#102A43'; g.font = '800 38px sans-serif'; g.textAlign = 'center'; g.fillText(text, 256, 72); g.fillStyle = '#0B7A0A'; g.font = '700 28px sans-serif'; g.fillText(sub, 256, 120);
            var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, toneMapped: false })); s.scale.set(8.6, 2.7, 1); s.position.set(x, y, z); s.renderOrder = 10; scene.add(s); return tag(s, zone);
        }

        // ---------- Tashqi maydon va pol (och kulrang sanoat betoni, kengaytma choklari) ----------
        var apronTex = canvasTex(256, 256, function (g, w, h) { g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, w, h); for (var i = 0; i < 700; i++) { g.fillStyle = 'rgba(0,0,0,' + Math.random() * 0.05 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, 16, 9);
        var apron = new THREE.Mesh(new THREE.PlaneGeometry(116, 66), new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.95 })); apron.rotation.x = -Math.PI / 2; apron.position.y = -0.2; apron.receiveShadow = true; scene.add(apron);
        var floorTex = canvasTex(512, 512, function (g, w, h) { g.fillStyle = '#d5d7d8'; g.fillRect(0, 0, w, h); for (var i = 0; i < 1400; i++) { g.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.08 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } g.strokeStyle = 'rgba(80,86,92,.45)'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2); }, 7.5, 4);
        var floor = new THREE.Mesh(new THREE.BoxGeometry(60, 0.3, 32), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.38, metalness: 0.1 })); floor.position.set(0, -0.15, 0); floor.receiveShadow = true; scene.add(floor);
        var hazTex = canvasTex(64, 64, function (g, w, h) { g.fillStyle = '#facc15'; g.fillRect(0, 0, w, h); g.fillStyle = '#111827'; for (var i = -2; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, h); g.lineTo(i * 32 + 16, h); g.lineTo(i * 32 + 16 + h, 0); g.lineTo(i * 32 + h, 0); g.closePath(); g.fill(); } }, 1, 1);
        function strip(cx, cz, len, wid, alongX, haz) { // sariq-qora xavfsizlik / sariq chiziq
            var t = hazTex.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, Math.round(len / 0.7)), 1);
            var m = new THREE.Mesh(new THREE.PlaneGeometry(len, wid), haz ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
            m.rotation.x = -Math.PI / 2; if (!alongX) m.rotation.z = Math.PI / 2; m.position.set(cx, 0.05, cz); scene.add(m); return m;
        }
        var zones = {};
        function zoneFloor(name, x0, x1, z0, z1) { var m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ color: COLOR[name], transparent: true, opacity: 0.1, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); scene.add(m); tag(m, name); zones[name] = m; }
        zoneFloor('reception', -30, -14, -16, 16); zoneFloor('storage', -14, 10, -16, 6); zoneFloor('quarantine', -14, 10, 6, 16); zoneFloor('dispatch', 10, 30, -9, 16);

        // ---------- Bino karkasi: kesimli (cutaway) devorlar, ustunlar, tom fermalari ----------
        var WALL = S(0xdcdedf, { roughness: 0.85 }), WALLCAP = S(0xb7bbbf), H = 6, WT = 0.4;
        function wallZ(z, x0, x1, h, y0) { box(x1 - x0, h, WT, WALL, (x0 + x1) / 2, (y0 || 0) + h / 2, z); }
        function wallX(x, z0, z1, h, y0) { box(WT, h, z1 - z0, WALL, x, (y0 || 0) + h / 2, (z0 + z1) / 2); }
        function wallXopen(x, z0, z1, ops, h, lintelH) { // eshik oraliqlari bilan devor
            var cur = z0; ops.forEach(function (o) { var a = o[0] - o[1] / 2, b = o[0] + o[1] / 2; if (a > cur) wallX(x, cur, a, h); cur = b; if (lintelH) wallX(x, a, b, h - lintelH, lintelH); }); if (cur < z1) wallX(x, cur, z1, h);
        }
        wallZ(-16.2, -30.4, 30.4, H);                                 // shimol (orqa) devor — to'liq balandlik 12 m
        var DOCKS = [[-3, 3.6], [4, 3.6], [11, 3.6]];
        wallXopen(30.2, -16, 16, DOCKS, 3.8, 3.2);                    // sharq devor (kesim, 7.6 m) — 3 ta yuklash darvozasi
        wallZ(16.2, -30.4, 30.4, 0.9); wallXopen(-30.2, -16, 16, [[0, 3.6]], 0.9);   // janub va g'arb — kesim (past devor)
        box(60.8, 0.12, 0.5, WALLCAP, 0, 0.96, 16.2); box(0.5, 0.12, 32, WALLCAP, -30.2, 0.96, 0);
        // yuqori shisha lenta (shimol devor ichida)
        for (var wx = -26; wx <= 26; wx += 8) box(5, 1.3, 0.1, S(0x9ccbe4, GLASS), wx, 4.7, -15.95, null, GLASS);
        // ustunlar
        var bars = [];
        function bar(a, b, t) { bars.push([a, b, t]); }
        for (var cz = -16; cz <= 16; cz += 8) bar([30, 0, cz], [30, 5.3, cz], 0.35);
        for (var cx = -30; cx <= 30; cx += 10) bar([cx, 0, -16], [cx, 5.3, -16], 0.4);
        // tom fermalari (Warren truss): har 6 birlikda
        for (var tx = -27; tx <= 27; tx += 6) {
            var top = function (z) { return 5.95 + (1 - Math.abs(z) / 16) * 0.8; };
            for (var zi = -16; zi < 16; zi += 4) {
                bar([tx, 5.2, zi], [tx, 5.2, zi + 4], 0.16);
                bar([tx, top(zi), zi], [tx, top(zi + 4), zi + 4], 0.16);
                bar([tx, 5.2, zi], [tx, top(zi), zi], 0.1);
                if (((zi + 16) / 4) % 2 === 0) bar([tx, 5.2, zi], [tx, top(zi + 4), zi + 4], 0.09); else bar([tx, top(zi), zi], [tx, 5.2, zi + 4], 0.09);
            }
            bar([tx, 5.2, 16], [tx, top(16), 16], 0.1);
            if (tx === -27 || tx === 27) { bar([tx, 5.2, -16], [tx, 5.2, -16], 0); }
        }
        [-12, -4, 4, 12].forEach(function (pz) { bar([-30, 6.15 + (1 - Math.abs(pz) / 16) * 0.8, pz], [30, 6.15 + (1 - Math.abs(pz) / 16) * 0.8, pz], 0.1); });
        bars = bars.filter(function (b) { return b[2] > 0; });
        var barMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), S(0x8b96a2, { roughness: 0.55, metalness: 0.2 }), bars.length), dum = new THREE.Object3D();
        bars.forEach(function (b, i) { var A = new THREE.Vector3().fromArray(b[0]), B = new THREE.Vector3().fromArray(b[1]); dum.position.copy(A).add(B).multiplyScalar(0.5); dum.scale.set(b[2], b[2], A.distanceTo(B)); dum.lookAt(B); dum.updateMatrix(); barMesh.setMatrixAt(i, dum.matrix); });
        barMesh.castShadow = true; barMesh.receiveShadow = true; scene.add(barMesh);
        // ---------- Yuklash darvozalari (germetik), refrijeratorli yuk mashinasi ----------
        DOCKS.forEach(function (d, i) {
            var z = d[0];
            box(0.6, 3.2, 0.3, 0x1f2937, 29.95, 1.6, z - 1.95); box(0.6, 3.2, 0.3, 0x1f2937, 29.95, 1.6, z + 1.95); box(0.6, 0.3, 4.2, 0x1f2937, 29.95, 3.35, z);   // germetik zichlagich
            box(0.12, 0.9, d[1] - 0.2, 0xe5e7eb, 30.05, 2.75, z, null, { metalness: 0.3 });                                                                              // yarim ko'tarilgan rolik eshik
            box(0.7, 0.5, 3.6, 0xf59e0b, 28.9, 0.25, z, 'dispatch'); box(0.8, 0.2, 0.3, 0x111827, 30.6, 0.9, z - 1.6); box(0.8, 0.2, 0.3, 0x111827, 30.6, 0.9, z + 1.6);
            cyl(0.07, 0.35, 0x16dd11, 29.7, 3.7, z + 1.95 + (i % 2 ? 0 : 0), null, 0, 0); // chiroq (yashil — bo'sh)
        });
        function truck(opts) { // opts: x0 (orqa tomon), z, dir (+1 sharqqa, -1 g'arbga), L (kuzov uzunligi), reefer
            var d = opts.dir, z = opts.z, L = opts.L, x0 = opts.x0, cx = x0 + d * L / 2, W = 1.35;
            box(L, 1.5, W, 0xf8fafc, cx, 1.55, z, opts.zone, { roughness: 0.4 }); box(L, 0.35, W - 0.1, 0x374151, cx, 0.62, z);
            if (opts.reefer) { box(L - 0.2, 0.18, W + 0.02, 0x16dd11, cx, 1.7, z); box(0.5, 1.0, W - 0.3, 0xcbd5e1, x0 + d * (L - 0.2), 2.5, z, null, STEEL); box(0.1, 0.7, W - 0.5, 0x475569, x0 + d * (L - 0.45), 2.5, z); }
            else box(L - 0.2, 0.14, W + 0.02, 0x2563eb, cx, 1.4, z);
            var cabX = x0 + d * (L + 0.75); box(1.3, 1.25, W - 0.05, opts.reefer ? 0x1d4ed8 : 0xf8fafc, cabX, 1.2, z); box(0.9, 0.55, W - 0.12, 0x60a5fa, cabX + d * 0.28, 1.55, z, null, { roughness: 0.1, metalness: 0.3 }); box(0.1, 0.4, 0.3, 0xfef08a, cabX + d * 0.66, 0.8, z - 0.45); box(0.1, 0.4, 0.3, 0xfef08a, cabX + d * 0.66, 0.8, z + 0.45);
            var wm = S(0x111827, { roughness: 0.9 }); [x0 + d * 0.8, x0 + d * 1.35, x0 + d * (L - 0.6), cabX + d * 0.1, cabX - d * 0.1].forEach(function (wx) { [-0.62, 0.62].forEach(function (dz) { cyl(0.34, 0.26, wm, wx, 0.34, z + dz, null, Math.PI / 2); }); });
        }
        truck({ x0: 30.9, z: 4, dir: 1, L: 7, reefer: true, zone: 'dispatch' });
        truck({ x0: -30.9, z: 0, dir: -1, L: 4.4, reefer: false, zone: 'reception' });
        // g'arbiy darvoza: dock leveler + bufer
        box(1.9, 0.14, 3.2, 0x9ca3af, -29.5, 0.22, 0, 'reception', STEEL); box(0.2, 0.3, 3.2, 0xfacc15, -28.55, 0.15, 0); box(0.3, 0.3, 0.4, 0x111827, -30.7, 0.5, -1.7); box(0.3, 0.3, 0.4, 0x111827, -30.7, 0.5, 1.7);

        // ---------- Gorizontal belgilar: sariq-qora chiziqlar, FIFO yo'nalish strelkalari ----------
        strip(-22, -2.4, 15, 0.45, true, true); strip(-22, 2.4, 15, 0.45, true, true);          // qabul yo'lagi (darvozadan tarozigacha)
        strip(-2, 6.4, 23.6, 0.3, true, true); strip(-2, 15.5, 23.6, 0.3, true, true); strip(-13.6, 11, 9.2, 0.3, false, true); strip(9.6, 11, 9.2, 0.3, false, true); // karantin
        var arrow = new THREE.Shape(); arrow.moveTo(0, -0.22); arrow.lineTo(1.2, -0.22); arrow.lineTo(1.2, -0.58); arrow.lineTo(2.2, 0); arrow.lineTo(1.2, 0.58); arrow.lineTo(1.2, 0.22); arrow.lineTo(0, 0.22); arrow.closePath();
        var ag = new THREE.ShapeGeometry(arrow), am = new THREE.MeshBasicMaterial({ color: 0x16dd11, side: THREE.DoubleSide });
        function fifo(x, z, rot) { var m = new THREE.Mesh(ag, am); m.rotation.x = -Math.PI / 2; m.rotation.z = rot || 0; m.position.set(x, 0.07, z); scene.add(m); tag(m, 'dispatch'); }
        for (var fx = -12; fx <= 6; fx += 3.6) fifo(fx, -3.6, 0);                // stelaj yo'lagi bo'ylab
        for (fx = 11.5; fx <= 26; fx += 3.6) { fifo(fx, 0, 0); fifo(fx, 9, 0); }  // jo'natish zonasi
        fifo(-14.6, -3.6, 0); fifo(-17.5, -3.6, 0);

        // ---------- 1) Qabul va tortish (O'z DSt 8.003:2005) ----------
        box(4.4, 0.22, 3.6, 0x374151, -21, 0.11, -7, 'reception', STEEL);           // platformali tarozi
        box(4.0, 0.06, 3.2, 0x9ca3af, -21, 0.25, -7, 'reception', { roughness: 0.5, metalness: 0.2 });
        [[-23, -8.8], [-19, -8.8], [-23, -5.2], [-19, -5.2]].forEach(function (p) { box(0.3, 0.3, 0.3, 0xfacc15, p[0], 0.18, p[1], 'reception'); });
        box(0.35, 1.5, 0.35, 0x111827, -18.4, 0.85, -7, 'reception'); box(0.9, 0.55, 0.08, 0x0f172a, -18.4, 1.55, -6.8, 'reception'); box(0.76, 0.4, 0.04, 0x16dd11, -18.4, 1.55, -6.74, 'reception', { emissive: 0x16dd11, emissiveIntensity: 0.55 });
        box(1.0, 0.4, 0.5, 0xa16207, -21, 0.65, -7, 'reception');                  // tortilayotgan poddon
        for (var q = 0; q < 6; q++) box(0.4, 0.3, 0.28, 0x22c55e, -21.2 + (q % 3) * 0.42 - 0.2, 0.98 + Math.floor(q / 3) * 0.3, -7 + 0.05, 'reception');
        [-27, -23, -19].forEach(function (tx2) {                                    // 3 ta zanglamaydigan saralash stoli
            box(3.4, 0.12, 1.5, S(0xe7ebee, STEEL), tx2, 1.0, 8.5, 'reception'); box(3.2, 0.08, 1.3, S(0xc3cbd2, STEEL), tx2, 0.45, 8.5, 'reception');
            [-1.5, 1.5].forEach(function (dx) { [-0.6, 0.6].forEach(function (dz) { box(0.1, 1.0, 0.1, S(0xb8c0c8, STEEL), tx2 + dx, 0.5, 8.5 + dz, 'reception'); }); });
            for (var k = 0; k < 4; k++) box(0.52, 0.28, 0.4, 0x22c55e, tx2 - 1.0 + k * 0.66, 1.2, 8.5 - 0.3 + (k % 2) * 0.55, 'reception');
        });
        // kirishdagi poddonlar va yuk aravachasi
        [[-26, -3], [-26, 3.5]].forEach(function (p) { box(1.0, 0.16, 0.7, 0xc08a4a, p[0], 0.2, p[1], 'reception'); for (var a = 0; a < 3; a++) for (var b = 0; b < 2; b++) box(0.46, 0.3, 0.32, (a + b) % 3 === 0 ? 0x374151 : 0x22c55e, p[0] - 0.25 + b * 0.5, 0.43 + a * 0.3, p[1], 'reception'); });
        box(0.35, 0.1, 1.5, 0xdc2626, -24, 0.12, 5, 'reception'); box(0.35, 0.1, 1.5, 0xdc2626, -23.4, 0.12, 5, 'reception'); box(0.1, 0.9, 0.1, 0xdc2626, -24.1, 0.55, 4.2, 'reception');

        // ---------- 2) Ko'p qavatli sovutkichli stelajlar (+2°C | RH 90%), GOST 21133-87 / GOST 17812-72 ----------
        var LEVELS = 5, LH = 0.92, pallets = [], rackMat = S(0x2563eb, { roughness: 0.55, metalness: 0.15 }), beamMat = S(0xf97316, { roughness: 0.55, metalness: 0.1 });
        var post = new THREE.BoxGeometry(0.16, LEVELS * LH + 0.5, 0.16), beam = new THREE.BoxGeometry(5.4, 0.14, 0.14);
        var nPost = 16 * 6 * 2, posts = new THREE.InstancedMesh(post, rackMat, nPost), nBeam = 16 * LEVELS * 2, beams = new THREE.InstancedMesh(beam, beamMat, nBeam), pi = 0, bi = 0, mt = new THREE.Matrix4();
        for (var row = 0; row < 4; row++) for (var seg = 0; seg < 4; seg++) {
            var rx = -11.4 + seg * 5.8, rz = -14 + row * 3.9;
            [0, 1].forEach(function (end) { [-0.34, 0.34].forEach(function (dz) { mt.setPosition(rx + (end ? 2.7 : -2.7), (LEVELS * LH + 0.5) / 2, rz + dz); posts.setMatrixAt(pi++, mt); }); });
            for (var lv = 0; lv < LEVELS; lv++) {
                [-0.34, 0.34].forEach(function (dz) { mt.setPosition(rx, 0.55 + lv * LH, rz + dz); beams.setMatrixAt(bi++, mt); });
                for (var k = 0; k < 6; k++) pallets.push([rx - 2.25 + k * 0.9, 0.7 + lv * LH, rz, (row + seg + lv + k) % 7]);
            }
        }
        posts.count = pi; beams.count = bi; [posts, beams].forEach(function (m) { m.castShadow = true; m.receiveShadow = true; scene.add(m); tag(m, 'storage'); });
        var pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.86, 0.12, 0.6), S(0xb98748, { roughness: 0.9 }), pallets.length);
        var CR = new THREE.BoxGeometry(0.4, 0.26, 0.28), cG = new THREE.InstancedMesh(CR, S(0x2fb344, { roughness: 0.55 }), pallets.length * 6), cD = new THREE.InstancedMesh(CR, S(0x3f4650, { roughness: 0.55 }), pallets.length * 3), gi = 0, di = 0;
        pallets.forEach(function (p, n) {
            mt.setPosition(p[0], p[1], p[2]); pm.setMatrixAt(n, mt);
            if (p[3] === 6) return; // bo'sh o'rin
            var dark = p[3] === 2 || p[3] === 5;
            for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var l = 0; l < 2; l++) {
                mt.setPosition(p[0] - 0.21 + a * 0.42, p[1] + 0.19 + l * 0.27, p[2] - 0.15 + b * 0.3);
                if (dark) { if (di < cD.count) cD.setMatrixAt(di++, mt); } else if (gi < cG.count) cG.setMatrixAt(gi++, mt);
            }
        });
        cG.count = gi; cD.count = di; [pm, cG, cD].forEach(function (m) { m.castShadow = true; m.receiveShadow = true; scene.add(m); tag(m, 'storage'); });
        // sovutkich bo'limi izolyatsion devori + osma havo sovutkich agregatlari (Overhead Evaporator Units)
        var PANEL = S(0xe4eef5, { transparent: true, opacity: 0.5, roughness: 0.4, depthWrite: false });
        box(0.35, 5.4, 15, PANEL, 10, 2.7, -8.5, 'storage', { transparent: true, opacity: 0.5, roughness: 0.4, depthWrite: false }); box(0.35, 5.4, 4, PANEL, 10, 2.7, 4, 'storage', { transparent: true, opacity: 0.5, roughness: 0.4, depthWrite: false });
        [-13, -8, -3].forEach(function (ez) {
            box(0.9, 0.95, 3.4, 0xf3f6f8, 9.3, 4.55, ez, 'storage', { roughness: 0.4, metalness: 0.15 }); box(0.1, 0.5, 3.0, 0x94a3b8, 9.3, 3.95, ez, 'storage', STEEL);
            [-1.05, 0, 1.05].forEach(function (dz) { // 3 ta ventilyator
                cyl(0.4, 0.06, 0x1f2937, 8.82, 4.55, ez + dz, null, 0, Math.PI / 2, 'storage');
                var ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 20), S(0xcbd5e1, STEEL)); ring.rotation.y = Math.PI / 2; ring.position.set(8.8, 4.55, ez + dz); scene.add(ring); tag(ring, 'storage');
                for (var bl = 0; bl < 4; bl++) { var b2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.34), S(0x64748b, STEEL)); b2.position.set(8.78, 4.55, ez + dz); b2.rotation.x = bl * Math.PI / 4; b2.translateZ(0); scene.add(b2); }
            });
            [-1.4, 1.4].forEach(function (dz) { cyl(0.04, 0.9, 0x64748b, 9.3, 5.2, ez + dz); }); // osma tortqilar
        });
        // forklift (sariq-qora): stelajlar oralig'ida va jo'natish zonasida
        function forklift(x, z, rot, loaded) {
            var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
            function p(w, h, d, c, px, py, pz, o) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? S(c, o) : c); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
            p(1.5, 0.55, 0.9, 0xfacc15, 0, 0.55, 0); p(0.55, 0.65, 0.9, 0x111827, -0.65, 0.78, 0); p(0.8, 0.12, 0.8, 0x1f2937, 0.05, 0.9, 0); p(0.4, 0.5, 0.7, 0x374151, -0.2, 1.1, 0);
            [[-0.55, -0.4], [-0.55, 0.4], [0.5, -0.4], [0.5, 0.4]].forEach(function (a) { p(0.08, 1.15, 0.08, 0x111827, a[0] + 0.12, 1.45, a[1] * 0.9); });
            p(1.0, 0.07, 0.95, 0xfacc15, 0.05, 2.0, 0);
            p(0.12, 1.9, 0.12, 0x111827, 0.85, 1.05, -0.3); p(0.12, 1.9, 0.12, 0x111827, 0.85, 1.05, 0.3); p(0.14, 0.12, 0.8, 0x111827, 0.86, 1.5, 0);
            p(0.8, 0.07, 0.14, 0x4b5563, 1.25, 0.28, -0.28); p(0.8, 0.07, 0.14, 0x4b5563, 1.25, 0.28, 0.28);
            [[-0.5, -0.5], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]].forEach(function (a) { var w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 14), S(0x111827, { roughness: 0.9 })); w.rotation.x = Math.PI / 2; w.position.set(a[0], 0.26, a[1] * 0.85); w.castShadow = true; g.add(w); });
            if (loaded) { p(0.9, 0.12, 0.6, 0xb98748, 1.25, 0.4, 0); for (var a = 0; a < 2; a++) for (var b = 0; b < 2; b++) for (var l = 0; l < 2; l++) p(0.4, 0.26, 0.28, 0x2fb344, 1.04 + a * 0.42, 0.59 + l * 0.27, -0.15 + b * 0.3); }
        }
        forklift(-3.5, -3.6, 0.25, true); forklift(17, 13, Math.PI * 0.9, false);

        // ---------- 3) Karantin (sariq chiziq, aylanma ustunlar, belgi) ----------
        for (i = 0; i < 3; i++) for (var j = 0; j < 4; j++) { box(0.86, 0.12, 0.6, 0xb98748, -10 + j * 1.2, 0.18, 10.5 + i * 1.5, 'quarantine'); for (var l2 = 0; l2 < 2; l2++) box(0.8, 0.5, 0.56, 0xf59e0b, -10 + j * 1.2, 0.5 + l2 * 0.5, 10.5 + i * 1.5, 'quarantine'); }
        [[-13.6, 6.4], [9.6, 6.4], [-13.6, 15.5], [9.6, 15.5], [-2, 6.4], [-2, 15.5]].forEach(function (p) { cyl(0.1, 1.1, 0xfacc15, p[0], 0.55, p[1], null, 0, 0, 'quarantine'); cyl(0.105, 0.2, 0x111827, p[0], 0.7, p[1], null, 0, 0, 'quarantine'); });
        box(1.7, 1.1, 0.1, 0xfacc15, 6, 1.5, 6.5, 'quarantine'); box(0.12, 1.5, 0.12, 0x374151, 6, 0.75, 6.5, 'quarantine'); box(1.2, 0.18, 0.04, 0x111827, 6, 1.5, 6.56, 'quarantine');

        // ---------- 4) Yuqori burchak: Sifat laboratoriyasi va Admin (shisha devorli xonalar) ----------
        function room(x0, x1, z0, z1, floorC) {
            box(x1 - x0, 0.1, z1 - z0, floorC, (x0 + x1) / 2, 0.05, (z0 + z1) / 2, 'lab');
            var GL = S(0xa8d4ec, GLASS), FR = S(0x475569, STEEL), h = 3.3;
            box(0.08, h, z1 - z0, GL, x0, h / 2, (z0 + z1) / 2, 'lab', GLASS); box(0.08, h, z1 - z0, GL, x1, h / 2, (z0 + z1) / 2, 'lab', GLASS); box(x1 - x0, h, 0.08, GL, (x0 + x1) / 2, h / 2, z1, 'lab', GLASS);
            [x0, x1].forEach(function (xx) { [z0, z1].forEach(function (zz) { box(0.14, h, 0.14, FR, xx, h / 2, zz); }); }); box(x1 - x0, 0.12, 0.14, FR, (x0 + x1) / 2, h, z1); box(0.14, 0.12, z1 - z0, FR, x0, h, (z0 + z1) / 2); box(0.14, 0.12, z1 - z0, FR, x1, h, (z0 + z1) / 2);
        }
        room(11.2, 19.4, -15.8, -9.2, 0xe5e9ec); room(20.6, 29.8, -15.8, -9.2, 0xd9c9a8);
        // laboratoriya: stollar, asboblar, shkaf
        box(6.6, 0.1, 1.1, S(0xf1f5f9, STEEL), 15.2, 1.05, -11.4, 'lab'); box(6.4, 0.9, 0.9, 0xcbd5e1, 15.2, 0.5, -11.4, 'lab'); box(6.6, 0.1, 1.1, S(0xf1f5f9, STEEL), 15.2, 1.05, -14, 'lab'); box(6.4, 0.9, 0.9, 0xcbd5e1, 15.2, 0.5, -14, 'lab');
        [[12.8, -11.4], [14.6, -14]].forEach(function (p) { box(0.5, 0.12, 0.4, 0x111827, p[0], 1.17, p[1], 'lab'); cyl(0.07, 0.4, 0x94a3b8, p[0], 1.45, p[1] - 0.05, STEEL, 0, 0, 'lab'); }); // mikroskop
        box(0.9, 0.5, 0.6, 0xe2e8f0, 16.4, 1.35, -11.4, 'lab'); box(0.7, 0.3, 0.04, 0x16dd11, 16.4, 1.37, -11.1, 'lab', { emissive: 0x16dd11, emissiveIntensity: 0.5 });  // namlik/vazn analizatori
        for (i = 0; i < 4; i++) cyl(0.09, 0.3, i % 2 ? 0xfacc15 : 0x38bdf8, 17.2 + i * 0.28, 1.25, -14, { transparent: true, opacity: 0.8 }, 0, 0, 'lab'); // kolbalar
        box(1.1, 2.4, 0.8, 0xe2e8f0, 18.6, 1.2, -15.3, 'lab'); box(0.9, 1.1, 0.04, 0x93c5fd, 18.6, 1.5, -14.9, 'lab', { transparent: true, opacity: 0.5 });
        // admin: kompyuter stollari, monitorlar, kreslolar
        [[22.6, -14.4], [25.8, -14.4], [28.2, -11.2]].forEach(function (p, n) {
            box(2.4, 0.1, 1.1, 0x8b6b3d, p[0], 0.95, p[1], 'lab'); box(0.1, 0.9, 1.0, 0x6b5330, p[0] - 1.1, 0.5, p[1], 'lab'); box(0.1, 0.9, 1.0, 0x6b5330, p[0] + 1.1, 0.5, p[1], 'lab');
            box(0.8, 0.5, 0.05, 0x0f172a, p[0], 1.35, p[1] - 0.25, 'lab'); box(0.72, 0.42, 0.03, 0x38bdf8, p[0], 1.35, p[1] - 0.21, 'lab', { emissive: 0x38bdf8, emissiveIntensity: 0.6 }); box(0.1, 0.3, 0.1, 0x475569, p[0], 1.1, p[1] - 0.25, 'lab');
            cyl(0.28, 0.1, 0x1f2937, p[0], 0.6, p[1] + 1.0, null, 0, 0, 'lab'); cyl(0.04, 0.5, 0x6b7280, p[0], 0.3, p[1] + 1.0, null, 0, 0, 'lab'); box(0.5, 0.55, 0.1, 0x1f2937, p[0], 0.95, p[1] + 1.28, 'lab');
        });

        // ---------- 5) Jo'natish: shtrix-kod/QR skanerlash liniyasi va yorliqlash stansiyasi ----------
        box(7.4, 0.35, 1.1, 0x374151, 17.4, 0.35, 4.5, 'dispatch', STEEL); box(7.2, 0.06, 0.95, 0x9aa4af, 17.4, 0.55, 4.5, 'dispatch', STEEL);
        for (i = 0; i < 18; i++) cyl(0.06, 0.95, 0x6b7280, 14.0 + i * 0.4, 0.58, 4.5, STEEL, Math.PI / 2, 0, 'dispatch');
        [0, 1, 2].forEach(function (n) { for (var l3 = 0; l3 < 2; l3++) box(0.5, 0.26, 0.36, l3 ? 0x2fb344 : 0x3f4650, 14.8 + n * 1.2, 0.76, 4.5, 'dispatch'); });
        [3.8, 5.2].forEach(function (zz) { box(0.14, 1.8, 0.14, 0x1f2937, 17.9, 1.0, zz, 'dispatch'); }); box(0.14, 0.14, 1.6, 0x1f2937, 17.9, 1.95, 4.5, 'dispatch'); box(0.04, 1.2, 1.2, 0xef4444, 17.9, 1.2, 4.5, 'dispatch', { transparent: true, opacity: 0.28, emissive: 0xef4444, emissiveIntensity: 0.8, depthWrite: false }); // skaner arkasi + lazer
        box(1.6, 0.1, 0.8, S(0xe7ebee, STEEL), 21.4, 1.0, 6.2, 'dispatch'); box(0.1, 0.95, 0.7, S(0xb8c0c8, STEEL), 20.7, 0.5, 6.2, 'dispatch'); box(0.1, 0.95, 0.7, S(0xb8c0c8, STEEL), 22.1, 0.5, 6.2, 'dispatch'); box(0.6, 0.4, 0.05, 0x0f172a, 21.4, 1.35, 6.0, 'dispatch'); box(0.5, 0.3, 0.03, 0x16dd11, 21.4, 1.35, 6.03, 'dispatch', { emissive: 0x16dd11, emissiveIntensity: 0.5 });
        // jo'natishga tayyor poddonlar
        [[13, 12.5], [14.4, 12.5], [13, 14.2]].forEach(function (p) { box(1.0, 0.14, 0.7, 0xb98748, p[0], 0.18, p[1], 'dispatch'); for (var a = 0; a < 3; a++) for (var b = 0; b < 2; b++) box(0.46, 0.28, 0.32, 0x2fb344, p[0] - 0.25 + b * 0.5, 0.39 + a * 0.28, p[1], 'dispatch'); });

        // ---------- Ishchilar (hi-vis) ----------
        function worker(x, z, rot, vest) {
            var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
            function p(geo, c, y) { var m = new THREE.Mesh(geo, S(c)); m.position.y = y; m.castShadow = true; g.add(m); }
            p(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 10), 0x1e293b, 0.35); p(new THREE.CylinderGeometry(0.2, 0.17, 0.62, 12), vest, 1.0); p(new THREE.SphereGeometry(0.15, 12, 10), 0xd6a77a, 1.45); p(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xfacc15, 1.5);
        }
        worker(-24.5, -5, 0.8, 0xa3e635); worker(-22.5, 6.3, Math.PI, 0xfb923c); worker(-18, 6.6, Math.PI, 0xa3e635); worker(-26, 1, -0.6, 0xfb923c); worker(21.4, 7.2, 0, 0xa3e635); worker(-6, 11, 2.2, 0xfb923c);

        // ---------- Belgilar ----------
        label(T('QABUL'), "O'z DSt 8.003:2005", -22, 9.5, -1.5, 'reception'); label(T('SAQLASH'), '+2.0°C | RH 90%', -2, 10, -9, 'storage'); label(T('KARANTIN'), 'SanPIN / GOST 12.1.004', -2, 5, 12, 'quarantine'); label(T("JO'NATISH"), 'FIFO · Dock', 21, 7, 9.5, 'dispatch'); label(T('SIFAT LABORATORIYASI'), T('QC Lab'), 15.3, 6.2, -12.5, 'lab'); label('ADMIN', 'Office', 25.2, 6.2, -12.5, 'lab'); label(T("FIFO YO'NALISHI"), T('FIFO FLOW'), -4, 3, -3.6, 'dispatch');

        // ---------- Statik meshlarni birlashtirish (draw call'ni kamaytirish) ----------
        // Bir xil material + zona + soya bayrog'iga ega oddiy meshlar bitta BufferGeometry'ga yig'iladi (dunyo matritsasi geometriyaga yoziladi).
        // Sahna statik (kadr faqat kamera o'zgarganda chiziladi), shuning uchun animatsiya buzilmaydi; zona bo'yicha tanlash (pick) saqlanadi.
        (function mergeStatic() {
            scene.updateMatrixWorld(true);
            var groups = {}, order = [];
            scene.traverse(function (o) {
                if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || !o.geometry || !o.geometry.attributes.position) return;
                var key = [o.material.uuid, o.userData.zone || '', o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.renderOrder].join('|');
                if (!groups[key]) { groups[key] = []; order.push(key); }
                groups[key].push(o);
            });
            order.forEach(function (key) {
                var list = groups[key]; if (list.length < 2) return;
                var first = list[0], nv = 0, ni = 0, geos = list.map(function (m) {
                    var g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
                    nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; return g;
                });
                var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), vo = 0, io = 0;
                geos.forEach(function (g) {
                    var c = g.attributes.position.count; pos.set(g.attributes.position.array, vo * 3);
                    if (g.attributes.normal) nor.set(g.attributes.normal.array, vo * 3);
                    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
                    if (g.index) { for (var k = 0; k < g.index.count; k++) idx[io + k] = g.index.array[k] + vo; io += g.index.count; }
                    else { for (var j = 0; j < c; j++) idx[io + j] = vo + j; io += c; }
                    vo += c; g.dispose();
                });
                var mg = new THREE.BufferGeometry();
                mg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); mg.setIndex(new THREE.BufferAttribute(idx, 1));
                var mesh = new THREE.Mesh(mg, first.material); mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
                if (first.userData.zone) mesh.userData.zone = first.userData.zone;
                list.forEach(function (m) {
                    var ti = targets.indexOf(m); if (ti >= 0) targets.splice(ti, 1);
                    if (m.parent) m.parent.remove(m); m.geometry.dispose();
                });
                scene.add(mesh); if (mesh.userData.zone) targets.push(mesh);
            });
        })();

        // kamera: orbit + tween
        var cam = { t: new THREE.Vector3(0, 1, 0), r: 76, phi: 0.98, th: -0.5 }, tw = null, dirty = true, raf = 0, dead = false;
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
            if (ids.length === 2) { var o = pts[ids.find(function (i) { return +i !== e.pointerId; })]; var d = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (pinch) { cam.r = Math.max(10, Math.min(110, cam.r * pinch / d)); dirty = true; } pinch = d; p.x = e.clientX; p.y = e.clientY; return; }
            var dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
            cam.th -= dx * 0.006; cam.phi = Math.max(0.25, Math.min(1.35, cam.phi - dy * 0.005)); dirty = true;
        });
        function up(e) { var had = pts[e.pointerId]; delete pts[e.pointerId]; pinch = 0; if (had && moved < 6 && Object.keys(pts).length === 0) pick(e); }
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', function (e) { delete pts[e.pointerId]; pinch = 0; });
        cv.addEventListener('wheel', function (e) { e.preventDefault(); cam.r = Math.max(10, Math.min(110, cam.r * (1 + Math.sign(e.deltaY) * 0.08))); dirty = true; }, { passive: false });
        function pick(e) { var r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera); var hit = ray.intersectObjects(targets, false)[0]; if (hit && hit.object.userData.zone) onPick(hit.object.userData.zone); }
        resize(); raf = requestAnimationFrame(step); place();
        return {
            fly: function (name) { fly(ZONES[name].view); Object.keys(zones).forEach(function (k) { zones[k].material.opacity = k === name ? 0.3 : 0.1; }); dirty = true; },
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
