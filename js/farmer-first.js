/* ===== Dehqon uchun birinchi ekran: 3 ta aniq yo'l + ochiq narxlar oynasi =====
 * Mehmon (ro'yxatdan o'tmagan) ham bugungi bozor narxlarini ko'ra oladi: GET /public/market-prices. */
(function () {
    var tr = function (k) { return typeof T === 'function' ? T.apply(null, arguments) : k; };
    var ov = null, cache = null;
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
    function fmt(n) { return Number(n || 0).toLocaleString('ru-RU').replace(/\u00a0/g, ' '); }
    function close() { if (!ov) return; ov.remove(); ov = null; document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    function row(r) {
        var a = el('div', 'ff-row'), l = el('div', 'ff-row-l'), rr = el('div', 'ff-row-r');
        l.appendChild(el('b', '', r.productName)); l.appendChild(el('small', '', r.marketName));
        rr.appendChild(el('b', '', fmt(r.priceToday) + ' ' + tr("so'm")));
        var t = el('small', 'ff-tr ff-' + r.trend, r.trend === 'up' ? '▲ +' + fmt(r.diff) : r.trend === 'down' ? '▼ ' + fmt(r.diff) : '— ' + tr("o'zgarmagan"));
        rr.appendChild(t); a.appendChild(l); a.appendChild(rr); return a;
    }
    function openPrices() {
        if (ov) return;
        ov = el('div', 'ff-ov'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', tr('Bugungi bozor narxlari'));
        var box = el('div', 'ff-box'), head = el('div', 'ff-head');
        head.appendChild(el('h3', '', tr('Bugungi bozor narxlari')));
        var x = el('button', 'ff-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', tr('Yopish')); x.onclick = close; head.appendChild(x);
        var q = el('input', 'ff-q'); q.type = 'search'; q.placeholder = tr('Mahsulot yoki bozor nomi'); q.setAttribute('aria-label', tr('Qidirish'));
        var list = el('div', 'ff-list'); list.setAttribute('aria-live', 'polite');
        var note = el('p', 'ff-foot', tr("Narxlarni ko'rish uchun ro'yxatdan o'tish shart emas."));
        var cta = el('button', 'ff-btn ff-btn-main ff-cta'); cta.type = 'button'; cta.appendChild(el('span', '', tr('Hosilimni sotish'))); cta.onclick = function () { close(); sell(); };
        box.appendChild(head); box.appendChild(q); box.appendChild(list); box.appendChild(note); box.appendChild(cta); ov.appendChild(box);
        ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
        document.body.appendChild(ov); document.body.style.overflow = 'hidden'; document.addEventListener('keydown', onKey);
        function paint() {
            var s = q.value.trim().toLowerCase(); list.replaceChildren();
            var rows = (cache || []).filter(function (r) { return !s || (r.productName + ' ' + r.marketName).toLowerCase().indexOf(s) !== -1; });
            if (!rows.length) { list.appendChild(el('p', 'ff-empty', cache ? tr('Hech narsa topilmadi') : tr('Yuklanmoqda…'))); return; }
            rows.forEach(function (r) { list.appendChild(row(r)); });
        }
        q.oninput = paint; paint();
        if (cache) return;
        fetch(API_URL + '/public/market-prices').then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (d) { cache = Array.isArray(d) ? d : []; if (ov) paint(); })
            .catch(function () { if (!ov) return; list.replaceChildren(el('p', 'ff-empty', tr("Narxlarni yuklab bo'lmadi. Birozdan keyin qayta urinib ko'ring."))); });
    }
    function sell() { if (typeof onPostAdClick === 'function') onPostAdClick(); else if (typeof openAuthModal === 'function') openAuthModal('register', 'FARMER'); }
    function help() { window.location.href = 'tel:+998781400909'; }
    function operator() { if (typeof openOperatorModal === 'function') openOperatorModal(); else help(); }
    function init() {
        var p = document.getElementById('ff-prices'), s = document.getElementById('ff-sell'), h = document.getElementById('ff-help');
        if (p) p.addEventListener('click', function () { if (role === 'driver') openMap(); else openPrices(); }); if (s) s.addEventListener('click', sell); if (h) h.addEventListener('click', help);
        var o = document.getElementById('ff-op'); if (o) o.addEventListener('click', operator);
    }
    // Slaydga (rolga) moslash: haydovchida ikkinchi tugma — "Yo'l xaritasi", fermer va marketda — "Bugungi bozor narxlari"
    var role = 'farmer';
    function openMap() { if (typeof openEld === 'function') openEld(); else openPrices(); }
    function paintRole(r) {
        role = r || 'farmer'; var p = document.getElementById('ff-prices'); if (!p) return;
        var sp = p.querySelector('span'), ic = p.querySelector('i');
        if (sp) sp.textContent = role === 'driver' ? "Yo'l xaritasi" : 'Bugungi bozor narxlari';
        if (ic) ic.className = role === 'driver' ? 'fa-solid fa-route' : 'fa-solid fa-chart-line';
    }
    document.addEventListener('hero:role', function (e) { paintRole(e.detail); });
    // Soddalashtirilgan ro'yxatdan o'tgan foydalanuvchiga: qolgan ma'lumotlarni "Profil"da to'ldirish eslatmasi (sessiyada bir marta)
    function incomplete(u) {
        if (!u) return false;
        if (u.role === 'FARMER') return !(u.farmer && u.farmer.region && u.farmer.district);
        if (u.role === 'DRIVER') return !!(u.driver && (!u.driver.region || !Number(u.driver.capacityKg) || !u.driver.vehicleType || /^NEW[0-9A-F]{12}$/.test(u.driver.plateNumber || '')));
        if (u.role === 'MARKET') return !(u.market && u.market.region && u.market.district);
        if (u.role === 'CONSUMER') return !(u.consumer && u.consumer.region && u.consumer.district);
        return false;
    }
    if (typeof openDashboard === 'function' && typeof currentUser === 'function') {
        var od = openDashboard;
        openDashboard = function () {
            var r = od.apply(this, arguments);
            try {
                var u = currentUser();
                if (incomplete(u) && !sessionStorage.getItem('ff_profile_hint') && typeof showToast === 'function') {
                    sessionStorage.setItem('ff_profile_hint', '1');
                    setTimeout(function () { showToast(tr("Profilingizni to'ldiring: «Profil» bo'limida viloyat va boshqa ma'lumotlarni kiriting."), 6000); }, 1200);
                }
            } catch (e) { /* */ }
            return r;
        };
    }
    window.FarmerFirst = { openPrices: openPrices, close: close };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
