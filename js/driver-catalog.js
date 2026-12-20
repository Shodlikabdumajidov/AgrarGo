/* ===== Haydovchi e'lonlari katalogi =====
 * js/app.js'dan ajratilgan (2-bosqich). app.js'dan keyin yuklanadi; global nomlar o'zgarmagan. */
// ===== HAYDOVCHI E'LONLARI KATALOGI =====
const TRAILER_LABEL = { DRY_VAN: 'Dry Van', REEFER: 'Reefer', FLATBED: 'Flatbed', DROP_DECK: 'Drop-Deck', TENT: 'Tent', BOX_TRUCK: 'Box Truck', TIPPER: 'Tipper', OTHER: 'Boshqa' };
const EXTRA_META = {
    LOADERS: ['👷', 'Yuklovchi xizmati'], TEMP_CONTROL: ['🧊', 'Harorat nazorati'], STRAPS_TARPS: ['🔒', 'Tasmalash va Brezent'],
    LIFTGATE: ['🏗', 'Gidravlik bort (Liftgate)'], GPS_247: ['📞', '24/7 GPS kuzatuv va shoshilinch yetkazib berish']
};
const dpState = { geo: null, q: '', status: '', trailer: '', extras: [], items: [], mine: [], rid: 0, timer: null, editing: null };
let dpRadar = null;
const dpModal = document.getElementById('dp-modal');
const dpForm = document.getElementById('dp-form');
const dpAlert = document.getElementById('dp-alert');

function dpEta(min) {
    if (min === null || min === undefined) return '';
    if (min < 60) return T('{0} daqiqada yetib boradi', min);
    return T('{0} soat {1} daqiqada yetib boradi', Math.floor(min / 60), min % 60);
}
function dpPhoto(url) { return API_URL + url; }

function dpSlider(p) {
    const box = el('div', 'dp-slider');
    const slides = el('div', 'dp-slides');
    if (p.photos.length) {
        p.photos.forEach(function (u) {
            const im = el('img'); im.src = dpPhoto(u); im.alt = T(TRAILER_LABEL[p.trailerType]); im.loading = 'lazy';
            slides.appendChild(im);
        });
    } else {
        const ph = el('div', 'dp-ph'); ph.appendChild(el('i', 'fa-solid fa-truck-moving'));
        slides.appendChild(ph);
    }
    box.appendChild(slides);
    box.appendChild(el('span', ['dp-badge', p.status].join(' '), p.status === 'AVAILABLE' ? '🟢 ' + T("Bo'sh") : '🔵 ' + T("Yo'lda")));
    if (p.photos.length > 1) {
        const dots = el('div', 'dp-dots');
        p.photos.forEach(function (_, i) { dots.appendChild(el('i', i === 0 ? 'on' : '')); });
        box.appendChild(dots);
        const go = function (dir) { slides.scrollBy({ left: dir * slides.clientWidth, behavior: 'smooth' }); };
        [['fa-chevron-left', -1, 'left-2'], ['fa-chevron-right', 1, 'right-2']].forEach(function (n) {
            const b = el('button', ['dp-nav', n[2]].join(' ')); b.type = 'button';
            b.setAttribute('aria-label', n[1] < 0 ? T('Oldingi rasm') : T('Keyingi rasm'));
            b.appendChild(el('i', ['fa-solid', n[0]].join(' ')));
            b.addEventListener('click', function () { go(n[1]); });
            box.appendChild(b);
        });
        slides.addEventListener('scroll', function () {
            const idx = Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
            Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === idx); });
        }, { passive: true });
    }
    return box;
}

