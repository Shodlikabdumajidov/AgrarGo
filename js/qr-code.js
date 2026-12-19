/* ===== Kichik QR-kod generatori (tashqi kutubxonasiz): bayt rejimi, xatolarni tuzatish darajasi M, versiyalar 1–6 (<= 106 bayt) =====
 * Raqamli Yuk Yorlig'i (QR-pasport) uchun. API: QRCode.matrix(text) -> { size, version, mask, modules[y][x] }, QRCode.svg(text, opts) -> SVG matni.
 * Algoritm ISO/IEC 18004 bo'yicha: Reed-Solomon (GF 256, 0x11D), 8 ta niqob orasidan eng kam jarimali, format bitlari BCH(15,5). */
(function (root) {
    'use strict';
    // [kodlar so'zi jami, EC so'zlari bir blokda, bloklar soni] — daraja M, v1..v6 (bloklar teng o'lchamli)
    var VER = [null, [26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4]];
    var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];

    function gfMul(a, b) { var r = 0; for (var i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >>> 7) * 0x11D); r ^= ((b >>> i) & 1) * a; } return r & 255; }
    function rsDivisor(deg) { var res = []; for (var i = 0; i < deg; i++) res.push(0); res[deg - 1] = 1; var rt = 1; for (i = 0; i < deg; i++) { for (var j = 0; j < deg; j++) { res[j] = gfMul(res[j], rt); if (j + 1 < deg) res[j] ^= res[j + 1]; } rt = gfMul(rt, 2); } return res; }
    function rsRemainder(data, div) { var res = div.map(function () { return 0; }); data.forEach(function (b) { var f = b ^ res.shift(); res.push(0); div.forEach(function (c, i) { res[i] ^= gfMul(c, f); }); }); return res; }
    function utf8(str) { var s = unescape(encodeURIComponent(str)), o = []; for (var i = 0; i < s.length; i++) o.push(s.charCodeAt(i)); return o; }

    function build(text) {
        var bytes = utf8(text), v = 0, k;
        for (k = 1; k <= 6; k++) { var cap = VER[k][0] - VER[k][1] * VER[k][2]; if (bytes.length + 2 <= cap) { v = k; break; } }
        if (!v) throw new RangeError('QR: matn juda uzun');
        var info = VER[v], dataCw = info[0] - info[1] * info[2], size = 17 + 4 * v, i, j;
        var bits = []; function put(val, n) { for (var q = n - 1; q >= 0; q--) bits.push((val >>> q) & 1); }
        put(4, 4); put(bytes.length, 8); bytes.forEach(function (b) { put(b, 8); });
        put(0, Math.min(4, dataCw * 8 - bits.length)); while (bits.length % 8) bits.push(0);
        for (var pad = 0xEC; bits.length < dataCw * 8; pad ^= 0xEC ^ 0x11) put(pad, 8);
        var cw = []; for (i = 0; i < bits.length; i += 8) { var x0 = 0; for (j = 0; j < 8; j++) x0 = (x0 << 1) | bits[i + j]; cw.push(x0); }
        var nb = info[2], per = dataCw / nb, div = rsDivisor(info[1]), blocks = [], ecs = [];
        for (i = 0; i < nb; i++) { var blk = cw.slice(i * per, (i + 1) * per); blocks.push(blk); ecs.push(rsRemainder(blk, div)); }
        var all = []; for (i = 0; i < per; i++) blocks.forEach(function (b) { all.push(b[i]); }); for (i = 0; i < info[1]; i++) ecs.forEach(function (e) { all.push(e[i]); });

        var m = [], fn = []; for (i = 0; i < size; i++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
        function set(x, y, d) { m[y][x] = d; fn[y][x] = true; }
        for (i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
        function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var xx = cx + dx, yy = cy + dy; if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue; var d = Math.max(Math.abs(dx), Math.abs(dy)); set(xx, yy, d !== 2 && d !== 4); } }
        finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
        var al = ALIGN[v], last = al[al.length - 1];
        al.forEach(function (cy) { al.forEach(function (cx) { if ((cx === 6 && cy === 6) || (cx === 6 && cy === last) || (cx === last && cy === 6)) return; for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }); });
        function fmt(mask) {
            var d = mask, rem = d, q; for (q = 0; q < 10; q++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537); // daraja M = 00
            var b = ((d << 10) | rem) ^ 0x5412, g = function (n) { return ((b >>> n) & 1) !== 0; }, a;
            for (a = 0; a <= 5; a++) set(8, a, g(a)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (a = 9; a < 15; a++) set(14 - a, 8, g(a));
            for (a = 0; a < 8; a++) set(size - 1 - a, 8, g(a)); for (a = 8; a < 15; a++) set(8, size - 15 + a, g(a)); set(8, size - 8, true);
        }
        fmt(0); // format hududlarini band qiladi (keyin to'g'ri niqob bilan qayta yoziladi)
        var n = 0; for (var right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) { var xx = right - j, up = ((right + 1) & 2) === 0, yy = up ? size - 1 - vert : vert; if (!fn[yy][xx] && n < all.length * 8) { m[yy][xx] = ((all[n >>> 3] >>> (7 - (n & 7))) & 1) !== 0; n++; } } }
        var MASKS = [function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; }, function (x) { return x % 3 === 0; }, function (x, y) { return (x + y) % 3 === 0; },
            function (x, y) { return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; }, function (x, y) { return x * y % 2 + x * y % 3 === 0; }, function (x, y) { return (x * y % 2 + x * y % 3) % 2 === 0; }, function (x, y) { return ((x + y) % 2 + x * y % 3) % 2 === 0; }];
        function apply(mask) { for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) if (!fn[y][x] && MASKS[mask](x, y)) m[y][x] = !m[y][x]; }
        function penalty() {
            var p = 0, dark = 0, y, x, run, c;
            for (var pass = 0; pass < 2; pass++) for (y = 0; y < size; y++) {
                run = 1; var hist = '';
                for (x = 0; x < size; x++) { c = pass ? m[x][y] : m[y][x]; hist += c ? '1' : '0'; if (x > 0 && c === (pass ? m[x - 1][y] : m[y][x - 1])) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
                p += 40 * ((hist.match(/10111010000/g) || []).length + (hist.match(/00001011101/g) || []).length);
            }
            for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
            for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (m[y][x]) dark++;
            return p + 10 * (Math.ceil(Math.abs(dark * 20 - size * size * 10) / (size * size)) - 1);
        }
        var best = 0, bestP = Infinity; for (var mk = 0; mk < 8; mk++) { apply(mk); var pp = penalty(); apply(mk); if (pp < bestP) { bestP = pp; best = mk; } }
        apply(best); fmt(best);
        return { size: size, version: v, mask: best, modules: m };
    }
    function svg(text, opts) {
        opts = opts || {}; var q = build(text), quiet = opts.quiet === undefined ? 4 : opts.quiet, dim = q.size + quiet * 2, d = '';
        for (var y = 0; y < q.size; y++) { var x = 0; while (x < q.size) { if (q.modules[y][x]) { var s = x; while (x < q.size && q.modules[y][x]) x++; d += 'M' + (s + quiet) + ' ' + (y + quiet) + 'h' + (x - s) + 'v1h-' + (x - s) + 'z'; } else x++; } }
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim + ' ' + dim + '" shape-rendering="crispEdges" role="img" aria-label="' + (opts.label || 'QR') + '"><rect width="' + dim + '" height="' + dim + '" fill="' + (opts.bg || '#ffffff') + '"/><path d="' + d + '" fill="' + (opts.fg || '#111827') + '"/></svg>';
    }
    var api = { matrix: build, svg: svg };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QRCode = api;
})(typeof window !== 'undefined' ? window : this);
