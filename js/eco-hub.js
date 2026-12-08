/* ===== AgrarGo Ekotizim Xabi: interaktiv izometrik xarita (Interactive Isometric Ecosystem Map) =====
 * Markazda 3D halqali AgrarGo logotipi (yashil #16DD11 / oltin #FACC15 / qora #111827), undan 6 tomonga izometrik yo'llar va
 * ularning uchida 6 ta 3D izometrik ob'ekt: Farm, Warehouse, Driver, ELD GPS, Market, Hub & Escrow.
 * Hamma narsa shu fayldagi kichik izometrik chizish yordamchilari (box/poly/tree...) bilan SVG ko'rinishida quriladi: rasm fayl yo'q.
 * Yo'llar bo'ylab yorug'lik impulslari va mini yuk mashinalari (SMIL animateMotion) harakatlanadi; prefers-reduced-motion'da statik.
 * Hover / fokus / bosish: ob'ekt translateY(-6px) ko'tariladi, #16DD11 nur bilan ajraladi, pastda Soft Claymorphism kartochkada to'liq tavsif va tezkor kirish tugmasi.
 * Mobil (< 768px): ixcham markaziy logo + 6 ta bosiladigan ob'ekt (2 ustunli grid). Matnlar T() orqali (uz/ru/en), til almashganda qayta chiziladi.
 */
