/* ===== Kabinet pastki Dock (mobil) va «Yana» bottom-sheet =====
 * app.js'dan ajratilgan. app.js'dan KEYIN yuklanadi (defer, tartib saqlanadi): el, T, dashTabsFor, dashGroupOf,
 * dashboardView, dashTab, currentUser, selectDashTab va filtr o'zgaruvchilari app.js'ning global scope'idan olinadi.
 * Global funksiyalar o'zgarmagan: buildDashDock, dockSync, dockBadges, openDockSheet, closeDockSheet. */
/**
 * Mobil pastki «Dock»: 5 ta qisqa tab (4 asosiy + «Yana»). Faol tab ostida yumshoq yashil «kapsula» transform bilan sirpanadi.
 * Qolgan bo'limlar «Yana» bottom-sheet'ida. Desktop (≥1024px) yon panel o'zgarmaydi: dock CSS bilan yashirin.
 */
const DOCK_SHORT = { overview: 'Asosiy', products: "E'lonlar", bookings: 'Zakazlar', agrostore: "Do'kon", loads: 'Yuklar', myloads: "Yo'lim", dfinance: 'Moliya', payments: 'Moliya', profile: 'Profil', news: 'Yangiliklar', tare: 'Tara', agent: 'Agent', asposts: "E'lonlar", lmarket: 'Bozor', lcart: 'Savat', lorders: 'Zakazlar', cashback: 'Keshbek', dispatch: 'Asosiy', whboard: 'Zonalar', whunits: 'Kameralar', whorders: 'Zakazlar', 'adm-dashboard': 'Panel', 'adm-users': 'Foydalanuvchi', 'adm-products': 'Mahsulot' };
let dockMore = [];
function dockLabel(t) { return DOCK_SHORT[t[0]] ? T(DOCK_SHORT[t[0]]) : String(T(t[2]) || '').split(/[\s\/(&]+/)[0]; }
function buildDashDock(user) {
    let dock = document.getElementById('dash-dock');
    if (!dock) {
        dock = el('nav', 'dash-dock');
        dock.id = 'dash-dock';
        dock.setAttribute('aria-label', 'Kabinet bo\'limlari');
        dashboardView.appendChild(dock);
    }
    const tabs = dashTabsFor(user).filter(function (t) { return t[3] !== 'soon'; });
    const more = tabs.length > 5;
    const main = more ? tabs.slice(0, 4) : tabs;
    dockMore = more ? tabs.slice(4) : [];
    const inner = el('div', 'dock-in');
    inner.style.setProperty('--n', String(main.length + (more ? 1 : 0)));
    inner.appendChild(el('span', 'dock-pill'));
    main.forEach(function (t) {
        const b = el('button', 'dock-btn');
        b.type = 'button';
        b.dataset.tab = t[0];
        b.appendChild(el('i', 'fa-solid ' + t[1]));
        b.appendChild(el('span', 'dock-lbl', dockLabel(t)));
        b.appendChild(el('span', 'dock-badge hidden'));
        b.addEventListener('click', function () { dashBookingFilter = 'ALL'; dashShipFilter = 'ALL'; dashPayFilter = 'ALL'; payConfirm = null; selectDashTab(t[0]); });
        inner.appendChild(b);
    });
    if (more) {
        const b = el('button', 'dock-btn');
        b.type = 'button';
        b.dataset.tab = '__more';
        b.setAttribute('aria-haspopup', 'dialog');
        b.appendChild(el('i', 'fa-solid fa-ellipsis'));
        b.appendChild(el('span', 'dock-lbl', T('Yana')));
        b.addEventListener('click', openDockSheet);
        inner.appendChild(b);
    }
    dock.replaceChildren(inner);
    try { new MutationObserver(function () { dockBadges(); }).observe(document.getElementById('dash-tabs'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] }); } catch (e) {}
    dockSync(dashGroupOf(user.role, dashTab));
}
function dockBadges() {
    document.querySelectorAll('#dash-dock .dock-btn').forEach(function (b) {
        const src = document.getElementById('dash-badge-' + b.dataset.tab);
        const dst = b.querySelector('.dock-badge');
        if (!dst) return;
        const n = src && !src.classList.contains('hidden') ? src.textContent : '';
        dst.textContent = n;
        dst.classList.toggle('hidden', !n);
    });
}
function dockSync(menuTab) {
    const inner = document.querySelector('#dash-dock .dock-in');
    if (!inner) return;
    const btns = Array.prototype.slice.call(inner.querySelectorAll('.dock-btn'));
    let idx = btns.findIndex(function (b) { return b.dataset.tab === menuTab; });
    if (idx < 0) idx = btns.findIndex(function (b) { return b.dataset.tab === '__more'; });
    btns.forEach(function (b, i) { b.classList.toggle('active', i === idx); if (i === idx) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    inner.style.setProperty('--i', String(Math.max(0, idx)));
    inner.classList.toggle('dock-none', idx < 0);
    dockBadges();
}
function closeDockSheet() { const s = document.getElementById('dock-sheet'); if (s) s.remove(); }
function openDockSheet() {
    closeDockSheet();
    const cur = dashGroupOf((currentUser() || {}).role, dashTab);
    const wrap = el('div', 'dock-sheet');
    wrap.id = 'dock-sheet';
    const back = el('div', 'dock-sheet-bg');
    back.addEventListener('click', closeDockSheet);
    const panel = el('div', 'dock-sheet-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', T('Yana'));
    panel.appendChild(el('div', 'dock-sheet-grip'));
    panel.appendChild(el('div', 'dock-sheet-title', T('Boshqa bo\'limlar')));
    const grid = el('div', 'dock-sheet-grid');
    dockMore.forEach(function (t) {
        const b = el('button', 'dock-sheet-item' + (t[0] === cur ? ' active' : ''));
        b.type = 'button';
        b.appendChild(el('span', 'dock-sheet-ic', ''));
        b.firstChild.appendChild(el('i', 'fa-solid ' + t[1]));
        b.appendChild(el('span', 'dock-sheet-tx', T(t[2])));
        b.addEventListener('click', function () { closeDockSheet(); dashBookingFilter = 'ALL'; dashShipFilter = 'ALL'; dashPayFilter = 'ALL'; payConfirm = null; selectDashTab(t[0]); });
        grid.appendChild(b);
    });
    panel.appendChild(grid);
    wrap.appendChild(back);
    wrap.appendChild(panel);
    document.body.appendChild(wrap);
    const first = grid.querySelector('button'); if (first) first.focus();
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDockSheet(); });
document.addEventListener('i18n:change', function () { const u = currentUser(); if (u && document.getElementById('dash-dock')) { closeDockSheet(); buildDashDock(u); } });