function buildDriverPostCard(p, i, viewer) {
    const own = viewer.role === 'DRIVER' && p.driver.userId === viewer.id;
    const c = el('article', ['dp-card', p.isActive ? '' : 'off'].join(' '));
    c.id = 'dpc-' + p.id;
    c.style.setProperty('--i', String(Math.min(i, 12)));
    c.appendChild(dpSlider(p));
    const body = el('div', 'p-5 flex flex-col gap-3 flex-1');
    // Sarlavha: rasm, ism, telefon, reyting, verified
    const head = el('div', 'flex items-center gap-3');
    if (p.driver.avatarUrl) { const av = el('img', 'dp-av'); av.src = API_URL + p.driver.avatarUrl; av.alt = ''; head.appendChild(av); }
    else head.appendChild(el('div', 'dp-av', p.driver.fullName.charAt(0).toUpperCase()));
    const who = el('div', 'min-w-0 flex-1');
    const nm = el('div', 'flex items-center gap-1.5 font-extrabold text-white');
    nm.appendChild(el('span', 'truncate', p.driver.fullName));
    if (p.driver.verified) nm.appendChild(verifiedMark());
    withPenalty(nm, p.driver.penaltyPoints);
    who.appendChild(nm);
    const phone = el('div', 'text-xs text-slate-400 font-mono', p.driver.phoneMasked);
    who.appendChild(phone);
    head.appendChild(who);
    const rate = el('div', 'text-right flex-none');
    rate.appendChild(el('div', 'text-lg font-black text-amber-300', (p.driver.rating.count ? p.driver.rating.avg.toFixed(1) : '—') + ' ★'));
    rate.appendChild(el('div', 'text-[10px] text-slate-500', T('{0} ta baho', p.driver.rating.count)));
    head.appendChild(rate);
    body.appendChild(head);
    body.appendChild(trustLine({ status: p.driver.status, topBadges: p.driver.topBadges, rank: p.driver.rank, unlocked: p.driver.unlocked, total: p.driver.total }));
    // Mashina
    const veh = el('div', 'flex flex-wrap items-center gap-2');
    veh.appendChild(el('span', 'dp-chip', '🚛 ' + T(TRAILER_LABEL[p.trailerType])));
    veh.appendChild(el('span', 'dp-chip', '⚖️ ' + T('{0} kg', formatNumber(p.capacityKg))));
    if (p.workHours) veh.appendChild(el('span', 'dp-chip', '🕒 ' + p.workHours));
    veh.appendChild(el('span', 'dp-chip', p.loadMode === 'LTL' ? '📦 LTL' : '🚚 FTL'));
    if (p.distanceKm !== undefined) veh.appendChild(el('span', 'dp-chip route', '📏 ' + T('{0} km uzoqlikda', formatNumber(p.distanceKm))));
    body.appendChild(veh);
    if (p.loadMode === 'LTL') body.appendChild(ltlBar(p.maxCapacityKg, p.availableCapacityKg, true));
    // Yo'nalishlar
    const rt = el('div', 'flex flex-wrap gap-1.5');
    p.routes.forEach(function (r) { rt.appendChild(el('span', 'dp-chip route', '🧭 ' + r)); });
    body.appendChild(rt);
    // Holat bloki
    const st = el('div', ['dp-status', p.status].join(' '));
    if (p.status === 'AVAILABLE') st.appendChild(el('div', 'font-extrabold', '🟢 ' + T("Bo'sh / Yuk kutmoqda")));
    else {
        st.appendChild(el('div', 'font-extrabold', '🔵 ' + T("Yo'lda — qaytish yukini qidirmoqda")));
        if (p.deliveryEtaAt) st.appendChild(el('div', '', T('Joriy yuk yetkaziladi: {0}', formatDateTime(p.deliveryEtaAt))));
        if (p.returnPickupAt) st.appendChild(el('div', '', T('Qaytish yukini olish: {0}', formatDateTime(p.returnPickupAt))));
    }
    const where = '📍 ' + p.currentLocation + (p.pickupEtaMinutes !== null ? ' · ' + dpEta(p.pickupEtaMinutes) : '');
    st.appendChild(el('div', 'mt-1 font-semibold', where));
    body.appendChild(st);
    // Narx
    if (p.pricePerKm || p.priceNote) {
        const pr = el('div', 'flex flex-wrap items-baseline gap-x-3 gap-y-1');
        if (p.pricePerKm) pr.appendChild(el('span', 'text-xl font-black text-white', T("{0} so'm / km", formatNumber(p.pricePerKm))));
        if (p.priceNote) pr.appendChild(el('span', 'text-xs text-slate-400 break-words', p.priceNote));
        const rb = rateBadge(p.marketRate);
        if (rb) pr.appendChild(rb);
        body.appendChild(pr);
    }
    if (p.extras.length) {
        const ex = el('div', 'flex flex-wrap gap-1.5');
        p.extras.forEach(function (k) { if (EXTRA_META[k]) ex.appendChild(el('span', 'dp-chip', EXTRA_META[k][0] + ' ' + T(EXTRA_META[k][1]))); });
        body.appendChild(ex);
    }
    if (p.description) body.appendChild(el('p', 'text-xs text-slate-400 leading-relaxed break-words', p.description));
    // Amallar
    const act = el('div', 'flex flex-wrap gap-2 mt-auto pt-3 border-t border-white/10');
    if (own) {
        act.appendChild(actionBtn('fa-pen', 'Tahrirlash', false, function () { openDpModal(p); }));
        act.appendChild(actionBtn(p.isActive ? 'fa-eye-slash' : 'fa-eye', p.isActive ? 'Yashirish' : 'Faollashtirish', false, async function () {
            try { await authed('PATCH', '/driver-posts/' + p.id, { isActive: !p.isActive }); loadDriverPosts(); } catch (err) { showToast((err.messages && err.messages[0]) || 'Xatolik', 3500, 'error'); }
        }));
        act.appendChild(actionBtn('fa-trash', "O'chirish", false, async function () {
            if (!confirm(T("E'lonni o'chirasizmi?"))) return;
            try { await authed('DELETE', '/driver-posts/' + p.id); loadDriverPosts(); } catch (err) { showToast((err.messages && err.messages[0]) || 'Xatolik', 3500, 'error'); }
        }));
    } else if (viewer.role !== 'DRIVER') {
        const contactBtn = actionBtn('fa-phone', "Bog'lanish", true, function () { dpContact(p, phone, contactBtn); });
        act.appendChild(contactBtn);
        if (viewer.role === 'FARMER' || viewer.role === 'MARKET') act.appendChild(actionBtn('fa-box-open', 'Yuk taklif qilish', false, function () { openOfferModal(p); }));
    }
    if (act.children.length) body.appendChild(act);
    c.appendChild(body);
    return c;
}

