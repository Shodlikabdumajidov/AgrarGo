/* ===== Obuna va 1 oylik bepul sinov =====
 * js/app.js'dan ajratilgan (app.js'dan KEYIN yuklanadi). Barcha global nomlar o'zgarmagan: app.js scope'idagi el, T, dashContent, currentUser va h.k. runtime'da ishlatiladi. */
// ===== Obuna va 1 oylik bepul sinov =====
const SUB_ROLES = ['FARMER', 'DRIVER', 'MARKET'];
const SUB_MONTHS = [1, 3, 6, 12];
const SUB_BLOCKED = {
    FARMER: "E'lon berish va ombor e'lonlari",
    MARKET: 'Yuk bron qilish',
    DRIVER: 'Yuklarni qabul qilish'
};
const SUB_PERKS = {
    FARMER: ["Cheksiz e'lon joylash", "Omborxonaga yuk topshirish", "To'lov kafolati (Escrow) va GPS kuzatuv"],
    MARKET: ["Fermerlardan to'g'ridan-to'g'ri bron qilish", "Kafolatli to'lov to'lov va yuk kuzatuvi", "Moliya hisobotlari va Excel"],
    DRIVER: ["To'lovi kafolatlangan yuklarni qabul qilish", "GPS va harakat jurnali (ELD)", "Marshrut va daromad statistikasi"]
};
let subState = null;
let subRedirectAt = 0;

function subApplies(user) { return !!user && SUB_ROLES.indexOf(user.role) !== -1; }
function addDaysTo(d, n) { return new Date(d.getTime() + n * 86400000); }
function subMoney(n) { return T('{0} so\'m', formatNumber(n)); }

async function loadSubscription() {
    const user = currentUser();
    if (!subApplies(user)) { subState = null; renderSubBanner(); return null; }
    try { subState = await authed('GET', '/subscription'); } catch (err) { return subState; }
    renderSubBanner();
    return subState;
}

// 402 (sinov/obuna tugagan): ochiq oynalar yopilib, foydalanuvchi to'lov sahifasiga yo'naltiriladi
function handleSubscriptionRequired() {
    const now = Date.now();
    if (now - subRedirectAt < 1500) return;
    subRedirectAt = now;
    const user = currentUser();
    if (!subApplies(user)) return;
    subState = Object.assign({}, subState || {}, { state: 'EXPIRED', hasAccess: false, daysLeft: 0, expiringSoon: false });
    [closeProductModal, closeBookingModal, closeMyProducts, closeWhModal].forEach(function (fn) { try { fn(); } catch (e) {} });
    showToast("Bepul sinov muddati tugadi. Davom etish uchun obunani uzaytiring.");
    openDashboard('subscription');
}

// Banner holati: null (ko'rsatilmaydi) | { tone: '', 'warn', 'bad', icon, title, sub, frac }
function subBannerModel(s, user) {
    if (!s || s.state === 'EXEMPT') return null;
    const until = formatDate(s.accessEndsAt);
    if (s.state === 'EXPIRED') {
        return { tone: 'bad', icon: 'fa-lock', title: 'Bepul sinov muddati tugadi',
            sub: T("{0} bloklangan. Davom etish uchun obunani uzaytiring.", T(SUB_BLOCKED[user.role] || '')), frac: 0 };
    }
    if (s.expiringSoon) {
        const title = s.state === 'TRIAL' ? T('Sinov muddati {0} kunda tugaydi', s.daysLeft) : T('Obuna {0} kunda tugaydi', s.daysLeft);
        return { tone: 'warn', icon: 'fa-hourglass-half', title: title, sub: T('{0} dan keyin asosiy funksiyalar bloklanadi.', until), frac: s.daysLeft / 30 };
    }
    if (s.state === 'TRIAL') {
        return { tone: '', icon: 'fa-gift', title: T('Bepul sinov: {0} kun qoldi', s.daysLeft), sub: T('Sinov {0} da tugaydi.', until), frac: s.daysLeft / 30 };
    }
    return null; // pullik obuna faol va uzoq muddatli
}

