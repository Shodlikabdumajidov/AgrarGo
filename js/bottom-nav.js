/* ===== Pastki navigatsiya (Bottom Nav) =====
 * js/app.js'dan ajratilgan. Yuklanishda dashboardView, rolePage, notFoundView, catalogView ishlatilgani uchun barcha bo'lim fayllaridan KEYIN yuklanadi. */
// ===== Pastki navigatsiya (Bottom Nav) =====
const bottomNav = document.getElementById('bottom-nav');
function bnCloseOverlays() {
    if (catalogView.classList.contains('open')) closeCatalog();
    if (dashboardView.classList.contains('open')) closeDashboard();
    if (rolePage.classList.contains('open')) closeRolePage();
    if (sidebar.classList.contains('open')) toggleSidebar();
    closeAccountMenu();
}
function bnGo(id) {
    const user = currentUser();
    if (id === 'home') { bnCloseOverlays(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (id === 'market') { bnCloseOverlays(); scrollToMarket(); }
    else if (id === 'prices') {
        if (user) { if (sidebar.classList.contains('open')) toggleSidebar(); openDashboard('prices'); }
        else if (window.FarmerFirst) window.FarmerFirst.openPrices();
        else { afterLoginAction = function () { openDashboard('prices'); }; openAuthModal('login'); }
    }
    else if (id === 'eld') openEld();
    else if (id === 'cabinet') { if (user) { if (rolePage.classList.contains('open')) closeRolePage(); openDashboard(); } else openAuthModal('login'); }
    setTimeout(bnSync, 60);
}
function bnActive() {
    if (dashboardView.classList.contains('open')) return dashTab === 'prices' ? 'prices' : (dashTab === 'eld' || dashTab === 'adm-shipments' ? 'eld' : 'cabinet');
    if (rolePage.classList.contains('open')) return rpRole === 'DRIVER' ? 'eld' : null;
    if (catalogView.classList.contains('open')) return 'market';
    return window.scrollY < window.innerHeight * 0.6 ? 'home' : null;
}
function bnSync() {
    const cur = bnActive();
    bottomNav.querySelectorAll('.bn-item').forEach(function (b) {
        const on = b.dataset.bn === cur;
        b.classList.toggle('active', on);
        if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    document.getElementById('bn-cabinet-label').textContent = T(currentUser() ? 'Sahifam' : 'Kirish');
    document.body.classList.toggle('bn-hide', notFoundView.classList.contains('open'));
}
bottomNav.addEventListener('click', function (e) { const b = e.target.closest('[data-bn]'); if (b) bnGo(b.dataset.bn); });
let bnTick = false;
window.addEventListener('scroll', function () { if (bnTick) return; bnTick = true; requestAnimationFrame(function () { bnTick = false; bnSync(); }); }, { passive: true });
[dashboardView, rolePage, notFoundView, catalogView].forEach(function (n) { new MutationObserver(bnSync).observe(n, { attributes: true, attributeFilter: ['class'] }); });
window.addEventListener('resize', bnSync);
bnSync();

startLiveReviews();
loadLeaderboard();
setInterval(function () { if (!document.hidden) loadLeaderboard(); }, 300000);
if (location.hash === '#market') openCatalog();
routeRoleHash();
routeNotFound();

// ⚡️ Demo: taqdimot uchun e'lon formasini tayyor namuna bilan bir zumda to'ldiradi
(function () {
    const b = document.getElementById('product-demo'); if (!b) return;
    b.addEventListener('click', function () {
        const f = productForm, set = function (el, v) { if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
        set(f.name, 'Qizil olma (Golden)');
        const opt = Array.prototype.find.call(f.category.options, function (o) { return /meva/i.test(o.value) || /meva/i.test(o.textContent); }); if (opt) set(f.category, opt.value);
        set(f.unit, 'kg'); set(f.pricePerKg, '9000');
        if (metroBlock) metroBlock.setValue({ qualityGrade: 'PREMIUM', packagingType: 'PLASTIC_CRATE_STD', crateCount: 50, grossWeightKg: 1070, scaleCertNumber: 'UZ-NIM-2026-4812' }); // Netto avtomatik: 1070 − 50×1.4 = 1000 kg
        showToast('⚡️ ' + T("Demo ma'lumotlar to'ldirildi"), 2500);
    });
})();