function renderDashDrivers(user) {
    dashRenderId++;
    dpState.q = ''; dpState.status = ''; dpState.trailer = ''; dpState.extras = []; dpState.items = []; dpState.mine = [];
    const nodes = [];
    const head = el('div', 'flex flex-wrap items-end justify-between gap-4');
    head.appendChild(sectionTitle('Haydovchilar katalogi', "Bo'sh sig'im va xizmatlar: mos haydovchini toping va to'g'ridan-to'g'ri bog'laning"));
    if (user.role === 'DRIVER') head.appendChild(actionBtn('fa-plus', "E'lon joylash", true, function () { openDpModal(null); }));
    nodes.push(head);
    const sw = el('div', 'pr-search');
    sw.appendChild(el('i', 'fa-solid fa-magnifying-glass'));
    const input = el('input');
    input.type = 'search'; input.id = 'dp-search'; input.maxLength = 80; input.autocomplete = 'off';
    input.placeholder = "Yo'nalish, shahar yoki haydovchi ismi bo'yicha qidiring...";
    input.setAttribute('aria-label', 'Qidiruv');
    input.addEventListener('input', function () { clearTimeout(dpState.timer); dpState.timer = setTimeout(function () { dpState.q = input.value.trim(); loadDriverPosts(); }, 250); });
    sw.appendChild(input);
    nodes.push(sw);
    const filters = el('div', 'dp-filter');
    const pill = function (label, on, fn) {
        const b = el('button', ['dp-pill', on ? 'on' : ''].join(' '), label); b.type = 'button';
        b.addEventListener('click', function () { fn(); renderDpFilters(); loadDriverPosts(); });
        return b;
    };
    filters.id = 'dp-filters';
    nodes.push(filters);
    if (dpRadar) dpRadar.destroy();
    dpRadar = createRadar(radarDrivers, loadDriverPosts, 'driver');
    nodes.push(dpRadar.node);
    const count = el('div', 'text-sm font-semibold text-slate-300'); count.id = 'dp-count';
    nodes.push(count);
    const res = el('div'); res.id = 'dp-results';
    nodes.push(res);
    dashContent.replaceChildren.apply(dashContent, nodes);
    void pill;
    renderDpFilters();
    loadDriverPosts();
}
function renderDpFilters() {
    const box = document.getElementById('dp-filters');
    if (!box) return;
    const mk = function (label, on, fn) {
        const b = el('button', ['dp-pill', on ? 'on' : ''].join(' '), label); b.type = 'button';
        b.addEventListener('click', function () { fn(); renderDpFilters(); loadDriverPosts(); });
        return b;
    };
    const nodes = [
        mk(T('Hammasi'), !dpState.status, function () { dpState.status = ''; }),
        mk('🟢 ' + T("Bo'sh"), dpState.status === 'AVAILABLE', function () { dpState.status = 'AVAILABLE'; }),
        mk('🔵 ' + T("Yo'lda"), dpState.status === 'ON_ROUTE', function () { dpState.status = 'ON_ROUTE'; })
    ];
    const sel = el('select', 'auth-input dp-trailer-filter'); sel.id = 'dp-trailer-filter'; sel.setAttribute('aria-label', T('Tirkama turi'));
    const o0 = el('option', '', T('Barcha tirkamalar')); o0.value = ''; sel.appendChild(o0);
    Object.keys(TRAILER_LABEL).forEach(function (k) { const o = el('option', '', TRAILER_LABEL[k]); o.value = k; sel.appendChild(o); });
    sel.value = dpState.trailer;
    sel.addEventListener('change', function () { dpState.trailer = sel.value; loadDriverPosts(); });
    nodes.push(sel);
    Object.keys(EXTRA_META).forEach(function (k) {
        nodes.push(mk(EXTRA_META[k][0] + ' ' + T(EXTRA_META[k][1]), dpState.extras.indexOf(k) !== -1, function () {
            const i = dpState.extras.indexOf(k);
            if (i === -1) dpState.extras.push(k); else dpState.extras.splice(i, 1);
        }));
    });
    box.replaceChildren.apply(box, nodes);
}

