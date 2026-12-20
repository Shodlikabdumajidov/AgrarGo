/* ===== Landing pastki qismi: gorizontal skroll (>=1024px), bo'limlar paneli va tirik interaksiyalar =====
 * Desktopda pastga aylantirish sahifani O'NGGA suradi: .hs-pin sticky, ichidagi .hs-track translateX bilan siljiydi (1px skroll = 1px siljish).
 * Mobil (<1024px) va JS yo'q holatda oddiy vertikal sahifa. prefers-reduced-motion: silliqlash (lerp) o'chadi, animatsiyalar to'xtaydi.
 * Matnlar HTML'da o'zbekcha manba sifatida turadi: i18n (UZ/RU/EN) ularni avtomatik tarjima qiladi. */
(function () {
    'use strict';
    var hs = document.getElementById('hs');
    if (!hs) return;
    var pin = hs.querySelector('.hs-pin'), track = hs.querySelector('.hs-track'), viewport = hs.querySelector('.hs-viewport');
    var panels = Array.prototype.slice.call(hs.querySelectorAll('.hs-panel'));
    var tabs = Array.prototype.slice.call(hs.querySelectorAll('.hs-tab'));
    var progBar = hs.querySelector('.hs-prog'), progFill = progBar.querySelector('i');
    var nav = document.getElementById('main-nav');
    var mq = window.matchMedia('(min-width: 1024px)');
    var reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var reduce = function () { return reduceMq.matches; };

    var K = 2.5; // 1px sahifa skrolli = K px gorizontal siljish (g'ildirak 2.5x tezroq, native skroll — preventDefault yo'q)
    var on = false, W = 0, maxX = 0, hsTop = 0, navH = 96, cur = 0, target = 0, raf = 0, activeIdx = -1, fitT = 0;
    var root = document.documentElement;
    // "Yuqoriga chiqish" tugmasi (faqat desktop gorizontal rejimda; mobilda CSS bilan yashirin)
    var topBtn = document.createElement('button');
    topBtn.type = 'button'; topBtn.className = 'hs-top'; topBtn.setAttribute('aria-label', 'Yuqoriga chiqish'); topBtn.title = 'Yuqoriga chiqish';
    topBtn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    document.body.appendChild(topBtn);
    topBtn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' }); });
    var topShown = false;
    // Desktop gorizontal rejimda: gorizontal qismga kirganda (hsTop-50); mobil/planshetda: ~1 ekran pastga tushganda
    function topUpd() {
        var y = window.scrollY, show = on ? y >= hsTop - 50 : y > Math.max(500, window.innerHeight * .7);
        if (show !== topShown) { topShown = show; topBtn.classList.toggle('is-on', show); }
    }
    var topTick = false;
    window.addEventListener('scroll', function () { if (!topTick) { topTick = true; requestAnimationFrame(function () { topTick = false; topUpd(); }); } }, { passive: true });
    var decos = [];

    // ---------- Gorizontal rejim ----------
    function measure() {
        navH = nav ? Math.round(nav.getBoundingClientRect().height) : 96;
        hs.style.setProperty('--hs-top', navH + 'px');
        W = Math.round(hs.clientWidth);
        hs.style.setProperty('--hs-w', W + 'px');
        var pinH = Math.max(320, window.innerHeight - navH);
        maxX = Math.max(0, (panels.length - 1) * W);
        hs.style.height = (maxX / K + pinH) + 'px';
        start(); fit();
    }
    // Har bir panel bir ekranga SIG'ISHI shart (ichki skroll yo'q): ortiqcha bo'lsa zoom bilan kichraytiramiz. Faqat resize/yuklanishda o'lchanadi (kadrda emas)
    function fit() {
        panels.forEach(function (p) {
            var h = p.firstElementChild; if (!h) return;
            h.style.zoom = ''; var ch = p.clientHeight, sh = p.scrollHeight, z = 1;
            for (var i = 0; i < 3 && sh > ch + 1; i++) { z = Math.max(.55, z * (ch / sh) * .995); h.style.zoom = z.toFixed(3); sh = p.scrollHeight; }
        });
    }
    function fitSoon() { clearTimeout(fitT); fitT = setTimeout(function () { if (on) { measure(); schedule(); } }, 120); }
    // Pin yopishadigan skroll holati: hs yuqorisi nav ostiga yetganda (kontent yuklanib balandlik o'zgarsa ham har safar yangidan o'qiladi)
    function start() { hsTop = hs.getBoundingClientRect().top + window.scrollY - navH; return hsTop; }
    function render() {
        raf = 0;
        topUpd();
        var y = (window.scrollY - hsTop) * K;
        target = Math.min(maxX, Math.max(0, y));
        cur = reduce() ? target : cur + (target - cur) * 0.22;
        if (Math.abs(target - cur) < 0.4) cur = target;
        track.style.transform = 'translate3d(' + (-cur).toFixed(2) + 'px,0,0)';
        var p = maxX ? cur / maxX : 0;
        progFill.style.transform = 'scaleX(' + p.toFixed(4) + ')';
        progBar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
        decos.forEach(function (d) { d.el.style.transform = 'translate3d(' + (-cur * d.k).toFixed(1) + 'px,0,0) ' + (d.rot || ''); });
        var idx = Math.max(0, Math.min(panels.length - 1, Math.round(cur / W)));
        if (idx !== activeIdx) setActive(idx);
        if (cur !== target) schedule();
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(render); }
    function setActive(idx) {
        activeIdx = idx;
        tabs.forEach(function (t, i) { var o = i === idx; t.classList.toggle('is-on', o); if (o) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
        var t = tabs[idx];
        if (t && t.parentNode && t.parentNode.scrollWidth > t.parentNode.clientWidth) { var bar = t.parentNode; bar.scrollTo({ left: t.offsetLeft - (bar.clientWidth - t.offsetWidth) / 2, behavior: reduce() ? 'auto' : 'smooth' }); }
    }
    function goTo(i, instant) {
        i = Math.max(0, Math.min(panels.length - 1, i));
        if (!on) { panels[i].scrollIntoView({ behavior: instant || reduce() ? 'auto' : 'smooth', block: 'start' }); return; }
        window.scrollTo({ top: hsTop + i * W / K, behavior: instant || reduce() ? 'auto' : 'smooth' });
    }
    function panelOf(node) { return node && node.closest ? node.closest('.hs-panel') : null; }

    function enable() {
        if (on) return;
        on = true; hs.classList.add('is-h'); root.classList.add('hs-on');
        if (!decos.length) {
            [['hs-d1', .35, ''], ['hs-d2', .6, 'rotate(18deg)'], ['hs-d3', .85, '']].forEach(function (c) { var e = document.createElement('i'); e.className = 'hs-deco ' + c[0]; e.setAttribute('aria-hidden', 'true'); pin.insertBefore(e, viewport); decos.push({ el: e, k: c[1], rot: c[2] }); });
        }
        measure(); cur = target = Math.min(maxX, Math.max(0, (window.scrollY - hsTop) * K)); activeIdx = -1; render();
    }
    function disable() {
        if (!on) return;
        on = false; hs.classList.remove('is-h'); root.classList.remove('hs-on'); topShown = null; topUpd();
        panels.forEach(function (p) { if (p.firstElementChild) p.firstElementChild.style.zoom = ''; });
        hs.style.height = ''; track.style.transform = ''; hs.style.removeProperty('--hs-w'); hs.style.removeProperty('--hs-top');
        decos.forEach(function (d) { d.el.remove(); }); decos = [];
        panels.forEach(function (p) { p.style.removeProperty('--rel'); });
    }
    function sync() { if (mq.matches) { enable(); } else disable(); }
    window.addEventListener('scroll', function () { if (on) schedule(); }, { passive: true });
    window.addEventListener('resize', function () { if (!mq.matches) { disable(); return; } if (!on) { enable(); return; } var f = maxX ? cur / maxX : 0; measure(); window.scrollTo(0, hsTop + f * maxX / K); cur = target = f * maxX; render(); });
    if (mq.addEventListener) mq.addEventListener('change', sync); else if (mq.addListener) mq.addListener(sync);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (on) { measure(); schedule(); } });
    // Kontent (ob-havo, taqrizlar) keyin yuklansa — panel sig'ishini va pin boshlanishini qayta hisoblaymiz (kesh, kadrda o'qimaymiz)
    if ('ResizeObserver' in window) {
        var lastBody = 0, bro = new ResizeObserver(function () { if (!on) return; var h = document.body.offsetHeight; if (h !== lastBody) { lastBody = h; start(); schedule(); } });
        bro.observe(document.body);
        var pro = new ResizeObserver(function () { if (on) fitSoon(); });
        panels.forEach(function (p) { if (p.firstElementChild) pro.observe(p.firstElementChild); });
    }
    window.addEventListener('load', function () { if (on) { measure(); schedule(); } });

    tabs.forEach(function (t, i) { t.addEventListener('click', function () { goTo(i); }); });

    // Boshqa kod (menyu, hero "Batafsil", data-scroll) bo'limga scrollIntoView qilsa — gorizontal rejimda mos panelga o'tamiz
    var origSIV = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (arg) {
        if (on && track.contains(this)) {
            var p = panelOf(this), i = panels.indexOf(p);
            if (i >= 0) { goTo(i, !!(arg && typeof arg === 'object' && arg.behavior === 'auto')); return; }
        }
        return origSIV.apply(this, arguments);
    };
    // Klaviatura (Tab) bilan ko'rinmay turgan bo'limga tushsa — o'sha panelga o'tamiz
    hs.addEventListener('focusin', function (e) {
        if (!on) return;
        var p = panelOf(e.target), i = panels.indexOf(p);
        if (i >= 0 && Math.abs(i * W - cur) > W * 0.55) goTo(i, true);
    });
    // Brauzer o'zi overflow:clip konteynerni siljitib yuborsa (fokus/topish) — qaytaramiz
    [viewport, pin, track].concat(panels).forEach(function (n) { n.addEventListener('scroll', function () { n.scrollLeft = 0; n.scrollTop = 0; }, { passive: true }); });
    // Havola #bo'lim bilan ochilsa
    function hashJump() {
        var h = location.hash && location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
        if (h && track.contains(h)) goTo(panels.indexOf(panelOf(h)), true);
    }
    window.addEventListener('hashchange', hashJump);

    // ---------- Ochilish animatsiyasi (stagger) ----------
    hs.classList.add('rv');
    panels.forEach(function (p) {
        var host = p.firstElementChild; if (!host) return;
        var kids = host.children.length > 1 ? Array.prototype.slice.call(host.children) : [host];
        if (host.tagName === 'SECTION' && host.children.length <= 2) kids = kids.concat(Array.prototype.slice.call(host.children[host.children.length - 1].children));
        kids.slice(0, 8).forEach(function (k, i) { k.classList.add('hs-rv'); k.style.setProperty('--d', String(i)); });
    });
    var seenIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
        es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-seen'); seenIO.unobserve(en.target); panelSeen(en.target); } });
    }, { threshold: 0.2 }) : null;
    panels.forEach(function (p) { if (seenIO) seenIO.observe(p); else p.classList.add('is-seen'); });

    // ---------- Muammo/Yechim kapsulalari ----------
    var ps = document.getElementById('ps'), psTouched = false, psTimer = 0;
    if (ps) {
        var caps = Array.prototype.slice.call(ps.querySelectorAll('.ps-cap'));
        var openCap = function (c, user) {
            if (user) { psTouched = true; clearTimeout(psTimer); }
            caps.forEach(function (x) { var o = x === c; x.classList.toggle('is-open', o); x.setAttribute('aria-expanded', String(o)); });
            ps.dataset.open = c.dataset.ps;
        };
        caps.forEach(function (c) {
            c.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && mq.matches) openCap(c, true); });
            c.addEventListener('click', function () { if (mq.matches) openCap(c, true); });
            c.addEventListener('focus', function () { if (mq.matches) openCap(c, true); });
            c.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCap(c, true); } });
        });
        ps.__story = function () { if (psTouched || reduce() || !mq.matches) return; psTimer = setTimeout(function () { if (!psTouched) openCap(caps[1], false); }, 2600); };
    }

    // ---------- "Tizim qanday ishlaydi": kengayuvchi oval ustunlar ----------
    Array.prototype.slice.call(document.querySelectorAll('.hw-row')).forEach(function (row) {
        var pills = Array.prototype.slice.call(row.querySelectorAll('.hw-pill'));
        var open = function (p) { pills.forEach(function (x) { x.classList.toggle('is-open', x === p); x.setAttribute('aria-expanded', String(x === p)); }); };
        pills.forEach(function (p, i) {
            p.setAttribute('role', 'button');
            p.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && mq.matches) open(p); });
            p.addEventListener('click', function () { open(p); });
            p.addEventListener('focus', function () { open(p); });
            p.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(p); }
                else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); pills[(i + 1) % pills.length].focus(); }
                else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); pills[(i + pills.length - 1) % pills.length].focus(); }
            });
        });
        open(pills[0]);
    });

    // ---------- Tariflar: tilt + nur, magnetik va ripple tugmalar ----------
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (fine) {
        Array.prototype.slice.call(document.querySelectorAll('.hs-tilt')).forEach(function (c) {
            c.addEventListener('pointermove', function (e) {
                if (reduce()) return;
                var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
                c.classList.add('is-tilting');
                c.style.setProperty('--ry', ((x - .5) * 10).toFixed(2) + 'deg'); c.style.setProperty('--rx', ((.5 - y) * 8).toFixed(2) + 'deg');
                c.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
            });
            c.addEventListener('pointerleave', function () { c.classList.remove('is-tilting'); c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
        });
        Array.prototype.slice.call(document.querySelectorAll('.hs-magnet')).forEach(function (b) {
            b.addEventListener('pointermove', function (e) { if (reduce()) return; var r = b.getBoundingClientRect(); b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * .14).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * .28).toFixed(1) + 'px)'; });
            b.addEventListener('pointerleave', function () { b.style.transform = ''; });
        });
    }
    Array.prototype.slice.call(document.querySelectorAll('.hs-magnet')).forEach(function (b) {
        b.addEventListener('pointerdown', function (e) {
            if (reduce()) return;
            var r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = document.createElement('span');
            s.className = 'hs-rip'; s.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
            b.appendChild(s); setTimeout(function () { s.remove(); }, 750);
        });
    });

    // ---------- Natijalar: sanash (count-up) ----------
    function countUp(el) {
        if (el.__counted) return; el.__counted = true;
        var txt = el.textContent, m = txt.match(/\d+/);
        if (!m || reduce()) return;
        var end = parseInt(m[0], 10), t0 = performance.now(), dur = 1600;
        var step = function (now) {
            var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
            el.textContent = txt.replace(m[0], String(Math.round(end * e)));
            if (k < 1) requestAnimationFrame(step); else el.textContent = txt;
        };
        requestAnimationFrame(step);
    }
    var nums = Array.prototype.slice.call(document.querySelectorAll('.st-num[data-count]'));
    if ('IntersectionObserver' in window) {
        var numIO = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting && en.intersectionRatio > 0.5) { countUp(en.target); numIO.unobserve(en.target); } }); }, { threshold: [0.5, 0.8] });
        nums.forEach(function (n) { numIO.observe(n); });
    }

    // ---------- Hamkorlar: ikkinchi (teskari) qator ----------
    (function () {
        var m1 = document.getElementById('partners-marquee'), t1 = document.getElementById('partners-track');
        if (!m1 || !t1 || !t1.children.length) return;
        var m2 = m1.cloneNode(false); m2.removeAttribute('id'); m2.classList.add('is-rev'); m2.setAttribute('aria-hidden', 'true');
        var t2 = document.createElement('div'); t2.className = 'marquee-track';
        var kids = Array.prototype.slice.call(t1.children); kids.reverse().forEach(function (k) { var c = k.cloneNode(true); c.setAttribute('aria-hidden', 'true'); t2.appendChild(c); });
        m2.appendChild(t2); m1.parentNode.insertBefore(m2, m1.nextSibling);
    })();

    function panelSeen(p) {
        if (p.getAttribute('data-hs-id') === 'problem' && ps && ps.__story) ps.__story();
    }

    sync();
    topUpd();
    hashJump();
    window.HScroll = { go: goTo, enabled: function () { return on; }, index: function () { return activeIdx; }, count: panels.length };
})();