function renderSubBanner() {
    const slot = document.getElementById('sub-banner-slot');
    if (!slot) return;
    const user = currentUser();
    const m = subApplies(user) ? subBannerModel(subState, user) : null;
    // Tab yonidagi indikator nuqta
    document.querySelectorAll('.dash-tab[data-tab="subscription"] .sub-tab-dot').forEach(function (d) { d.remove(); });
    const tab = document.querySelector('.dash-tab[data-tab="subscription"]');
    if (tab && m && m.tone) tab.appendChild(el('span', ['sub-tab-dot', m.tone].join(' ')));
    if (!m || dashTab === 'subscription') { slot.replaceChildren(); return; }
    const box = el('div', ['sub-banner', m.tone].join(' '));
    box.setAttribute('role', 'status');
    box.appendChild(el('span', 'sb-ico', ''));
    box.firstChild.appendChild(el('i', ['fa-solid', m.icon].join(' ')));
    const txt = el('div', 'min-w-0 flex-1 basis-56');
    txt.appendChild(el('div', 'font-extrabold text-white', m.title));
    txt.appendChild(el('div', 'text-sm text-slate-300', m.sub));
    if (m.frac > 0) {
        const bar = el('div', 'sub-bar');
        const fill = el('i');
        fill.style.width = Math.round(Math.min(1, m.frac) * 100) + '%';
        bar.appendChild(fill);
        txt.appendChild(bar);
    }
    box.appendChild(txt);
    const go = el('button', ['px-5 py-2.5 rounded-xl text-sm font-extrabold transition active:scale-95', m.tone === 'bad' ? 'bg-rose-500 hover:bg-rose-400 text-white' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'].join(' '), 'Obunani uzaytirish');
    go.type = 'button';
    go.addEventListener('click', function () { selectDashTab('subscription'); });
    box.appendChild(go);
    slot.replaceChildren(box);
}

function subRing(s) {
    const C = 2 * Math.PI * 52;
    const frac = Math.min(1, (s.daysLeft || 0) / 30);
    const tone = s.state === 'EXPIRED' ? 'bad' : s.expiringSoon ? 'warn' : '';
    const wrap = el('div', ['sub-ring', tone].join(' '));
    wrap.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="52" fill="none" stroke-width="9"/><circle class="val" cx="60" cy="60" r="52" fill="none" stroke-width="9" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/></svg>';
    const mid = el('div', 'mid');
    mid.appendChild(el('div', 'text-4xl font-black text-white', String(s.daysLeft || 0)));
    mid.appendChild(el('div', 'text-[11px] font-bold uppercase tracking-wider text-slate-400', 'kun qoldi'));
    wrap.appendChild(mid);
    requestAnimationFrame(function () { requestAnimationFrame(function () {
        const v = wrap.querySelector('.val'); if (v) v.setAttribute('stroke-dashoffset', (C * (1 - frac)).toFixed(1));
    }); });
    return wrap;
}

async function renderDashSubscription(user) {
    const rid = ++dashRenderId;
    renderSubBanner();
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', "Obuna ma'lumotlari yuklanmoqda..."));
    let s, hist;
    try {
        s = await authed('GET', '/subscription');
        hist = subApplies(user) ? await authed('GET', '/subscription/history') : [];
    } catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashSubscription(user); }));
    }
    if (rid !== dashRenderId) return;
    subState = s;
    renderSubBanner();
    const nodes = [];
    nodes.push(sectionTitle('Obuna', "Tarifingiz, sinov muddati va to'lov tarixi"));

    const head = el('div', 'glass rounded-3xl border border-white/10 p-6 flex flex-wrap items-center gap-6');
    if (s.state === 'EXEMPT') {
        head.appendChild(el('i', 'fa-solid fa-shield-halved text-4xl text-emerald-400'));
        head.appendChild(el('p', 'text-slate-300 font-medium flex-1', "Sizning rolingiz uchun obuna talab qilinmaydi."));
        nodes.push(head); dashContent.replaceChildren.apply(dashContent, nodes); return;
    }
    head.appendChild(subRing(s));
    const info = el('div', 'min-w-0 flex-1 basis-60 space-y-2');
    const stLabel = { TRIAL: 'Bepul sinov', ACTIVE: 'Obuna faol', EXPIRED: 'Muddati tugagan' }[s.state];
    const stCls = { TRIAL: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', ACTIVE: 'bg-sky-500/15 text-sky-300 border-sky-500/30', EXPIRED: 'bg-rose-500/15 text-rose-300 border-rose-500/30' }[s.state];
    info.appendChild(el('span', ['inline-block px-3 py-1 rounded-full border text-xs font-extrabold uppercase tracking-wider', stCls].join(' '), stLabel));
    info.appendChild(el('div', 'text-2xl font-black text-white', T('{0} / oy', subMoney(s.priceUzs))));
    const lines = [];
    if (s.trialEndsAt) lines.push(T('Sinov tugashi: {0}', formatDate(s.trialEndsAt)));
    if (s.subscriptionEndsAt) lines.push(T('Obuna tugashi: {0}', formatDate(s.subscriptionEndsAt)));
    lines.forEach(function (l) { info.appendChild(el('div', 'text-sm text-slate-400', l)); });
    if (s.state === 'EXPIRED') info.appendChild(el('div', 'text-sm text-rose-300 font-semibold', T('{0} bloklangan.', T(SUB_BLOCKED[user.role]))));
    head.appendChild(info);
    nodes.push(head);

    // Muddat tanlash
    const pick = el('div', 'glass rounded-3xl border border-white/10 p-6 space-y-5');
    pick.appendChild(el('h4', 'font-extrabold text-white', 'Obunani uzaytirish'));
    const monthSel = el('select', 'auth-input');
    monthSel.id = 'sub-months';
    monthSel.setAttribute('aria-label', 'Obuna muddati');
    SUB_MONTHS.forEach(function (m) {
        const o = el('option', '', T('{0} oy', m) + ' — ' + subMoney(s.priceUzs * m));
        o.value = String(m);
        monthSel.appendChild(o);
    });
    let months = 1;
    const total = el('div', 'text-3xl font-black text-emerald-300');
    const until = el('div', 'text-sm text-slate-400');
    const base = s.accessEndsAt && new Date(s.accessEndsAt) > new Date() ? new Date(s.accessEndsAt) : new Date();
    const sync = function () {
        total.textContent = subMoney(s.priceUzs * months);
        until.textContent = T('Yangi muddat: {0} gacha', formatDate(addDaysTo(base, 30 * months).toISOString()));
    };
    monthSel.addEventListener('change', function () { months = Number(monthSel.value); sync(); });
    const pickRow = el('div', 'max-w-sm');
    pickRow.appendChild(el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', 'Obuna muddati'));
    pickRow.lastChild.htmlFor = 'sub-months';
    pickRow.appendChild(monthSel);
    pick.appendChild(pickRow);
    const foot = el('div', 'flex flex-wrap items-end justify-between gap-4');
    const sum = el('div', 'space-y-1');
    sum.appendChild(el('div', 'text-xs font-bold uppercase tracking-wider text-slate-400', 'Jami'));
    sum.appendChild(total);
    sum.appendChild(until);
    foot.appendChild(sum);
    const pay = el('button', 'px-8 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold shadow-lg shadow-emerald-500/25 transition active:scale-95 disabled:opacity-60');
    pay.type = 'button';
    pay.appendChild(el('i', 'fa-solid fa-lock mr-2'));
    pay.appendChild(el('span', '', "To'lash"));
    pay.addEventListener('click', async function () {
        pay.disabled = true;
        try {
            const r = await authed('POST', '/subscription/pay', { months: months });
            subState = Object.assign({}, subState, r.subscription);
            showSuccessCheck('Obuna uzaytirildi!', T('{0} gacha faol', formatDate(r.subscription.accessEndsAt)), 'subscription');
            renderDashSubscription(currentUser());
        } catch (err) {
            if (err.status !== 401) showToast(err.messages[0]);
            pay.disabled = false;
        }
    });
    foot.appendChild(pay);
    pick.appendChild(foot);
    pick.appendChild(el('p', 'text-xs text-slate-500', "Hozircha to'lov simulyatsiya rejimida: haqiqiy pul yechilmaydi. Qolgan sinov kunlari yo'qolmaydi."));
    sync();
    nodes.push(pick);

    // Tarifga nimalar kiradi
    const perks = el('div', 'glass rounded-3xl border border-white/10 p-6 space-y-3');
    perks.appendChild(el('h4', 'font-extrabold text-white', 'Tarifga kiradi'));
    const ul = el('ul', 'tariff-list');
    (SUB_PERKS[user.role] || []).forEach(function (p) {
        const li = el('li');
        li.appendChild(el('i', 'fa-solid fa-check'));
        li.appendChild(el('span', '', p));
        ul.appendChild(li);
    });
    perks.appendChild(ul);
    nodes.push(perks);

    // To'lov tarixi
    const hbox = el('div', 'glass rounded-3xl border border-white/10 p-6 space-y-3');
    hbox.appendChild(el('h4', 'font-extrabold text-white', "To'lov tarixi"));
    if (!hist.length) hbox.appendChild(el('p', 'text-sm text-slate-400', "Hali to'lovlar yo'q. Sinov muddati davomida hammasi bepul."));
    hist.forEach(function (h) {
        const row = el('div', 'flex flex-wrap items-center justify-between gap-2 py-2.5 border-t border-white/10 text-sm');
        const l = el('div', 'min-w-0');
        l.appendChild(el('div', 'font-bold text-slate-100', T('{0} oy', h.months)));
        l.appendChild(el('div', 'text-xs text-slate-400', T('{0} — {1}', formatDate(h.periodStart), formatDate(h.periodEnd))));
        row.appendChild(l);
        row.appendChild(el('div', 'font-extrabold text-emerald-300', subMoney(h.amountUzs)));
        hbox.appendChild(row);
    });
    nodes.push(hbox);
    dashContent.replaceChildren.apply(dashContent, nodes);
}