async function loadDriverPosts() {
    const box = document.getElementById('dp-results');
    const count = document.getElementById('dp-count');
    if (!box) return;
    const user = currentUser();
    const rid = ++dpState.rid;
    if (!dpState.items.length) {
        const g = el('div', 'dp-grid');
        for (let i = 0; i < 6; i++) g.appendChild(el('div', 'sk-card h-96'));
        box.replaceChildren(g);
    }
    const qs = [];
    if (dpState.q) qs.push('q=' + encodeURIComponent(dpState.q));
    if (dpState.status) qs.push('status=' + dpState.status);
    if (dpState.trailer) qs.push('trailerType=' + dpState.trailer);
    if (dpState.extras.length) qs.push('extras=' + dpState.extras.join(','));
    radarQuery(radarDrivers).forEach(function (q) { qs.push(q); });
    let items, mine = [], offers = [];
    try {
        items = await authed('GET', '/driver-posts' + (qs.length ? '?' + qs.join('&') : ''));
        if (user.role === 'DRIVER') { mine = await authed('GET', '/driver-posts/mine'); offers = await authed('GET', '/driver-posts/offers/mine').catch(function () { return []; }); }
    } catch (err) {
        if (err.status === 401 || rid !== dpState.rid) return;
        return box.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], loadDriverPosts));
    }
    if (rid !== dpState.rid) return;
    dpState.items = items; dpState.mine = mine;
    if (dpRadar) dpRadar.update(items.map(function (p) { return { id: p.id, cardId: 'dpc-' + p.id, lat: p.lat, lng: p.lng, title: p.driver.fullName, sub: p.currentLocation + ' · ' + T(TRAILER_LABEL[p.trailerType]) }; }));
    const parts = [];
    if (offers.length) parts.push(buildOffersSection(offers));
    if (mine.length) {
        parts.push(el('h4', 'text-sm font-extrabold uppercase tracking-wider text-emerald-300 mb-3', T("Mening e'lonlarim")));
        const g = el('div', 'dp-grid mb-8');
        mine.forEach(function (p, i) { g.appendChild(buildDriverPostCard(p, i, user)); });
        parts.push(g);
    }
    const others = items.filter(function (p) { return user.role !== 'DRIVER' || p.driver.userId !== user.id; });
    count.textContent = others.length ? T('Topildi: {0}', others.length) : '';
    if (!others.length) {
        parts.push(emptyState({ art: 'shipments', compact: true,
            title: qs.length ? 'Hech narsa topilmadi' : "Haydovchi e'lonlari hali yo'q",
            text: qs.length ? "Filtrlarni o'zgartirib ko'ring." : "Haydovchilar bo'sh sig'imini shu yerda e'lon qiladi.",
            cta: user.role === 'DRIVER' && !mine.length ? { label: "E'lon joylash", icon: 'fa-plus', fn: function () { openDpModal(null); } } : null }));
    } else {
        if (mine.length) parts.push(el('h4', 'text-sm font-extrabold uppercase tracking-wider text-slate-300 mb-3', T('Boshqa haydovchilar')));
        const g = el('div', 'dp-grid');
        others.forEach(function (p, i) { g.appendChild(buildDriverPostCard(p, i, user)); });
        parts.push(g);
    }
    box.replaceChildren.apply(box, parts);
}