(function () {
    'use strict';
    var root = document.getElementById('eco-root');
    if (!root) return;

    function T() { var f = window.T; if (f) return f.apply(null, arguments); var a = Array.prototype.slice.call(arguments, 1); return String(arguments[0]).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); }
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var NS = 'http://www.w3.org/2000/svg';

    // ---------- Izometrik yordamchilar: x -> o'ngga-pastga, y -> chapga-pastga, z -> yuqoriga ----------
    var TW = 26, TH = 13, TZ = 24;
    function P(x, y, z) { return [(x - y) * TW, (x + y) * TH - (z || 0) * TZ]; }
    function pt(a) { return a[0].toFixed(1) + ',' + a[1].toFixed(1); }
    function poly(pts, fill, extra) { return '<polygon points="' + pts.map(function (p) { return pt(P(p[0], p[1], p[2])); }).join(' ') + '" fill="' + fill + '"' + (extra || '') + '/>'; }
    /** To'g'ri burchakli prizma: ko'rinadigan 3 yoq — tepa, chap-old (y+d) va o'ng-old (x+w). c = [tepa, chap, o'ng] */
    function box(x, y, z, w, d, h, c, extra) {
        return poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], c[0], extra)
            + poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], c[1], extra)
            + poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], c[2], extra);
    }
    function onLeft(x0, x1, z0, z1, y, fill) { return poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill); } // chap-old yoq (y = const)
    function onRight(y0, y1, z0, z1, x, fill) { return poly([[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]], fill); } // o'ng-old yoq (x = const)
    function ell(p, rx, ry, fill, extra) { return '<ellipse cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra || '') + '/>'; }
    function line(a, b, stroke, w, extra) { var p = P(a[0], a[1], a[2]), q = P(b[0], b[1], b[2]); return '<line x1="' + p[0].toFixed(1) + '" y1="' + p[1].toFixed(1) + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round"' + (extra || '') + '/>'; }

    var C = {
        green: ['#16DD11', '#0FB00C', '#0B8A09'], gold: ['#FACC15', '#D9A90A', '#B88A06'], dark: ['#374151', '#1F2937', '#111827'],
        wall: ['#FBF9F6', '#E9E3D2', '#D6CEB6'], asphalt: ['#5A616D', '#434A56', '#363C47'], glass: ['#9FB6C9', '#6F8CA6', '#587691'],
        slab: ['#EEF6E8', '#CFE0C5', '#B9CDAE'], slabGrey: ['#E6EAF0', '#C5CCD6', '#AEB7C3'], soil: ['#D9C58A', '#B8A468', '#9C8A55'], roof: ['#4B5563', '#374151', '#2B323D'], brown: ['#8A5A2B', '#6E4620', '#5A3818']
    };
    function slab(c) { return box(0, 0, 0, 4, 4, .35, c || C.slab); }
    function tree(x, y, big) {
        var s = big ? 1.15 : 1, b = P(x, y, .35), t = P(x, y, 1.15);
        return box(x - .1, y - .1, .35, .2, .2, .75, C.brown)
            + ell([t[0] + 2, t[1] + 4], 15 * s, 13 * s, '#0B8A09') + ell(t, 15 * s, 13 * s, '#16DD11') + ell([t[0] - 4, t[1] - 4], 7 * s, 5 * s, '#7CF076', ' opacity=".7"')
            + ell([t[0] - 6, t[1] + 2], 2.6, 2.6, '#FACC15') + ell([t[0] + 6, t[1] - 3], 2.6, 2.6, '#FACC15') + ell([t[0] + 3, t[1] + 7], 2.6, 2.6, '#EF4444');
    }
    function wheel(p, r) { return ell(p, r, r * 1.05, '#111827') + ell(p, r * .45, r * .5, '#9CA3AF'); }

    // ---------- 6 ta 3D izometrik ob'ekt (har biri 4x4 plitada, markazi (0, 0) ga keltiriladi) ----------
    function artFarm() {
        var s = slab(C.slab);
        s += poly([[.4, .4, .36], [2.7, .4, .36], [2.7, 3.6, .36], [.4, 3.6, .36]], '#CDB96F');
        for (var i = 0; i < 5; i++) s += box(.55 + i * .43, .5, .36, .22, 3.0, .16, C.green);
        s += tree(3.35, .8, true) + tree(3.4, 2.1, false) + tree(3.2, 3.3, true);
        s += box(.35, 3.62, .35, .9, .26, .5, C.wall) + box(.35, 3.62, .85, .9, .26, .1, C.gold); // kichik dala qutisi
        return s;
    }
    function artWarehouse() {
        var s = slab(C.slabGrey);
        s += box(.55, .6, .35, 3.0, 2.8, 1.7, C.wall);
        var ze = 2.05, zr = 2.75, y0 = .5, y1 = 3.5, ym = 2.0, x0 = .45, x1 = 3.65;
        s += poly([[x1, y0, ze], [x1, y1, ze], [x1, ym, zr]], C.wall[2]);
        s += poly([[x0, ym, zr], [x1, ym, zr], [x1, y1, ze], [x0, y1, ze]], '#4B5563');
        s += poly([[x0, y0, ze], [x1, y0, ze], [x1, ym, zr], [x0, ym, zr]], '#5A6472', ' opacity=".0"');
        s += box(1.0, 1.55, zr - .1, .6, .45, .32, ['#F3F4F6', '#CBD5E1', '#94A3B8']) + box(2.1, 1.55, zr - .1, .6, .45, .32, ['#F3F4F6', '#CBD5E1', '#94A3B8']);
        // darvozalar (chap-old yoq) va qor parchasi (o'ng-old yoq)
        s += onLeft(.85, 1.65, .35, 1.35, 3.4, C.green[0]) + onLeft(2.05, 2.85, .35, 1.35, 3.4, C.green[0]);
        for (var k = 1; k < 5; k++) { s += line([.85, 3.4, .35 + k * .2], [1.65, 3.4, .35 + k * .2], '#0B8A09', 1.2) + line([2.05, 3.4, .35 + k * .2], [2.85, 3.4, .35 + k * .2], '#0B8A09', 1.2); }
        var f = P(3.55, 2.0, 1.2), sn = '';
        for (var a = 0; a < 3; a++) { var ang = a * Math.PI / 3, dx = Math.cos(ang) * 11, dy = Math.sin(ang) * 11; sn += '<line x1="' + (f[0] - dx) + '" y1="' + (f[1] - dy) + '" x2="' + (f[0] + dx) + '" y2="' + (f[1] + dy) + '" stroke="#16DD11" stroke-width="2.6" stroke-linecap="round"/>'; }
        s += ell(f, 15, 15, '#111827') + sn;
        s += onRight(.9, 1.5, 1.3, 1.65, 3.55, '#9FB6C9') + onRight(2.5, 3.1, 1.3, 1.65, 3.55, '#9FB6C9');
        return s;
    }
    function truck(x, y, cab, trailer) {
        var s = box(x, y, .5, 2.15, 1.0, 1.0, trailer || C.wall);
        s += onLeft(x + .1, x + 2.05, .85, .95, y + 1.0, '#16DD11');
        s += box(x + 2.2, y + .05, .5, .85, .9, .72, cab || C.gold) + onRight(y + .12, y + .9, .85, 1.15, x + 3.05, '#9FB6C9');
        s += wheel(P(x + .55, y + 1.0, .5), 6) + wheel(P(x + 1.5, y + 1.0, .5), 6) + wheel(P(x + 2.75, y + 1.0, .5), 6);
        return s;
    }
    function artDriver() {
        var s = slab(C.asphalt);
        s += poly([[.3, 1.95, .36], [3.9, 1.95, .36], [3.9, 2.05, .36], [.3, 2.05, .36]], '#FACC15', ' opacity=".9"');
        s += truck(.45, .45, C.gold, C.wall) + truck(.45, 2.45, C.green, ['#F3F4F6', '#DDE3EA', '#C3CBD5']);
        s += box(3.6, 1.9, .35, .22, .22, .4, C.gold) + box(3.6, 3.7, .35, .22, .22, .4, C.gold);
        return s;
    }
    function artEld() {
        var s = slab(C.slabGrey);
        // xarita to'ri va marshrut
        for (var i = 1; i < 4; i++) s += line([i, .1, .36], [i, 3.9, .36], '#C3CDD8', 1) + line([.1, i, .36], [3.9, i, .36], '#C3CDD8', 1);
        var r = [[.5, 3.4], [1.4, 3.4], [1.4, 2.4], [2.6, 2.4], [2.6, 1.0], [3.5, 1.0]].map(function (p) { return pt(P(p[0], p[1], .37)); }).join(' ');
        s += '<polyline points="' + r + '" fill="none" stroke="#FACC15" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
        // geolokatsiya belgisi (pin)
        var pp = P(2.6, 1.0, 1.45), base = P(2.6, 1.0, .37);
        s += '<polygon points="' + (pp[0] - 11) + ',' + (pp[1] + 6) + ' ' + (pp[0] + 11) + ',' + (pp[1] + 6) + ' ' + base[0] + ',' + base[1] + '" fill="#0B8A09"/>' + ell(pp, 15, 15, '#16DD11') + ell(pp, 6, 6, '#FBF9F6');
        // sun'iy yo'ldosh antennasi
        s += box(.45, .45, .35, .22, .22, 1.1, C.dark);
        var d = P(.56, .56, 1.55); s += '<ellipse cx="' + d[0] + '" cy="' + d[1] + '" rx="25" ry="13" transform="rotate(-28 ' + d[0] + ' ' + d[1] + ')" fill="#FBF9F6" stroke="#111827" stroke-width="3"/>' + ell([d[0] + 2, d[1] - 2], 4, 4, '#16DD11');
        // suzuvchi yo'ldosh
        var sp = P(2.1, 1.9, 3.1);
        s += '<g class="eco-float"><g transform="translate(' + sp[0] + ' ' + sp[1] + ')"><polygon points="-30,-6 -10,-12 -10,0 -30,6" fill="#16DD11" stroke="#0B8A09" stroke-width="1.5"/><polygon points="30,-6 10,-12 10,0 30,6" fill="#16DD11" stroke="#0B8A09" stroke-width="1.5"/><rect x="-9" y="-12" width="18" height="18" rx="3" fill="#FBF9F6" stroke="#111827" stroke-width="2.5"/><circle cx="0" cy="-3" r="4" fill="#FACC15"/></g></g>';
        s += '<path class="eco-sig" d="M' + (sp[0] - 12) + ',' + (sp[1] + 14) + ' Q' + ((sp[0] + pp[0]) / 2 - 20) + ',' + ((sp[1] + pp[1]) / 2) + ' ' + (pp[0] - 4) + ',' + (pp[1] - 22) + '" fill="none" stroke="#16DD11" stroke-width="2.4" stroke-dasharray="4 6" stroke-linecap="round"/>';
        return s;
    }
    function artMarket() {
        var s = slab(C.slab);
        s += box(.5, .55, .35, 3.0, 2.5, 1.5, C.wall);
        for (var i = 0; i < 6; i++) s += poly([[.5 + i * .5, 3.05, 1.85], [1 + i * .5, 3.05, 1.85], [1 + i * .5, 3.65, 1.45], [.5 + i * .5, 3.65, 1.45]], i % 2 ? '#FBF9F6' : '#16DD11');
        s += onLeft(.85, 1.55, .35, 1.25, 3.05, '#6F8CA6') + onLeft(2.1, 3.1, .85, 1.3, 3.05, '#9FB6C9');
        s += box(.9, 1.4, 1.85, 1.6, .16, .5, C.dark);
        var t = P(1.7, 1.55, 2.12); s += '<text x="' + t[0].toFixed(1) + '" y="' + (t[1] + 4).toFixed(1) + '" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="11" fill="#FACC15" transform="skewY(26.5)" style="transform-origin:' + t[0] + 'px ' + t[1] + 'px"></text>';
        s += tree(3.5, 3.3, false);
        var cart = P(3.2, 2.7, .35); s += '<g transform="translate(' + cart[0] + ' ' + (cart[1] - 6) + ')"><rect x="-8" y="-9" width="16" height="9" rx="1.5" fill="#FACC15"/><circle cx="-5" cy="3" r="2.4" fill="#111827"/><circle cx="5" cy="3" r="2.4" fill="#111827"/></g>';
        return s;
    }
    function artHub() {
        var s = slab(C.slabGrey);
        s += box(.55, .55, .35, 2.9, 2.9, .5, C.wall);
        s += box(1.15, 1.15, .85, 1.7, 1.7, 2.6, C.dark);
        for (var r = 0; r < 4; r++) for (var c = 0; c < 2; c++) {
            var z0 = 1.2 + r * .58, yy = 1.2 + c * .8;
            s += onLeft(1.25 + c * .8, 1.75 + c * .8, z0, z0 + .32, 2.85, r % 2 ? '#FACC15' : '#9FB6C9') + onRight(yy, yy + .5, z0, z0 + .32, 2.85, r % 2 ? '#9FB6C9' : '#FACC15');
        }
        s += box(1.5, 1.5, 3.45, 1.0, 1.0, .22, C.green);
        s += box(1.95, 1.95, 3.67, .1, .1, .9, C.dark);
        var a = P(2.0, 2.0, 4.65); s += ell(a, 5, 5, '#16DD11') + '<path d="M' + (a[0] - 14) + ',' + (a[1] + 4) + ' Q' + a[0] + ',' + (a[1] - 12) + ' ' + (a[0] + 14) + ',' + (a[1] + 4) + '" fill="none" stroke="#16DD11" stroke-width="2.4" stroke-linecap="round"/>';
        // oltin qalqon (Escrow) va 24/7
        var sh = P(2.0, 2.85, 1.45);
        s += '<path d="M' + sh[0] + ',' + (sh[1] - 20) + ' L' + (sh[0] + 17) + ',' + (sh[1] - 13) + ' L' + (sh[0] + 17) + ',' + (sh[1] + 3) + ' Q' + (sh[0] + 17) + ',' + (sh[1] + 16) + ' ' + sh[0] + ',' + (sh[1] + 22) + ' Q' + (sh[0] - 17) + ',' + (sh[1] + 16) + ' ' + (sh[0] - 17) + ',' + (sh[1] + 3) + ' L' + (sh[0] - 17) + ',' + (sh[1] - 13) + ' Z" fill="#FACC15" stroke="#111827" stroke-width="2.4"/><path d="M' + (sh[0] - 7) + ',' + sh[1] + ' L' + (sh[0] - 2) + ',' + (sh[1] + 6) + ' L' + (sh[0] + 8) + ',' + (sh[1] - 6) + '" fill="none" stroke="#111827" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>';
        var b = P(3.6, 3.7, .35); s += '<g transform="translate(' + b[0] + ' ' + (b[1] - 18) + ')"><rect x="-22" y="-10" width="44" height="20" rx="10" fill="#111827"/><text x="0" y="5" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="12" fill="#16DD11">24/7</text></g>';
        return s;
    }

    var NODES = [
        { key: 'farm', title: 'AgrarGo Farm', sub: "Dalalar va Bog'lar", art: artFarm, color: '#16DD11',
          text: "Fermerlar o'z hosilini yerdan turib, bozor narxida to'g'ridan-to'g'ri do'konlarga taklif qiladi. Mevali bog' va ekin maydonidan daromad vositachisiz dehqon hamyoniga tushadi.", cta: 'Fermer sifatida boshlash',
          go: function () { if (typeof openRolePage === 'function') openRolePage('FARMER'); } },
        { key: 'warehouse', title: 'Warehouse Storage', sub: 'Zamonaviy sovutkichli ombor', art: artWarehouse, color: '#16DD11',
          text: "Multi-haroratli agro-xab: hosil sifatli saqlanadi va saralanadi. Mavsumiy narx tushganda hosilni yo'qotmasdan, qulay vaqtda sotish imkoniyati.", cta: 'Omborxonani ochish',
          go: function () { if (typeof window.openWarehouse3D === 'function') window.openWarehouse3D(); else if (typeof openWarehouse === 'function') openWarehouse(); } },
        { key: 'driver', title: 'AgrarGo Driver', sub: 'Yuk transporti parki', art: artDriver, color: '#FACC15',
          text: "Refrijerator va yuk mashinalari parki: bo'sh reyslarni toping, o'z narxingizni taklif qiling. Tezkor va xavfsiz yetkazish, yo'l haqi kafolatli.", cta: "Haydovchi bo'lish",
          go: function () { if (typeof openRolePage === 'function') openRolePage('DRIVER'); } },
        { key: 'eld', title: 'ELD GPS & Live-Tracking', sub: "Sun'iy yo'ldosh va xarita", art: artEld, color: '#16DD11',
          text: "Real vaqtdagi GPS kuzatuv, ELD xarita va Telegram Live-Location nazorati: yuk qayerdaligini har daqiqada ko'ring.", cta: 'Xaritani ochish',
          go: function () { if (typeof openEld === 'function') openEld(); } },
        { key: 'market', title: 'AgrarGo Market', sub: "Supermarket va do'konlar", art: artMarket, color: '#FACC15',
          text: "Shahardagi B2B xaridorlar va savdo tarmoqlari: sifatli hosilni to'g'ridan-to'g'ri fermerdan oling, PIN-kod bilan qabul qiling.", cta: "Katalogga o'tish",
          go: function () { if (typeof openCatalog === 'function') openCatalog(); } },
        { key: 'hub', title: 'AgrarGo Hub & Escrow', sub: "24/7 dispetcherlik va xavfsiz to'lov", art: artHub, color: '#16DD11',
          text: "Markaziy dispetcherlik 24/7 qo'llab-quvvatlaydi. Pul Escrow'da saqlanadi va yuk PIN-kod bilan topshirilgach fermerga o'tadi.", cta: "Aloqaga chiqish",
          go: function () { var c = document.getElementById('contact'); if (c) c.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); } }
    ];

    // ---------- Markaziy 3D halqali logotip ----------
    function logoArt() {
        var s = box(-3.5, -3.5, 0, 7, 7, .42, ['#FBF9F6', '#E3DCCB', '#CFC6AC']);
        s += '<g transform="translate(0 -8)">';
        var seg = [['#16DD11', '#0B8A09', 0], ['#FACC15', '#B88A06', 33.33], ['#111827', '#000000', 66.66]];
        for (var d = 16; d >= 0; d -= 2) seg.forEach(function (g) { s += '<ellipse cx="0" cy="' + d + '" rx="116" ry="58" fill="none" stroke="' + g[1] + '" stroke-width="27" pathLength="100" stroke-dasharray="31.4 68.6" stroke-dashoffset="' + (-g[2]) + '"/>'; });
        seg.forEach(function (g) { s += '<ellipse cx="0" cy="0" rx="116" ry="58" fill="none" stroke="' + g[0] + '" stroke-width="27" pathLength="100" stroke-dasharray="31.4 68.6" stroke-dashoffset="' + (-g[2]) + '"/>'; });
        s += '<ellipse cx="0" cy="0" rx="98" ry="49" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2" pathLength="100" stroke-dasharray="90 10"/>';
        s += ell([0, 3], 86, 43, '#E9E3D2') + ell([0, 0], 86, 43, '#FBF9F6');
        s += '<g transform="translate(0 -17)"><path d="M0,-17 C17,-14 23,4 0,19 C-23,4 -17,-14 0,-17 Z" fill="#0B8A09" transform="translate(2 3)"/><path d="M0,-17 C17,-14 23,4 0,19 C-23,4 -17,-14 0,-17 Z" fill="#16DD11"/><path d="M0,-12 L0,15" stroke="#FBF9F6" stroke-width="2" stroke-linecap="round"/><path d="M0,-2 L8,-9 M0,5 L9,-2 M0,-2 L-8,-9" stroke="#FBF9F6" stroke-width="1.6" stroke-linecap="round"/></g>';
        s += '<image href="images/newlogo-brand.png" x="-52" y="3" width="104" height="25.5" preserveAspectRatio="xMidYMid meet"/>';
        s += '</g>';
        return s;
    }

    // ---------- Xarita (desktop / planshet) ----------
    var VBW = 1200, VBH = 740, CX = 600, CY = 372;
    var POS = [[-366, -108], [0, -226], [366, -108], [366, 112], [0, 232], [-366, 112]]; // markazdan siljish (izometrik elips bo'ylab)
    function roadD(nx, ny) {
        var dx = nx - CX, dy = ny - CY, a = dx / 4 + dy / 2, b = dx / 4 - dy / 2;
        var m = (dy >= 0) ? [CX + 2 * a, CY + a] : [CX + 2 * b, CY - b];
        return 'M' + CX + ' ' + CY + ' L' + m[0].toFixed(1) + ' ' + m[1].toFixed(1) + ' L' + nx + ' ' + ny;
    }
    var truckSprite = '<g class="eco-truck-s"><rect x="-17" y="-13" width="23" height="13" rx="2" fill="#FBF9F6" stroke="#111827" stroke-width="1.6"/><rect x="-17" y="-5" width="23" height="2.4" fill="#16DD11"/><rect x="7" y="-10" width="11" height="10" rx="2" fill="#FACC15" stroke="#111827" stroke-width="1.6"/><circle cx="-10" cy="0.5" r="3.2" fill="#111827"/><circle cx="3" cy="0.5" r="3.2" fill="#111827"/><circle cx="13" cy="0.5" r="3.2" fill="#111827"/></g>';
    function buildMap() {
        var svg = '<svg class="eco-map" viewBox="0 0 ' + VBW + ' ' + VBH + '" role="group" aria-label="' + esc(T('AgrarGo ekotizim xaritasi')) + '" xmlns="' + NS + '"><defs><radialGradient id="eco-ground" cx="50%" cy="50%" r="55%"><stop offset="0%" stop-color="#16DD11" stop-opacity=".16"/><stop offset="100%" stop-color="#16DD11" stop-opacity="0"/></radialGradient></defs>';
        svg += '<ellipse cx="' + CX + '" cy="' + CY + '" rx="560" ry="330" fill="url(#eco-ground)"/>';
        var paths = NODES.map(function (n, i) { return roadD(CX + POS[i][0], CY + POS[i][1]); });
        // yo'llar (3D qalinlik, asfalt, o'rta chiziq, oqim chiziqlari)
        paths.forEach(function (d, i) {
            svg += '<g class="eco-road" data-i="' + i + '"><path d="' + d + '" transform="translate(0 7)" fill="none" stroke="#2A303B" stroke-width="34" stroke-linejoin="round" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="#4A525F" stroke-width="34" stroke-linejoin="round" stroke-linecap="round"/><path d="' + d + '" fill="none" stroke="#FBF9F6" stroke-opacity=".55" stroke-width="2" stroke-dasharray="12 12" stroke-linejoin="round"/><path class="eco-flow" d="' + d + '" fill="none" stroke="#16DD11" stroke-width="5" stroke-dasharray="4 22" stroke-linecap="round" stroke-linejoin="round"/></g>';
        });
        // impulslar (data packets) va mini yuk mashinalari
        var motion = '';
        paths.forEach(function (d, i) {
            var left = POS[i][0] < 0;
            if (!reduce) {
                for (var k = 0; k < 2; k++) motion += '<circle class="eco-pulse" r="5.5" fill="' + (k ? '#FACC15' : '#16DD11') + '"><animateMotion dur="' + (3.4 + i * .2) + 's" begin="' + (k * 1.7 + i * .35).toFixed(2) + 's" repeatCount="indefinite" path="' + d + '" keyPoints="0;1" keyTimes="0;1" calcMode="linear"/></circle>';
                motion += '<g class="eco-truck"><g transform="scale(' + (left ? -1 : 1) + ' 1)">' + truckSprite + '</g><animateMotion dur="' + (8 + i * .6) + 's" begin="' + (i * .9).toFixed(2) + 's" repeatCount="indefinite" path="' + d + '" calcMode="linear"/></g>';
            } else { // reduced-motion: harakatsiz, yo'l o'rtasida turgan mashina
                motion += '<g class="eco-truck eco-static" data-path="' + d + '"><g transform="scale(' + (left ? -1 : 1) + ' 1)">' + truckSprite + '</g></g>';
            }
        });
        svg += '<g class="eco-motion" aria-hidden="true">' + motion + '</g>';
        svg += '<g class="eco-center" aria-hidden="true" transform="translate(' + CX + ' ' + (CY + 20) + ')">' + logoArt() + '</g>';
        // ob'ektlar (pastdagilari keyin chiziladi)
        var order = NODES.map(function (n, i) { return i; }).sort(function (a, b) { return POS[a][1] - POS[b][1]; });
        order.forEach(function (i) {
            var n = NODES[i], nx = CX + POS[i][0], ny = CY + POS[i][1];
            var w = Math.max(150, (T(n.title).length * 10.6 + 34));
            svg += '<g class="eco-node" data-i="' + i + '" role="button" tabindex="0" aria-pressed="false" aria-label="' + esc(T(n.title) + ' — ' + T(n.sub)) + '" transform="translate(' + nx + ' ' + ny + ')">'
                + '<polygon class="eco-hit" points="-110,-4 -64,-128 64,-128 110,-4 0,62" fill="transparent"/>'
                + '<g class="eco-art"><g transform="translate(0 -52)">' + n.art() + '</g></g>'
                + '<g class="eco-label" transform="translate(0 78)"><rect x="' + (-w / 2) + '" y="-17" width="' + w + '" height="34" rx="17"/><text x="0" y="6" text-anchor="middle">' + esc(T(n.title)) + '</text></g></g>';
        });
        return svg + '</svg>';
    }
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    // ---------- DOM ----------
    var state = { i: 0 }, els = {};
    // Har bir ob'ektning haqiqiy o'lchami (bbox) bir marta o'lchanadi: kichik rasmlar (mobil kartochka, ma'lumot kartochkasi) ortiqcha bo'sh joysiz ko'rinadi
    var BB = null;
    function measure() {
        if (BB) return BB;
        var m = document.createElementNS(NS, 'svg'); m.setAttribute('width', '10'); m.setAttribute('height', '10'); m.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none';
        document.body.appendChild(m);
        BB = NODES.map(function (n) { m.innerHTML = '<g>' + n.art() + '</g>'; var b = m.firstChild.getBBox(); return { x: b.x, y: b.y, w: b.width, h: b.height }; });
        m.remove(); return BB;
    }
    function tileSvg(i) {
        var b = measure()[i], pad = 14;
        return '<svg class="eco-tile-art" viewBox="' + (b.x - pad).toFixed(0) + ' ' + (b.y - 52 - pad).toFixed(0) + ' ' + (b.w + 2 * pad).toFixed(0) + ' ' + (b.h + 2 * pad).toFixed(0) + '" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false"><g transform="translate(0 -52)">' + NODES[i].art() + '</g></svg>';
    }
    function miniLogo() { return '<svg class="eco-logo-mini" viewBox="-215 -95 430 200" aria-hidden="true" focusable="false"><g transform="translate(0 20)">' + logoArt() + '</g></svg>'; }

    function build() {
        root.innerHTML = '';
        var board = document.createElement('div'); board.className = 'eco-board';
        board.innerHTML = '<div class="eco-mapwrap">' + buildMap() + '</div>'
            + '<div class="eco-mobile"><div class="eco-logo-wrap">' + miniLogo() + '</div><div class="eco-grid" role="group" aria-label="' + esc(T('Ekotizim bo\'limlari')) + '">'
            + NODES.map(function (n, i) { return '<button type="button" class="eco-tile" data-i="' + i + '" aria-pressed="false">' + tileSvg(i) + '<span class="eco-tile-t">' + esc(T(n.title)) + '</span><span class="eco-tile-s">' + esc(T(n.sub)) + '</span></button>'; }).join('')
            + '</div></div>'
            + '<div class="eco-card" id="eco-card" role="region" aria-live="polite"><div class="eco-card-ico"></div><div class="eco-card-body"><span class="eco-card-kicker"></span><h3 class="eco-card-title"></h3><p class="eco-card-text"></p><button type="button" class="eco-cta" id="eco-cta"></button></div></div>'
            + '<p class="eco-hint">' + esc(T("Ob'ektni tanlang: ustiga olib boring yoki bosing")) + '</p>';
        root.appendChild(board);
        els.card = board.querySelector('.eco-card'); els.nodes = [].slice.call(board.querySelectorAll('.eco-node')); els.tiles = [].slice.call(board.querySelectorAll('.eco-tile')); els.roads = [].slice.call(board.querySelectorAll('.eco-road'));
        els.nodes.forEach(function (g) {
            var i = +g.dataset.i;
            g.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') select(i); });
            g.addEventListener('click', function () { select(i); });
            g.addEventListener('focus', function () { select(i); });
            g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); els.card.querySelector('.eco-cta').focus(); } });
        });
        els.tiles.forEach(function (b) { b.addEventListener('click', function () { select(+b.dataset.i, true); }); });
        board.querySelector('#eco-cta').addEventListener('click', function () { var n = NODES[state.i]; if (n && n.go) n.go(); });
        if (reduce) [].forEach.call(board.querySelectorAll('.eco-static'), function (g) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', g.dataset.path); var L = p.getTotalLength ? p.getTotalLength() : 0; if (L) { var q = p.getPointAtLength(L * .5); g.setAttribute('transform', 'translate(' + q.x.toFixed(1) + ' ' + q.y.toFixed(1) + ')'); } });
        select(state.i, false, true);
    }
    function select(i, scroll, quiet) {
        state.i = i; var n = NODES[i];
        els.nodes.forEach(function (g) { var on = +g.dataset.i === i; g.classList.toggle('is-active', on); g.setAttribute('aria-pressed', String(on)); });
        els.tiles.forEach(function (b) { var on = +b.dataset.i === i; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
        els.roads.forEach(function (r) { r.classList.toggle('is-active', +r.dataset.i === i); });
        var c = els.card; c.dataset.key = n.key; c.style.setProperty('--eco-accent', n.color);
        c.querySelector('.eco-card-ico').innerHTML = tileSvg(i);
        c.querySelector('.eco-card-kicker').textContent = T(n.sub); c.querySelector('.eco-card-title').textContent = T(n.title); c.querySelector('.eco-card-text').textContent = T(n.text); c.querySelector('.eco-cta').textContent = T(n.cta);
        if (!quiet) { c.classList.remove('eco-pop'); void c.offsetWidth; c.classList.add('eco-pop'); }
        if (scroll && window.innerWidth < 768) { var r = c.getBoundingClientRect(); if (r.bottom > window.innerHeight - 70 || r.top < 0) c.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }); }
    }

    build();
    document.addEventListener('i18n:change', function () { build(); });
    window.EcoHub = { select: function (i) { select(i, false); }, index: function () { return state.i; }, count: NODES.length, keys: NODES.map(function (n) { return n.key; }) };
})();
