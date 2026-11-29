/* ===== Main (Hero): Interactive Character Showcase =====
 * P3.mp4 — Fermer (1-slayd), P2.mp4 — Haydovchi, P1.mp4 — Market egasi (repo ildizidagi videolar). Orqa fon shaffof: alpha kanalli WebM (images/showcase/p*.webm, tools/make-showcase-alpha.py); alpha qo'llamaydigan brauzerlarda (Safari) asl MP4.
 * Aktiv personaj katta ko'rinadi; < > tugmalari va nuqtalar orqali (hamda har 7.5 s da,
 * agar foydalanuvchi tegmasa) silliq fade + scale/slide bilan almashadi. Sarlavha, tushuntirish, CTA va urg'u rangi rolga mos o'zgaradi.
 * Matnlar o'zbekcha manba sifatida DOM'ga yoziladi: i18n engine (UZ/RU/EN) ularni avtomatik tarjima qiladi (i18n/src/41-hero-showcase.txt).
 */
(function () {
    'use strict';
    var root = document.getElementById('hero-showcase');
    if (!root) return;
    var header = document.getElementById('hero-header');
    var videos = Array.prototype.slice.call(root.querySelectorAll('.cs-video'));
    var cards = Array.prototype.slice.call(root.querySelectorAll('.cs-card'));
    var dotsBox = root.querySelector('.cs-dots');
    var INTERVAL = 7500;

    // Shaffof orqa fon: VP9 alpha WebM (Chrome/Edge/Firefox). Safari alpha'ni ko'rsatmaydi: u yerda asl MP4 (oq fon CSS bilan karta ichiga singdiriladi)
    var isSafari = /^((?!chrome|chromium|android).)*safari/i.test(navigator.userAgent);
    var test = document.createElement('video');
    var useAlpha = !isSafari && !!test.canPlayType && test.canPlayType('video/webm; codecs="vp9"') !== '';
    root.classList.toggle('cs-alpha', useAlpha); root.classList.toggle('cs-noalpha', !useAlpha);
    videos.forEach(function (v) { v.src = useAlpha ? v.dataset.webm : v.dataset.mp4; });

    // Slaydlar tartibi: 1) Fermer (P3 video — olmali dehqon), 2) Haydovchi (P2 — kuryer), 3) Market egasi (P1 — planshetli sotuvchi)
    var ROLES = [
        { key: 'farmer', name: 'Fermer', poster: 'images/showcase/p3.webp', tag: "Dehqon va bog'bonlar uchun", lead: "Hosilingizni to'g'ridan-to'g'ri", grad: 'xaridorga soting',
          sub: "Vositachisiz, o'z narxingizda soting: do'konlar e'loningizni darhol ko'radi, pul esa escrow orqali kafolatlanadi.", cta: 'Mahsulot joylash', star: 'Oylik TOP-3 fermerlar', guar: "Escrow orqali kafolatlangan to'lov",
          go: function () { if (typeof onPostAdClick === 'function') onPostAdClick(); } },
        { key: 'driver', name: 'Haydovchi', poster: 'images/showcase/p2.webp', tag: 'Yuk tashuvchi va logistlar uchun', lead: "Bo'sh yo'lingizni", grad: 'daromadga aylantiring',
          sub: "Yo'nalishingizdagi tayyor yuklarni toping, o'z narxingizni taklif qiling va yo'l haqini kafolatli oling.", cta: 'Yuk topish', star: 'Oylik TOP-3 haydovchilar', guar: "Yo'l haqi kafolatlangan",
          go: function () { var u = typeof currentUser === 'function' ? currentUser() : null; if (u && typeof openDashboard === 'function') openDashboard(u.role === 'DRIVER' ? 'loads' : undefined); else if (typeof openAuthModal === 'function') openAuthModal('register', 'DRIVER'); } },
        { key: 'market', name: 'Market egasi', poster: 'images/showcase/p1.webp', tag: "Bozor, do'kon va ulgurji xaridorlar uchun", lead: 'Yangi hosilni fermerdan', grad: 'bevosita xarid qiling',
          sub: "Sifatli mahsulotni to'g'ri narxda toping, PIN-kod bilan qabul qiling — pulingiz yuk topshirilguncha escrow'da xavfsiz.", cta: 'Xarid qilish', star: 'Oylik TOP-3 marketlar', guar: 'PIN-kod bilan xavfsiz qabul',
          go: function () { if (typeof openCatalog === 'function') openCatalog(); } }
    ];


    var n = ROLES.length, idx = 0, timer = null, touched = false;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function set(id, text) { var e = document.getElementById(id); if (e) e.textContent = text; }

    // Nuqtalar
    ROLES.forEach(function (r, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'cs-dot'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', r.name); b.dataset.i = String(i);
        b.addEventListener('click', function () { go(i, true); });
        dotsBox.appendChild(b);
    });

    function play(v) { try { var p = v.play(); if (p && p.catch) p.catch(function () { /* autoplay bloklangan: poster ko'rinib turadi */ }); } catch (e) { /* */ } }
    function preloadNext() { var nv = videos[(idx + 1) % n]; if (nv && nv.preload !== 'auto') { nv.preload = 'auto'; try { nv.load(); } catch (e) { /* */ } } }

    function paintText(animate) {
        var r = ROLES[idx];
        var apply = function () {
            set('cs-tag', ''); var tag = document.getElementById('cs-tag');
            if (tag) { tag.innerHTML = '<i class="fa-solid fa-circle"></i> <span></span>'; tag.querySelector('span').textContent = r.tag; }
            set('cs-title-lead', r.lead); set('cs-title-grad', r.grad); set('cs-sub', r.sub);
            var cta = document.getElementById('cs-cta'); if (cta) cta.querySelector('span').textContent = r.cta;
            set('cs-star', r.star); set('cs-guar', r.guar); setTimeout(fitTitle, 0);
        };
        var box = document.getElementById('cs-text-box') || header.querySelector('.lg\\:col-span-7');
        if (!animate || reduce || !box) { apply(); return; }
        box.classList.add('cs-swap');
        setTimeout(function () { apply(); box.classList.remove('cs-swap'); }, 220);
    }

    // Karusel: aktiv markazda (scale 1.05), qo'shnilari yonlarda (scale .9, opacity .75)
    function paintCards() {
        cards.forEach(function (c, i) {
            var rel = (i - idx + n) % n;
            c.classList.toggle('is-active', rel === 0); c.classList.toggle('is-next', rel === 1); c.classList.toggle('is-prev', rel === n - 1);
            c.setAttribute('aria-current', rel === 0 ? 'true' : 'false'); c.tabIndex = rel === 0 ? 0 : -1;
        });
        videos.forEach(function (v, i) { v.classList.toggle('is-on', i === idx); });
    }
    cards.forEach(function (c, i) { c.addEventListener('click', function () { if (i !== idx) go(i, true); }); c.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && i !== idx) { e.preventDefault(); go(i, true); } }); });

    // Mobil (<768): sarlavha 24px va 2 qatordan oshmasin — uzun (RU/EN) matnda shrift 18px gacha kichrayadi
    function fitTitle() {
        var t = document.getElementById('hero-title'); if (!t) return;
        t.style.removeProperty('font-size');
        if (window.innerWidth >= 768) return;
        var fs = 24; t.style.setProperty('font-size', fs + 'px', 'important');
        while (fs > 18 && Math.round(t.getBoundingClientRect().height / (fs * 1.25)) > 2) { fs -= 1; t.style.setProperty('font-size', fs + 'px', 'important'); }
    }
    window.addEventListener('resize', fitTitle);
    document.addEventListener('i18n:change', function () { setTimeout(fitTitle, 80); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);

    function paintState() {
        root.dataset.role = ROLES[idx].key; if (header) header.dataset.role = ROLES[idx].key;
        Array.prototype.forEach.call(dotsBox.children, function (d, i) { d.classList.toggle('on', i === idx); d.setAttribute('aria-selected', String(i === idx)); });
    }

    function go(to, user, dir) {
        to = ((to % n) + n) % n;
        if (to === idx) return;
        var from = idx; idx = to;
        var d = dir || (to > from || (from === n - 1 && to === 0) ? 1 : -1);
        var fv = videos[from], tv = videos[to];
        root.dataset.dir = d > 0 ? 'fwd' : 'back';
        try { tv.currentTime = 0; } catch (e) { /* */ } play(tv);
        setTimeout(function () { if (idx !== from) { try { fv.pause(); } catch (e) { /* */ } } }, reduce ? 0 : 700);
        paintCards(); paintState(); paintText(true); preloadNext();
        if (user) { touched = true; }
        restart();
    }

    function tick() { if (!document.hidden && !hovering && !reduce) go(idx + 1, false, 1); }
    function restart() { clearInterval(timer); if (!reduce) timer = setInterval(tick, INTERVAL); }

    // Telefon/planshet: barmoq bilan chapga/o'ngga surish (touchstart/touchend, kamida 40px) personajni almashtiradi; vertikal scroll bloklanmaydi
    var tx = 0, ty = 0, tTrack = false;
    var swipeArea = header || root;
    swipeArea.addEventListener('touchstart', function (e) { var t = e.changedTouches[0]; tx = t.clientX; ty = t.clientY; tTrack = true; }, { passive: true });
    swipeArea.addEventListener('touchend', function (e) {
        if (!tTrack) return; tTrack = false;
        var t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.2) go(idx + (dx < 0 ? 1 : -1), true, dx < 0 ? 1 : -1);
    }, { passive: true });
    swipeArea.addEventListener('touchcancel', function () { tTrack = false; }, { passive: true });

    var hovering = false;
    root.addEventListener('pointerenter', function () { hovering = true; });
    root.addEventListener('pointerleave', function () { hovering = false; });
    root.addEventListener('focusin', function () { hovering = true; });
    root.addEventListener('focusout', function () { hovering = false; });
    document.getElementById('cs-prev').addEventListener('click', function () { go(idx - 1, true, -1); });
    document.getElementById('cs-next').addEventListener('click', function () { go(idx + 1, true, 1); });
    root.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1, true, -1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1, true, 1); } });
    var cta = document.getElementById('cs-cta');
    if (cta) cta.addEventListener('click', function () { ROLES[idx].go(); });

    // Faqat ko'rinib turgan aktiv video o'ynaydi (batareya/CPU)
    document.addEventListener('visibilitychange', function () { var v = videos[idx]; if (document.hidden) { try { v.pause(); } catch (e) { /* */ } } else play(v); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es.forEach(function (en) { var v = videos[idx]; if (en.isIntersecting) play(v); else { try { v.pause(); } catch (e) { /* */ } } }); }, { threshold: 0.1 }).observe(root);

    paintCards(); paintState(); paintText(false); play(videos[0]); preloadNext();
    var more = document.getElementById('cs-more'); if (more) more.addEventListener('click', function () { var h = document.getElementById('how'); if (h) h.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); });
    window.addEventListener('load', function () { videos.forEach(function (v) { if (v.preload !== 'auto') { v.preload = 'auto'; } }); }); // keyingi videolar oldindan yuklanadi
    restart();
    window.HeroShowcase = { go: function (i) { go(i, true); }, stop: function () { clearInterval(timer); timer = null; }, index: function () { return idx; }, roles: ROLES.map(function (r) { return r.key; }) };
})();