// ----- E'lon yaratish / tahrirlash oynasi -----
function dpSyncRouteFields() { document.getElementById('dp-route-fields').classList.toggle('hidden', document.getElementById('dp-status').value !== 'ON_ROUTE'); }
document.getElementById('dp-status').addEventListener('change', dpSyncRouteFields);
function dpSyncMode() {
    const ltl = document.getElementById('dp-mode').value === 'LTL';
    document.getElementById('dp-avail-wrap').classList.toggle('hidden', !ltl);
    document.getElementById('dp-mode-hint').classList.toggle('hidden', !ltl);
}
document.getElementById('dp-mode').addEventListener('change', dpSyncMode);
function dpShowGeo() { document.getElementById('dp-geo-text').textContent = dpState.geo ? '📍 ' + T('Joylashuv aniqlandi') + ' (' + dpState.geo.lat.toFixed(2) + ', ' + dpState.geo.lng.toFixed(2) + ')' : T('Aniqlanmasa — shahar nomi bo\'yicha taxminiy joy olinadi'); }
document.getElementById('dp-geo-btn').addEventListener('click', async function () {
    try { const pos = await getPosition(); dpState.geo = { lat: pos.coords.latitude, lng: pos.coords.longitude }; dpShowGeo(); }
    catch (err) { showAuthAlert([T(geoErrorMessage(err))], 'error', dpAlert); }
});
(function () {
    const box = document.getElementById('dp-extras');
    Object.keys(EXTRA_META).forEach(function (k) {
        const l = el('label', 'flex items-center gap-2.5 rounded-xl border border-white/12 bg-white/5 px-3 py-2.5 text-sm font-semibold text-slate-200 cursor-pointer hover:border-emerald-500/50');
        const cb = el('input'); cb.type = 'checkbox'; cb.value = k; cb.className = 'w-4 h-4 accent-emerald-500';
        l.appendChild(cb); l.appendChild(el('span', '', EXTRA_META[k][0])); l.appendChild(el('span', '', EXTRA_META[k][1]));
        box.appendChild(l);
    });
})();
const dpPending = []; // yangi tanlangan (hali yuklanmagan) rasmlar
function dpRenderPhotos() {
    const box = document.getElementById('dp-photos');
    const nodes = [];
    const post = dpState.editing;
    (post ? post.photos : []).forEach(function (u, i) {
        const t = el('div', 'dp-thumb'); const im = el('img'); im.src = dpPhoto(u); im.alt = ''; t.appendChild(im);
        const x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', T("O'chirish"));
        x.addEventListener('click', async function () {
            try { dpState.editing = await authed('DELETE', '/driver-posts/' + post.id + '/photos/' + i); dpRenderPhotos(); } catch (err) { showAuthAlert(err.messages || ['Xatolik'], 'error', dpAlert); }
        });
        t.appendChild(x); nodes.push(t);
    });
    dpPending.forEach(function (f, i) {
        const t = el('div', 'dp-thumb'); const im = el('img'); im.alt = ''; im.src = URL.createObjectURL(f);
        im.addEventListener('load', function () { URL.revokeObjectURL(im.src); }); t.appendChild(im);
        const x = el('button', '', '✕'); x.type = 'button';
        x.addEventListener('click', function () { dpPending.splice(i, 1); dpRenderPhotos(); });
        t.appendChild(x); nodes.push(t);
    });
    box.replaceChildren.apply(box, nodes);
}
document.getElementById('dp-file').addEventListener('change', function (e) {
    const have = (dpState.editing ? dpState.editing.photos.length : 0) + dpPending.length;
    Array.prototype.forEach.call(e.target.files, function (f) {
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return showAuthAlert(['Faqat JPG, PNG yoki WEBP rasm yuklang.'], 'error', dpAlert);
        if (f.size > 4 * 1024 * 1024) return showAuthAlert(['Rasm hajmi 4 MB dan oshmasligi kerak.'], 'error', dpAlert);
        if (have + dpPending.length >= 6) return showAuthAlert(["Ko'pi bilan 6 ta rasm yuklash mumkin."], 'error', dpAlert);
        dpPending.push(f);
    });
    e.target.value = '';
    dpRenderPhotos();
});
const toLocalInput = function (iso) { if (!iso) return ''; const d = new Date(iso), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
function openDpModal(p) {
    hideAuthAlert(dpAlert);
    dpForm.reset();
    dpPending.length = 0;
    dpState.editing = p;
    dpState.geo = null;
    document.getElementById('dp-title').textContent = p ? T("E'lonni tahrirlash") : T("E'lon joylash");
    const set = function (id, v) { const n = document.getElementById(id); n.value = v === null || v === undefined ? '' : v; n.dispatchEvent(new Event('change')); };
    set('dp-status', p ? p.status : 'AVAILABLE'); set('dp-trailer', p ? p.trailerType : 'DRY_VAN');
    set('dp-capacity', p ? p.maxCapacityKg : ''); set('dp-hours', p ? p.workHours : ''); set('dp-routes', p ? p.routes.join(', ') : '');
    set('dp-loc', p ? p.currentLocation : (currentUser() && currentUser().driver ? currentUser().driver.region : ''));
    set('dp-mode', p ? p.loadMode : 'FTL'); set('dp-avail', p && p.loadMode === 'LTL' ? p.availableCapacityKg : '');
    set('dp-eta', p ? p.pickupEtaMinutes : ''); set('dp-deliver', p ? toLocalInput(p.deliveryEtaAt) : ''); set('dp-return', p ? toLocalInput(p.returnPickupAt) : '');
    set('dp-price', p ? p.pricePerKm : ''); set('dp-pricenote', p ? p.priceNote : ''); set('dp-desc', p ? p.description : '');
    document.querySelectorAll('#dp-extras input').forEach(function (cb) { cb.checked = !!p && p.extras.indexOf(cb.value) !== -1; });
    dpSyncRouteFields(); dpSyncMode(); dpShowGeo();
    dpRenderPhotos();
    dpModal.classList.add('open');
    syncScrollLock();
}
function closeDpModal() { dpModal.classList.remove('open'); syncScrollLock(); }
async function dpUpload(id, file) {
    const token = storageGet(TOKEN_KEY);
    const fd = new FormData(); fd.append('file', file);
    const res = await fetch(API_URL + '/driver-posts/' + id + '/photos', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
    if (!res.ok) { let m = res.status === 413 ? 'Rasm hajmi 4 MB dan oshmasligi kerak.' : "Rasmni yuklab bo'lmadi."; try { const j = await res.json(); if (j && j.message) m = [].concat(j.message)[0]; } catch (e) {} throw { status: res.status, messages: [m] }; }
    return res.json();
}
dpForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideAuthAlert(dpAlert);
    const v = function (id) { return document.getElementById(id).value.trim(); };
    const status = v('dp-status');
    const routes = v('dp-routes').split(/[,;\n]/).map(function (s) { return s.trim(); }).filter(Boolean);
    const capacity = Number(v('dp-capacity'));
    const errors = [];
    if (!Number.isInteger(capacity) || capacity < 100) errors.push("Sig'imni kg da kiriting (kamida 100).");
    if (!routes.length) errors.push("Kamida bitta yo'nalish kiriting.");
    if (routes.length > 8) errors.push("Yo'nalishlar 8 tadan oshmasligi kerak.");
    if (routes.some(function (r) { return r.length < 2 || r.length > 60; })) errors.push("Har bir yo'nalish 2-60 belgi bo'lsin.");
    if (v('dp-loc').length < 2) errors.push('Hozirgi joylashuvni kiriting.');
    if (status === 'ON_ROUTE' && v('dp-deliver') && v('dp-return') && v('dp-return') < v('dp-deliver')) errors.push("Qaytish yukini olish vaqti yetkazish vaqtidan oldin bo'lmasligi kerak.");
    if (errors.length) return showAuthAlert(errors, 'error', dpAlert);
    const body = {
        status: status, trailerType: v('dp-trailer'), capacityKg: capacity, routes: routes, workHours: v('dp-hours'), currentLocation: v('dp-loc'),
        priceNote: v('dp-pricenote'), description: v('dp-desc'),
        extras: Array.prototype.map.call(document.querySelectorAll('#dp-extras input:checked'), function (c) { return c.value; })
    };
    body.loadMode = v('dp-mode');
    if (body.loadMode === 'LTL' && v('dp-avail') !== '') {
        body.availableCapacityKg = Number(v('dp-avail'));
        if (!Number.isInteger(body.availableCapacityKg) || body.availableCapacityKg < 0 || body.availableCapacityKg > capacity) return showAuthAlert(["Bo'sh joy 0 dan umumiy sig'imgacha bo'lishi kerak."], 'error', dpAlert);
    }
    if (dpState.geo) { body.lat = dpState.geo.lat; body.lng = dpState.geo.lng; }
    if (v('dp-eta') !== '') body.pickupEtaMinutes = Number(v('dp-eta'));
    if (v('dp-price') !== '') body.pricePerKm = Number(v('dp-price'));
    if (status === 'ON_ROUTE') {
        if (v('dp-deliver')) body.deliveryEtaAt = new Date(v('dp-deliver')).toISOString();
        if (v('dp-return')) body.returnPickupAt = new Date(v('dp-return')).toISOString();
        body.wantsBackhaul = true;
    }
    setLoading(dpForm, true);
    try {
        const saved = dpState.editing ? await authed('PATCH', '/driver-posts/' + dpState.editing.id, body) : await authed('POST', '/driver-posts', body);
        let photoErr = null;
        for (const f of dpPending.slice()) { try { await dpUpload(saved.id, f); } catch (err) { photoErr = err; break; } }
        closeDpModal();
        showSuccessCheck("E'lon saqlandi!", photoErr ? photoErr.messages[0] : "Endi fermer va marketlar sizni katalogdan topadi.", 'booking');
        if (dashTab === 'drivers') loadDriverPosts();
    } catch (err) {
        if (err.status === 401) { closeDpModal(); return; }
        showAuthAlert(err.status === 402 ? ["Obuna muddati tugagan. E'lon joylash uchun obunani uzaytiring."] : (err.messages || ['Xatolik']), 'error', dpAlert);
    } finally { setLoading(dpForm, false); }
});
