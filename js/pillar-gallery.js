/* ===== "Daladan peshtaxtagacha": Interaktiv Kengayuvchi Vertikal Pill-Galereya (Accordion Image Pillars) =====
 * 6 ta vertikal oval-kapsula (border-radius: 9999px, balandligi 420px): bittasi kengaygan (flex 3.5), qolganlari ingichka (flex 0.7).
 * Sichqoncha olib borilganda / bosilganda / fokusda / strelkalar bilan kengayadi (transition: flex .5s cubic-bezier(.25,1,.5,1)).
 * Rasmlar: images/journey/*.webp (lazy). Rasm yuklanmasa (sekin internet) — gradient + piktogramma fallback ko'rinib turadi; Escrow uchun SVG illyustratsiya.
 * Mobil (< 768px): 2 ustunli ixcham pill-kartochkalar; tanlangani ostidagi ma'lumot panelida to'liq ko'rinadi. Matnlar T() orqali (uz/ru/en).
 */
(function () {
    'use strict';
    var root = document.getElementById('pg-root');
    if (!root) return;
    function T() { var f = window.T; if (f) return f.apply(null, arguments); var a = Array.prototype.slice.call(arguments, 1); return String(arguments[0]).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); }
    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    // Piktogrammalar (fallback va belgilar uchun): 24x24 chiziqli SVG yo'llar
    var ICON = {
        leaf: '<path d="M5 19c0-9 5-14 15-14 0 10-5 15-14 15"/><path d="M5 19c3-5 6-8 11-10"/>',
        crate: '<path d="M3 8l9-4 9 4v9l-9 4-9-4z"/><path d="M3 8l9 4 9-4M12 12v9"/>',
        snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><path d="M9.5 4.5L12 6.5l2.5-2M9.5 19.5L12 17.5l2.5 2"/>',
        truck: '<path d="M2 6h11v10H2z"/><path d="M13 9h4l3 3v4h-7z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
        store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>',
        shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'
    };
    function icon(k, cls) { return '<svg class="' + (cls || 'pg-ico') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + ICON[k] + '</svg>'; }

    /** Xavfsiz to'lov (Escrow) uchun SVG illyustratsiya: oltin qalqon, tangalar va yashil tasdiq belgisi */
    function escrowArt() {
        return '<svg class="pg-art" viewBox="0 0 260 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'
            + '<defs><linearGradient id="pg-g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F2937"/><stop offset="1" stop-color="#111827"/></linearGradient></defs>'
            + '<rect width="260" height="420" fill="url(#pg-g1)"/>'
            + '<circle cx="210" cy="70" r="90" fill="#16DD11" opacity=".14"/><circle cx="40" cy="360" r="110" fill="#FACC15" opacity=".12"/>'
            + '<g transform="translate(130 190)"><path d="M0,-92 L74,-62 L74,6 Q74,66 0,98 Q-74,66 -74,6 L-74,-62 Z" fill="#0B8A09" transform="translate(5 8)"/>'
            + '<path d="M0,-92 L74,-62 L74,6 Q74,66 0,98 Q-74,66 -74,6 L-74,-62 Z" fill="#FACC15" stroke="#FFF7CC" stroke-width="3"/>'
            + '<path d="M0,-70 L56,-47 L56,6 Q56,50 0,76 Q-56,50 -56,6 L-56,-47 Z" fill="#111827"/>'
            + '<path d="M-26,4 L-8,24 L30,-18" fill="none" stroke="#16DD11" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>'
            + '<g fill="#FACC15" stroke="#B88A06" stroke-width="2"><ellipse cx="62" cy="352" rx="34" ry="11"/><rect x="28" y="336" width="68" height="16" fill="#FACC15"/><ellipse cx="62" cy="336" rx="34" ry="11" fill="#FFE27A"/><ellipse cx="196" cy="366" rx="30" ry="10"/><rect x="166" y="352" width="60" height="14"/><ellipse cx="196" cy="352" rx="30" ry="10" fill="#FFE27A"/></g>'
            + '</svg>';
    }

    var ITEMS = [
        { key: 'farm', img: 'images/journey/farm.webp', ico: 'leaf', title: "Fermer va Bog'bonlar", info: 'Daladan yangi uzilgan hosil', g: ['#0B8A09', '#16DD11'] },
        { key: 'quality', img: 'images/journey/quality.webp', ico: 'crate', title: 'Sifat va Saralash', info: 'Plastik yashiklarda standart qadoqlash', g: ['#B88A06', '#FACC15'] },
        { key: 'cold', img: 'images/journey/cold.webp', ico: 'snow', title: 'Sovutkichli Omborlar', info: 'Zamonaviy saqlash tizimi', g: ['#1F2937', '#16DD11'] },
        { key: 'logistics', img: 'images/journey/logistics.webp', ico: 'truck', title: 'Ishonchli Logistika', info: 'GPS kuzatuvdagi yuk mashinalari', g: ['#111827', '#FACC15'] },
        { key: 'market', img: 'images/journey/market.webp', ico: 'store', title: "Market va Do'konlar", info: 'Shahardagi peshtaxtalar', g: ['#0B8A09', '#FACC15'] },
        { key: 'escrow', art: true, ico: 'shield', title: "Xavfsiz To'lov (Escrow)", info: 'Kafolatlangan hisob-kitob', g: ['#111827', '#16DD11'] }
    ];
    var state = { i: 0 }, els = {};
    var narrow = function () { return window.innerWidth < 768; };

    function build() {
        var h = '<div class="pg" role="tablist" aria-label="' + esc(T('Daladan peshtaxtagacha')) + '">';
        ITEMS.forEach(function (it, i) {
            h += '<div class="pg-pill" role="tab" tabindex="0" data-i="' + i + '" aria-selected="false" aria-expanded="false" aria-label="' + esc(T(it.title) + ' — ' + T(it.info)) + '" style="--pg-a:' + it.g[0] + ';--pg-b:' + it.g[1] + '">'
                + '<span class="pg-bg" aria-hidden="true">' + icon(it.ico, 'pg-ico-bg') + '</span>'
                + (it.art ? escrowArt() : '<img class="pg-img" src="' + it.img + '" alt="" loading="lazy" decoding="async" draggable="false">')
                + '<span class="pg-scrim" aria-hidden="true"></span>'
                + '<span class="pg-num" aria-hidden="true">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span>'
                + '<span class="pg-copy"><span class="pg-badge">' + icon(it.ico, 'pg-badge-ico') + '<span>' + esc(T('Bosqich {0}', i + 1)) + '</span></span><strong class="pg-t">' + esc(T(it.title)) + '</strong><span class="pg-s">' + esc(T(it.info)) + '</span></span>'
                + '</div>';
        });
        h += '</div><div class="pg-info" id="pg-info" role="status" aria-live="polite"><span class="pg-badge"></span><strong class="pg-info-t"></strong><span class="pg-info-s"></span></div>';
        root.innerHTML = h;
        els.pills = [].slice.call(root.querySelectorAll('.pg-pill')); els.info = root.querySelector('#pg-info');
        [].forEach.call(root.querySelectorAll('.pg-img'), function (im) { im.addEventListener('error', function () { im.classList.add('is-failed'); }); });
        els.pills.forEach(function (p) {
            var i = +p.dataset.i;
            p.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch' && !narrow()) open(i); });
            p.addEventListener('click', function () { open(i); });
            p.addEventListener('focus', function () { if (!narrow()) open(i); });
            p.addEventListener('keydown', function (e) {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); focusPill(i + 1); }
                else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); focusPill(i - 1); }
                else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); }
            });
        });
        open(state.i, true);
    }
    function focusPill(i) { i = (i + ITEMS.length) % ITEMS.length; els.pills[i].focus(); open(i); }
    function open(i, quiet) {
        state.i = i; var it = ITEMS[i];
        els.pills.forEach(function (p) { var on = +p.dataset.i === i; p.classList.toggle('is-open', on); p.setAttribute('aria-selected', String(on)); p.setAttribute('aria-expanded', String(on)); });
        var b = els.info.querySelector('.pg-badge'); b.innerHTML = icon(it.ico, 'pg-badge-ico') + '<span>' + esc(T('Bosqich {0}', i + 1)) + '</span>';
        els.info.querySelector('.pg-info-t').textContent = T(it.title); els.info.querySelector('.pg-info-s').textContent = T(it.info);
    }

    build();
    document.addEventListener('i18n:change', function () { build(); });
    window.PillarGallery = { open: function (i) { open(i); }, index: function () { return state.i; }, count: ITEMS.length };
})();
