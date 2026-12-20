/* ===== Main (Hero): Interactive Character Showcase =====
 * Haqiqiy personaj rasmlari (shaffof WebP, belidan yuqori): images/showcase/farmer|driver|market.webp. Orqada yashil doira, personaj undan biroz bo'rtib chiqadi (css/hero-showcase.css). alpha qo'llamaydigan brauzerlarda (Safari) asl MP4.
 * Aktiv personaj katta ko'rinadi; < > tugmalari va nuqtalar orqali (hamda har 7.5 s da,
 * agar foydalanuvchi tegmasa) silliq fade + scale/slide bilan almashadi. Sarlavha, tushuntirish, CTA va urg'u rangi rolga mos o'zgaradi.
 * Matnlar o'zbekcha manba sifatida DOM'ga yoziladi: i18n engine (UZ/RU/EN) ularni avtomatik tarjima qiladi (i18n/src/41-hero-showcase.txt).
 */
(function () {
    'use strict';
    var root = document.getElementById('hero-showcase');
    if (!root) return;
    var header = document.getElementById('hero-header');
        var cards = Array.prototype.slice.call(root.querySelectorAll('.cs-card'));
    var stage = root.querySelector('.cs-stage');
    var INTERVAL = 9500; // o'qishga ulgursin: 9.5 soniya

    // Slaydlar tartibi: 1) Fermer (olmali dehqon), 2) Haydovchi (kuryer), 3) Market egasi (planshetli sotuvchi)
    var ROLES = [
        { key: 'farmer', name: 'Fermer', tag: "Dehqon va bog'bonlar uchun", lead: "Hosilingizni to'g'ridan-to'g'ri", grad: 'xaridorga soting',
          sub: "Vositachisiz, o'z narxingizda soting: do'konlar e'loningizni darhol ko'radi, pul esa kafolatli to'lov bilan himoyalanadi.", cta: 'Hosilimni sotish',
          go: function () { if (typeof onPostAdClick === 'function') onPostAdClick(); } },
        { key: 'driver', name: 'Haydovchi', tag: 'Yuk tashuvchi va logistlar uchun', lead: "Bo'sh yo'lingizni", grad: 'daromadga aylantiring',
          sub: "Yo'nalishingizdagi tayyor yuklarni toping, o'z narxingizni taklif qiling va yo'l haqini kafolatli oling.", cta: "Yuk topish / Haydovchi bo'lish",
          go: function () { var u = typeof currentUser === 'function' ? currentUser() : null; if (u && typeof openDashboard === 'function') openDashboard(u.role === 'DRIVER' ? 'loads' : undefined); else if (typeof openAuthModal === 'function') openAuthModal('register', 'DRIVER'); } },
        { key: 'market', name: 'Market egasi', tag: "Bozor, do'kon va ulgurji xaridorlar uchun", lead: 'Yangi hosilni fermerdan', grad: 'bevosita xarid qiling',
          sub: "Sifatli mahsulotni to'g'ri narxda toping, tasdiqlash kodi bilan qabul qiling — pulingiz yuk topshirilguncha kafolat hisobida xavfsiz.", cta: 'Xarid qilish',
          go: function () { if (typeof openCatalog === 'function') openCatalog(); } }
    ];


    var n = ROLES.length, idx = 0, timer = null, touched = false, paused = false;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function set(id, text) { var e = document.getElementById(id); if (e) e.textContent = text; }

    // Keyingi rasmni oldindan dekodlaymiz: almashganda sakrash/miltillash bo'lmaydi
    function preloadNext() { var im = cards[(idx + 1) % n].querySelector('.cs-img'); if (im) { im.loading = 'eager'; if (im.decode) im.decode().catch(function () { /* */ }); } }

    function paintText(animate) {
        var r = ROLES[idx];
        var apply = function () {
            set('cs-tag', ''); var tag = document.getElementById('cs-tag');
            if (tag) { tag.innerHTML = '<i class="fa-solid fa-circle"></i> <span></span>'; tag.querySelector('span').textContent = r.tag; }
            set('cs-title-lead', r.lead); set('cs-title-grad', r.grad); set('cs-sub', r.sub);
            var cta = document.getElementById('cs-cta'); if (cta) cta.querySelector('span').textContent = r.cta;
            setTimeout(fitTitle, 0);
        };
        var box = document.getElementById('cs-text-box') || header.querySelector('.lg\\:col-span-7');
        if (!animate || reduce || !box) { apply(); return; }
        box.classList.add('cs-swap');
        setTimeout(function () { apply(); box.classList.remove('cs-swap'); }, 220);
    }

    // Karusel: faqat aktiv personaj ko'rinadi (fade + slide); qolganlari shaffof
    function paintCards() {
        cards.forEach(function (c, i) {
            c.classList.toggle('is-on', i === idx);
            c.setAttribute('aria-current', i === idx ? 'true' : 'false'); c.tabIndex = i === idx ? 0 : -1;
        });
    }
    // Rasm konteyneri: chap yarmi — oldingi, o'ng yarmi — keyingi personaj; bosilganda avto-almashish taymeri noldan boshlanadi (restart() go() ichida)
    stage.addEventListener('click', function (e) { var r = stage.getBoundingClientRect(); go(idx + (e.clientX < r.left + r.width / 2 ? -1 : 1), true, e.clientX < r.left + r.width / 2 ? -1 : 1); });
    stage.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(idx + 1, true, 1); } });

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
        document.dispatchEvent(new CustomEvent('hero:role', { detail: ROLES[idx].key }));
    }

    function go(to, user, dir) {
        to = ((to % n) + n) % n;
        if (to === idx) return;
        var from = idx; idx = to;
        var d = dir || (to > from || (from === n - 1 && to === 0) ? 1 : -1);
        var fv = cards[from], tv = cards[to];
        root.dataset.dir = d > 0 ? 'fwd' : 'back';
        fv.classList.add('is-out'); tv.classList.remove('is-out');
        setTimeout(function () { fv.classList.remove('is-out'); }, reduce ? 0 : 700);
        paintCards(); paintState(); paintText(true); preloadNext();
        if (user) { touched = true; }
        restart();
    }

    function tick() { if (!document.hidden && !reduce && !paused) go(idx + 1, false, 1); }
    function restart() { clearInterval(timer); if (!reduce) timer = setInterval(tick, INTERVAL); }

    // Pauza: sichqoncha/fokus rasm yoki matn ustida, yoki barmoq tegib turganda taymer to'xtaydi; chiqqanda noldan davom etadi
    var holdTimer = null;
    function hold() { paused = true; clearTimeout(holdTimer); }
    function release(delay) { clearTimeout(holdTimer); holdTimer = setTimeout(function () { paused = false; restart(); }, delay || 0); }
    [root, header && header.querySelector('.lg\\:col-span-7')].forEach(function (z) {
        if (!z) return;
        z.addEventListener('mouseenter', hold); z.addEventListener('mouseleave', function () { release(0); });
        z.addEventListener('focusin', hold); z.addEventListener('focusout', function () { release(0); });
        z.addEventListener('touchstart', hold, { passive: true });
        z.addEventListener('touchend', function () { release(2500); }, { passive: true });
        z.addEventListener('touchcancel', function () { release(2500); }, { passive: true });
    });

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

    root.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1, true, -1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1, true, 1); } });
    var cta = document.getElementById('cs-cta');
    if (cta) cta.addEventListener('click', function () { ROLES[idx].go(); });


    paintCards(); paintState(); paintText(false); preloadNext();
    var more = document.getElementById('cs-more'); if (more) more.addEventListener('click', function () { var h = document.getElementById('how'); if (h) h.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); });
    restart();
    window.HeroShowcase = { go: function (i) { go(i, true); }, stop: function () { clearInterval(timer); timer = null; }, index: function () { return idx; }, roles: ROLES.map(function (r) { return r.key; }) };
})();
