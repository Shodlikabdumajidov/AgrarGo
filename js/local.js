/* ===== AgrarGo Hub va Mahalliy bozor (B2C): xaridor, fermer, Hub xodimi, kuryer, administrator =====
 * app.js'dan keyin yuklanadi (umumiy yordamchilar: el, authed, openWhForm, actionBtn, showToast ... shu yerda ishlatiladi).
 * Pul oqimi: xaridor to'laydi -> Kafolat hisobida muzlaydi -> yetkazilgach fermer / Hub / kuryer / platformaga bo'linadi.
 */

// ---------- Umumiy ----------
const LOCAL_STATUS = {
    PENDING: { label: 'Hub tasdig\'i kutilmoqda', short: 'Kutilmoqda', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    PACKING: { label: 'Qadoqlanmoqda', short: 'Qadoqlanmoqda', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
    DELIVERING: { label: "Kuryer yo'lda", short: "Yo'lda", cls: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
    COMPLETED: { label: 'Yetkazildi', short: 'Yetkazildi', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    CANCELLED: { label: 'Bekor qilingan', short: 'Bekor', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
};
const LOCAL_STEPS = ['PENDING', 'PACKING', 'DELIVERING', 'COMPLETED'];
const SPLIT_META = {
    FARMER: { icon: '🌾', label: 'Fermerga (mahsulot)' },
    HUB: { icon: '🏬', label: "Hub omboriga (saqlash va qadoqlash)" },
    COURIER: { icon: '🛵', label: 'Kuryerga (yetkazish)' },
    PLATFORM: { icon: '🧾', label: 'Platforma xizmat haqi' }
};
const SPLIT_STATE = { HELD: ["Kafolat hisobida", 'text-amber-300'], PAID: ["O'tkazildi", 'text-emerald-300'], REFUNDED: ['Qaytarildi', 'text-slate-300'] };

const lcHue = function (s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; };
const lcStatusChip = function (status) {
    const m = LOCAL_STATUS[status] || LOCAL_STATUS.PENDING;
    return el('span', ['shrink-0 text-xs font-bold px-3 py-1 rounded-full border', m.cls].join(' '), T(m.label));
};
const lcKg = function (n) { return T('{0} kg', formatNumber(n)); };
const lcErr = function (err) { return (err && err.messages && err.messages[0]) || (err && err.message) || 'Xatolik'; };
const lcUser = function () { return currentUser(); };
// Xaridor (Consumer) yoki Market profili: yetkazish hududi va manzil shundan olinadi
const lcProfile = function (u) { return u && (u.consumer || u.market) || null; };

// Qimmat narx tarkibi: mahsulot / Hub / kuryer / platforma (so'rov javobi yoki buyurtma)
function lcBreakdown(b, qtyText) {
    const box = el('div', 'lc-quote');
    const line = function (label, sub, value) {
        const r = el('div', 'lc-line');
        const l = el('div', 'min-w-0', label);
        if (sub) l.appendChild(el('small', '', sub));
        r.appendChild(l);
        r.appendChild(el('b', '', value));
        box.appendChild(r);
    };
    line('🌾 ' + T('Mahsulot'), qtyText, bdMoney(b.productAmount));
    line('🏬 ' + T('Hub: saqlash va qadoqlash'), '', bdMoney(b.hubFee));
    line('🛵 ' + T('Shahar ichi yetkazish'), '', bdMoney(b.courierFee));
    line('🧾 ' + T('Platforma xizmat haqi'), '', bdMoney(b.serviceFee));
    if (b.cashbackUsed > 0) line('🪙 ' + T('Keshbek qoplaydi'), '', '− ' + bdMoney(b.cashbackUsed));
    const tot = el('div', 'lc-total');
    tot.appendChild(el('span', '', T(b.cashbackUsed > 0 ? "To'lanadi" : 'Jami')));
    tot.appendChild(el('span', '', bdMoney(b.cashbackUsed > 0 ? b.totalPrice - b.cashbackUsed : b.totalPrice)));
    box.appendChild(tot);
    return box;
}

// Kafolatli to'lov taqsimoti (hamma pul qayerga ketishini ochiq ko'rsatadi)
function lcSplits(o) {
    const box = el('div', 'rounded-2xl border border-white/10 bg-slate-950/40 p-3 space-y-2');
    box.appendChild(el('div', 'text-[11px] font-bold uppercase tracking-wider text-slate-400', T("Kafolatli to'lov: pul qanday taqsimlanadi")));
    const total = o.totalPrice || 1;
    const bar = el('div', 'lc-bar');
    (o.splits || []).forEach(function (s, i) { const seg = el('i', i % 2 ? 'r' : 'a'); seg.style.width = (s.amount / total * 100) + '%'; seg.style.opacity = String(1 - i * 0.18); bar.appendChild(seg); });
    box.appendChild(bar);
    (o.splits || []).forEach(function (s) {
        const m = SPLIT_META[s.party], st = SPLIT_STATE[s.status];
        const r = el('div', 'flex items-center justify-between gap-3 text-xs');
        r.appendChild(el('span', 'min-w-0 text-slate-300', m.icon + ' ' + T(m.label)));
        const rt = el('span', 'shrink-0 flex items-center gap-2');
        rt.appendChild(el('b', 'text-white', bdMoney(s.amount)));
        rt.appendChild(el('span', st[1], T(st[0])));
        r.appendChild(rt);
        box.appendChild(r);
    });
    return box;
}

function lcSteps(status) {
    const wrap = el('div', 'lc-steps');
    if (status === 'CANCELLED') { wrap.appendChild(el('span', '', T('Buyurtma bekor qilingan'))); return wrap; }
    const idx = LOCAL_STEPS.indexOf(status);
    LOCAL_STEPS.forEach(function (s, i) {
        wrap.appendChild(el('span', [i < idx ? 'on' : '', i === idx ? 'cur' : ''].join(' ').trim(), T(LOCAL_STATUS[s].short)));
        if (i < LOCAL_STEPS.length - 1) wrap.appendChild(el('span', '', '›'));
    });
    return wrap;
}

/** "Sabzi 10 kg + Pomidor 20 kg" */
function lcItemsText(items) { return items.map(function (x) { return x.productName + ' ' + lcKg(x.quantityKg); }).join(' + '); }

// ---------- Savatcha (localStorage) ----------
const LCART_KEY = 'agrargo_cart_v1';
function cartGet() { try { const v = JSON.parse(localStorage.getItem(LCART_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function cartSet(list) { try { localStorage.setItem(LCART_KEY, JSON.stringify(list)); } catch (e) { /* maxfiy rejim */ } cartBadge(); }
function cartBadge() { try { setTabBadge('lcart', cartGet().length); } catch (e) { /* kabinet yopiq */ } }
function cartAdd(item, qty) {
    const list = cartGet();
    const hit = list.filter(function (x) { return x.productId === item.productId; })[0];
    if (hit) hit.quantityKg = Math.min(item.maxOrderKg, hit.quantityKg + qty);
    else list.push({ productId: item.productId, name: item.name, quantityKg: qty, pricePerKg: item.pricePerKg, minOrderKg: item.minOrderKg, maxOrderKg: item.maxOrderKg, hub: item.hub.name, hubRegion: item.hub.region });
    cartSet(list);
}

// ---------- Mahalliy bozor kartochkasi va buyurtma oynasi ----------
function localCard(item, i) {
    const c = el('article', 'lc-card lc-mk-card');
    c.style.setProperty('--i', String(Math.min(i, 12)));
    const ph = el('div', 'lc-ph', item.name.charAt(0).toUpperCase());
    ph.style.setProperty('--h', String(lcHue(item.name)));
    c.appendChild(ph);
    const head = el('div', 'min-w-0');
    head.appendChild(el('h3', 'font-extrabold text-white text-lg break-words', item.name));
    head.appendChild(el('p', 'text-xs text-slate-400 font-semibold', item.category + ' · ' + item.farmName));
    c.appendChild(head);
    const row = el('div', 'flex items-end justify-between gap-2');
    row.appendChild(el('div', 'text-xl font-black text-emerald-300', T("{0} so'm / kg", formatNumber(item.pricePerKg))));
    row.appendChild(el('div', 'text-[11px] text-slate-400 text-right', T('{0} dan', lcKg(item.minOrderKg)) + ' · ' + T('Mavjud: {0}', lcKg(item.availableKg))));
    c.appendChild(row);
    if (window.Metrology) c.appendChild(window.Metrology.hubStamp());
    c.appendChild(el('div', 'text-xs text-sky-300 font-semibold', '🏬 ' + item.hub.name + ' · ' + item.hub.region));
    const chips = el('div', 'flex flex-wrap gap-1.5');
    lcSizes(item).forEach(function (kg) {
        const b = el('button', 'lc-chip', lcKg(kg)); b.type = 'button';
        b.addEventListener('click', function () { openLocalOrder(item, kg); });
        chips.appendChild(b);
    });
    c.appendChild(chips);
    const act = el('div', 'grid grid-cols-2 gap-2 mt-auto pt-1');
    const add = el('button', 'lc-btn ghost !py-2.5 !text-xs'); add.type = 'button';
    add.appendChild(el('i', 'fa-solid fa-cart-plus')); add.appendChild(el('span', '', T("Savatga")));
    add.addEventListener('click', function () { cartAdd(item, item.minOrderKg); showToast(T("Savatga qo'shildi: {0} · {1}", item.name, lcKg(item.minOrderKg)), 2500, 'success'); });
    const buy = el('button', 'lc-btn solid !py-2.5 !text-xs'); buy.type = 'button';
    buy.appendChild(el('i', 'fa-solid fa-bolt')); buy.appendChild(el('span', '', T('Buyurtma')));
    buy.addEventListener('click', function () { openLocalOrder(item, item.minOrderKg); });
    act.appendChild(add); act.appendChild(buy);
    c.appendChild(act);
    return c;
}
function lcSizes(item) {
    const set = [item.minOrderKg, 20, 30, 50, 100].filter(function (k) { return k >= item.minOrderKg && k <= item.maxOrderKg; });
    return Array.from(new Set(set)).sort(function (a, b) { return a - b; }).slice(0, 4);
}

const loModal = document.getElementById('lo-modal');
const lo = { item: null, qty: 0, timer: null, seq: 0, checkout: false };
function closeLoModal() { loModal.classList.remove('open'); syncScrollLock(); clearTimeout(lo.timer); }

function openLocalOrder(item, qty) {
    lo.item = item; lo.qty = qty; lo.checkout = false;
    document.getElementById('lo-hub').textContent = '🏬 ' + item.hub.name + ' · ' + item.hub.region;
    document.getElementById('lo-title').textContent = item.name;
    document.getElementById('lo-sub').textContent = T("{0} so'm / kg · {1} · fermer: {2}", formatNumber(item.pricePerKg), lcKg(item.minOrderKg) + ' ' + T('dan'), item.farmName);
    document.getElementById('lo-range').textContent = T('{0} – {1}', lcKg(item.minOrderKg), lcKg(item.maxOrderKg));
    document.getElementById('lo-checkout').classList.add('hidden');
    document.getElementById('lo-buy-label').textContent = T('Tezkor buyurtma');
    hideAuthAlert(document.getElementById('lo-alert'));
    const inp = document.getElementById('lo-qty');
    inp.min = String(item.minOrderKg); inp.max = String(item.maxOrderKg);
    inp.value = String(qty);
    const u = lcUser();
    if (u && lcProfile(u)) {
        document.getElementById('lo-district').value = lcProfile(u).district || '';
        document.getElementById('lo-address').value = lcProfile(u).address || '';
        document.getElementById('lo-phone').value = u.phone || '';
    }
    lcRenderChips();
    lcQuote();
    loModal.classList.add('open'); syncScrollLock();
}
function lcRenderChips() {
    const box = document.getElementById('lo-chips');
    box.replaceChildren.apply(box, lcSizes(lo.item).map(function (kg) {
        const b = el('button', ['lc-chip', kg === lo.qty ? 'on' : ''].join(' ').trim(), lcKg(kg)); b.type = 'button';
        b.addEventListener('click', function () { lcSetQty(kg); });
        return b;
    }));
}
function lcSetQty(q) {
    const it = lo.item;
    lo.qty = Math.max(it.minOrderKg, Math.min(it.maxOrderKg, Math.round(q * 100) / 100));
    document.getElementById('lo-qty').value = String(lo.qty);
    lcRenderChips(); lcQuote();
}
function lcQuote() {
    const box = document.getElementById('lo-quote');
    clearTimeout(lo.timer);
    const seq = ++lo.seq, item = lo.item, qty = lo.qty;
    if (!(qty >= item.minOrderKg)) { box.replaceChildren(el('div', 'text-slate-400', T('Eng kam buyurtma: {0}', lcKg(item.minOrderKg)))); return; }
    box.replaceChildren(el('div', 'text-slate-500', T('Hisoblanmoqda...')));
    lo.timer = setTimeout(async function () {
        try {
            const q = await apiRequest('GET', '/local/quote?productId=' + encodeURIComponent(item.productId) + '&quantityKg=' + encodeURIComponent(qty));
            if (seq !== lo.seq) return;
            lo.serviceFee = q.serviceFee; lo.total = q.totalPrice;
            const nodes = [lcBreakdown(q, T('{0} × {1} so\'m', lcKg(qty), formatNumber(q.pricePerKg)))];
            nodes.push(el('p', 'text-[11px] text-slate-500 mt-2 leading-relaxed', T("To'lov Kafolat hisobida muzlatiladi. Yetkazilgach: mahsulot puli fermerga, Hub haqi omborga, yetkazish haqi kuryerga o'tadi.")));
            box.replaceChildren.apply(box, nodes);
        } catch (err) {
            if (seq !== lo.seq) return;
            box.replaceChildren(el('div', 'text-rose-300', lcErr(err)));
        }
    }, 280);
}
document.getElementById('lo-qty').addEventListener('input', function (e) { const v = Number(e.target.value); if (v > 0) { lo.qty = v; lcRenderChips(); lcQuote(); } });
document.getElementById('lo-qty').addEventListener('change', function (e) { lcSetQty(Number(e.target.value) || lo.item.minOrderKg); });
document.getElementById('lo-minus').addEventListener('click', function () { lcSetQty(lo.qty - (lo.item.minOrderKg >= 10 ? 5 : 1)); });
document.getElementById('lo-plus').addEventListener('click', function () { lcSetQty(lo.qty + (lo.item.minOrderKg >= 10 ? 5 : 1)); });
document.getElementById('lo-cart').addEventListener('click', function () {
    if (!(lo.qty >= lo.item.minOrderKg)) return;
    cartAdd(lo.item, lo.qty);
    closeLoModal();
    showToast(T("Savatga qo'shildi: {0} · {1}", lo.item.name, lcKg(lo.qty)), 2800, 'success');
});

// Xarid faqat xaridor akkaunti bilan: kirmagan bo'lsa ro'yxatdan o'tish oynasi ochiladi
function lcRequireConsumer(next) {
    const u = lcUser();
    if (!u) { afterLoginAction = next; openAuthModal('register', 'CONSUMER'); setAuthRole('CONSUMER'); showAuthAlert(["Mahalliy bozordan xarid qilish uchun xaridor sifatida ro'yxatdan o'ting yoki kiring."], 'info'); return false; }
    if (u.role !== 'CONSUMER' && u.role !== 'MARKET') { showToast(T("Mahalliy bozordan faqat «Xaridor» yoki «Market» akkaunti xarid qila oladi."), 4500, 'error'); return false; }
    return true;
}
document.getElementById('lo-buy').addEventListener('click', async function () {
    const item = lo.item, qty = lo.qty;
    if (!lcRequireConsumer(function () { openLocalOrder(item, qty); })) { closeLoModal(); return; }
    const alertBox = document.getElementById('lo-alert');
    hideAuthAlert(alertBox);
    if (!lo.checkout) { // 1-bosqich: manzilni so'rash
        lo.checkout = true;
        document.getElementById('lo-checkout').classList.remove('hidden');
        document.getElementById('lo-buy-label').textContent = T("To'lash va buyurtma berish");
        // Keshbek balansidan foydalanish (platforma xizmat haqini qoplaydi)
        lo.cb = null;
        const oldCb = document.getElementById('lo-cbwrap'); if (oldCb) oldCb.remove();
        cbFetch(1).then(function (cb) {
            const box = cbCheckbox(cb, lo.serviceFee || 0, function (checked, usable) {
                document.getElementById('lo-buy-label').textContent = T("To'lash va buyurtma berish") + (checked ? ': ' + bdMoney((lo.total || 0) - usable) : '');
            });
            if (!box || !lo.checkout) return;
            lo.cb = box; box.node.id = 'lo-cbwrap';
            document.getElementById('lo-checkout').appendChild(box.node);
        });
        document.getElementById('lo-address').focus();
        return;
    }
    const body = { productId: item.productId, quantityKg: qty, district: document.getElementById('lo-district').value.trim(), address: document.getElementById('lo-address').value.trim(), phone: normalizePhone(document.getElementById('lo-phone').value) };
    const note = document.getElementById('lo-note').value.trim();
    if (note) body.note = note;
    if (lo.cb && lo.cb.checked()) body.useCashback = true;
    const errors = [];
    if (body.district.length < 2) errors.push('Tuman yoki mahallani kiriting.');
    if (body.address.length < 5) errors.push("Manzilni to'liq kiriting.");
    if (!/^\+998\d{9}$/.test(body.phone)) errors.push(PHONE_ERR);
    if (qty < item.minOrderKg) errors.push(T('Eng kam buyurtma: {0}', lcKg(item.minOrderKg)));
    if (errors.length) return showAuthAlert(errors, 'error', alertBox);
    const btn = document.getElementById('lo-buy');
    btn.disabled = true;
    try {
        const o = await authed('POST', '/local/orders', body);
        closeLoModal();
        showSuccessCheck(T('Buyurtma qabul qilindi!'), T('Topshirish kodi: {0}. Uni faqat kuryer yetkazganda ayting.', o.deliveryCode), 'booking');
        if (dashboardView.classList.contains('open')) selectDashTab('lorders'); else openDashboard('lorders');
    } catch (err) {
        if (err.status !== 401) showAuthAlert(err.messages || [lcErr(err)], 'error', alertBox);
    } finally { btn.disabled = false; }
});

// ---------- Landing: Marketplace'da "Mahalliy bozor" rejimi ----------
let marketMode = 'b2b';
function setMarketMode(mode) {
    marketMode = mode;
    document.getElementById('mm-b2b').classList.toggle('active', mode === 'b2b');
    document.getElementById('mm-local').classList.toggle('active', mode === 'local');
    document.getElementById('mm-b2b').setAttribute('aria-selected', String(mode === 'b2b'));
    document.getElementById('mm-local').setAttribute('aria-selected', String(mode === 'local'));
    document.getElementById('market-filters').classList.toggle('hidden', mode === 'local');
    renderLocalToolbar();
    loadMarket();
}
function renderLocalToolbar() {
    let bar = document.getElementById('local-toolbar');
    if (marketMode !== 'local') { if (bar) bar.remove(); return; }
    if (bar) return;
    bar = el('div', 'glass rounded-3xl border border-emerald-500/25 p-4 sm:p-5 mb-6 space-y-3');
    bar.id = 'local-toolbar';
    bar.appendChild(el('p', 'text-sm text-slate-300 leading-relaxed', T("Fermerlar mahsulotni shahringizdagi AgrarGo Hub omboriga topshiradi — siz 10 kg dan buyurtma qilasiz, kuryer bir necha soatda eshigingizgacha olib keladi. To'lov Kafolat hisobida kafolatlanadi.")));
    const sel = el('select', 'auth-input sm:!w-auto sm:min-w-[14rem]'); sel.id = 'local-region';
    sel.setAttribute('aria-label', T('Viloyat'));
    sel.appendChild(new Option(T('Barcha viloyatlar'), ''));
    REGIONS.forEach(function (r) { sel.appendChild(new Option(r, r)); });
    const u = lcUser();
    sel.value = marketState.region || (u && lcProfile(u) ? lcProfile(u).region : '');
    marketState.region = sel.value;
    sel.addEventListener('change', function () { marketState.region = sel.value; loadMarket(); });
    bar.appendChild(sel);
    document.getElementById('market-filters').before(bar);
}
async function loadLocalMarket() {
    const reqId = ++marketRequestId;
    renderMarketSkeleton();
    document.getElementById('market-pagination').replaceChildren();
    const qs = [];
    if (marketState.q) qs.push('q=' + encodeURIComponent(marketState.q));
    if (marketState.region) qs.push('region=' + encodeURIComponent(marketState.region));
    try {
        const items = await apiRequest('GET', '/local/market' + (qs.length ? '?' + qs.join('&') : ''));
        if (reqId !== marketRequestId) return;
        document.getElementById('market-count').innerText = items.length ? T('Topildi: {0}', items.length) : '';
        if (!items.length) return renderMarketMessage('fa-basket-shopping', T("Hozircha mahalliy bozorda mahsulot yo'q"), T("Fermerlar Hub omboriga mahsulot topshirgach, bu yerda 10 kg dan buyurtma qilish mumkin bo'ladi."), null, null);
        const grid = el('div', 'lc-grid lc-mk');
        items.forEach(function (it, i) { grid.appendChild(localCard(it, i)); });
        marketGrid.replaceChildren(grid);
    } catch (err) {
        if (reqId !== marketRequestId) return;
        renderMarketMessage('fa-triangle-exclamation text-rose-400', T("Mahalliy bozorni yuklab bo'lmadi"), lcErr(err), 'Qayta urinish', loadMarket);
    }
}
document.getElementById('mm-b2b').addEventListener('click', function () { if (marketMode !== 'b2b') setMarketMode('b2b'); });
document.getElementById('mm-local').addEventListener('click', function () { if (marketMode !== 'local') setMarketMode('local'); });

// ---------- Xaridor kabineti ----------
async function renderLocalMarketTab(user) {
    const rid = ++dashRenderId;
    const head = el('div', 'flex flex-wrap items-end justify-between gap-4');
    head.appendChild(sectionTitle('Mahalliy bozor', T("Shahringizdagi Hub ombordan 10 kg dan buyurtma qiling: kuryer bir necha soatda yetkazadi")));
    const sel = el('select', 'auth-input sm:!w-auto sm:min-w-[13rem]');
    sel.setAttribute('aria-label', T('Viloyat'));
    sel.appendChild(new Option(T('Barcha viloyatlar'), ''));
    REGIONS.forEach(function (r) { sel.appendChild(new Option(r, r)); });
    const st = { region: (lcProfile(user) && lcProfile(user).region) || '', q: '' };
    sel.value = st.region;
    head.appendChild(sel);
    const sw = el('div', 'pr-search');
    sw.appendChild(el('i', 'fa-solid fa-magnifying-glass'));
    const input = el('input'); input.type = 'search'; input.maxLength = 80; input.placeholder = T('Mahsulot nomi bo\'yicha qidiring...'); input.setAttribute('aria-label', T('Qidiruv'));
    sw.appendChild(input);
    const res = el('div'); res.id = 'lm-results';
    const load = async function () {
        res.replaceChildren(skeleton('list'));
        const qs = [];
        if (st.q) qs.push('q=' + encodeURIComponent(st.q));
        if (st.region) qs.push('region=' + encodeURIComponent(st.region));
        try {
            const items = await authed('GET', '/local/market' + (qs.length ? '?' + qs.join('&') : ''));
            if (rid !== dashRenderId) return;
            if (!items.length) return res.replaceChildren(emptyState({ art: 'search', compact: true, title: "Mahsulot topilmadi", text: "Boshqa viloyat yoki nom bilan qidirib ko'ring. Yangi mahsulot Hub omboriga kelganda bu yerda paydo bo'ladi." }));
            const grid = el('div', 'lc-grid lc-mk');
            items.forEach(function (it, i) { grid.appendChild(localCard(it, i)); });
            res.replaceChildren(grid);
        } catch (err) { if (err.status !== 401 && rid === dashRenderId) res.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', lcErr(err), load)); }
    };
    let t = null;
    input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { st.q = input.value.trim(); load(); }, 280); });
    sel.addEventListener('change', function () { st.region = sel.value; load(); });
    dashContent.replaceChildren(head, sw, res);
    cartBadge();
    load();
}

let lcPayKey = { sig: '', key: '' };
function lcIdemKey(sig) {
    if (lcPayKey.sig !== sig) lcPayKey = { sig: sig, key: 'ck-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10) };
    return lcPayKey.key;
}

/** Savat: turli Hub/fermerlardan mahsulotlar bitta chekda; "To'lash" bosilganda server buyurtmalarni o'zi ajratadi */
async function renderCartTab(user) {
    const rid = ++dashRenderId;
    const lines = cartGet();
    const head = sectionTitle('Savatcha', T("Hamma mahsulotlar uchun bitta to'lov: tizim ularni Hub va fermerlar bo'yicha o'zi ajratadi"));
    if (!lines.length) {
        return dashContent.replaceChildren(head, emptyState({ art: 'listings', compact: true, title: "Savatchangiz bo'sh", text: "Mahalliy bozordan mahsulot tanlab, «Savatga» tugmasini bosing.", cta: { label: 'Mahalliy bozorga o\'tish', icon: 'fa-basket-shopping', fn: function () { selectDashTab('lmarket'); } } }));
    }
    dashContent.replaceChildren(head, skeleton('list'));
    // Bitta so'rov: butun savat uchun jonli narx hisobi (muammoli qatorlar belgilanadi)
    let quote;
    try { quote = await apiRequest('POST', '/local/cart/quote', { items: lines.map(function (l) { return { productId: l.productId, quantityKg: l.quantityKg }; }) }); }
    catch (err) { if (rid !== dashRenderId) return; return dashContent.replaceChildren(head, dashMessage('fa-triangle-exclamation text-rose-400', lcErr(err), function () { renderCartTab(user); })); }
    const cbState = lcRequireConsumerSilent(user) ? await cbFetch(1) : null;
    if (rid !== dashRenderId) return;
    const byId = {}; quote.lines.forEach(function (q) { byId[q.productId] = q; });
    const sum = { productAmount: 0, hubFee: 0, courierFee: 0, serviceFee: 0, totalPrice: 0 };
    const groups = {}; const order = []; const problems = [];
    lines.forEach(function (l) {
        const q = byId[l.productId];
        if (q && q.ok) { ['productAmount', 'hubFee', 'courierFee', 'serviceFee', 'totalPrice'].forEach(function (k) { sum[k] += q[k]; }); const g = q.hub.id; if (!groups[g]) { groups[g] = { hub: q.hub, items: [], total: 0 }; order.push(g); } groups[g].items.push({ l: l, q: q }); groups[g].total += q.totalPrice; }
        else problems.push({ l: l, err: q ? q.error : 'Mahsulot topilmadi' });
    });
    const bad = problems.length > 0;
    const cards = {};
    const lineCard = function (l, q, err) {
        const card = el('div', 'glass rounded-2xl border p-4 space-y-3 ' + (err ? 'border-rose-500/40' : 'border-white/10'));
        cards[l.productId] = card;
        const top = el('div', 'flex items-start justify-between gap-3');
        const tt = el('div', 'min-w-0');
        tt.appendChild(el('div', 'font-extrabold text-white break-words', l.name));
        tt.appendChild(el('div', 'text-xs text-slate-400', T("{0} so'm / kg", formatNumber(l.pricePerKg))));
        top.appendChild(tt);
        const rm = el('button', 'text-slate-400 hover:text-rose-300 text-sm', '✕'); rm.type = 'button'; rm.setAttribute('aria-label', T("O'chirish"));
        rm.addEventListener('click', function () { cartSet(cartGet().filter(function (x) { return x.productId !== l.productId; })); renderCartTab(user); });
        top.appendChild(rm);
        card.appendChild(top);
        const stp = el('div', 'flex flex-wrap items-center justify-between gap-2');
        const sg = el('div', 'flex items-center gap-2');
        const setQ = function (n) { const list = cartGet(); const h = list.filter(function (x) { return x.productId === l.productId; })[0]; if (h) { h.quantityKg = Math.max(l.minOrderKg, Math.min(l.maxOrderKg, n)); cartSet(list); renderCartTab(user); } };
        const minus = el('button', 'lc-step', '−'); minus.type = 'button'; minus.setAttribute('aria-label', T('Kamaytirish')); minus.addEventListener('click', function () { setQ(l.quantityKg - (l.minOrderKg >= 10 ? 5 : 1)); });
        const plus = el('button', 'lc-step', '+'); plus.type = 'button'; plus.setAttribute('aria-label', T("Ko'paytirish")); plus.addEventListener('click', function () { setQ(l.quantityKg + (l.minOrderKg >= 10 ? 5 : 1)); });
        sg.appendChild(minus); sg.appendChild(el('div', 'min-w-[5rem] text-center font-extrabold text-white', lcKg(l.quantityKg))); sg.appendChild(plus);
        stp.appendChild(sg);
        if (q) stp.appendChild(el('div', 'text-sm text-emerald-300 font-extrabold', bdMoney(q.productAmount)));
        card.appendChild(stp);
        if (err) card.appendChild(el('div', 'text-sm text-rose-300', err));
        return card;
    };
    const nodes = [head];
    if (bad) {
        const warn = el('div', 'rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 space-y-2');
        warn.appendChild(el('div', 'font-bold', T("Ba'zi mahsulotlarni sotib olib bo'lmaydi: ularni olib tashlang yoki miqdorini o'zgartiring.")));
        warn.appendChild(actionBtn('fa-trash', "Muammoli mahsulotlarni olib tashlash", false, function () { const ids = problems.map(function (p) { return p.l.productId; }); cartSet(cartGet().filter(function (x) { return ids.indexOf(x.productId) < 0; })); renderCartTab(user); }));
        nodes.push(warn);
        problems.forEach(function (p) { nodes.push(lineCard(p.l, null, p.err)); });
    }
    order.forEach(function (id) {
        const g = groups[id];
        const box = el('section', 'space-y-2');
        const gh = el('div', 'flex flex-wrap items-center justify-between gap-2 px-1');
        gh.appendChild(el('div', 'text-sm font-extrabold text-sky-300', '🏬 ' + g.hub.name + ' · ' + g.hub.region));
        gh.appendChild(el('div', 'text-xs text-slate-400', T('{0} ta mahsulot', g.items.length) + ' · ' + bdMoney(g.total)));
        box.appendChild(gh);
        if (g.items.length > 1) box.appendChild(el('p', 'px-1 text-xs text-emerald-300', '🛵 ' + T("Bitta kuryer bu Hub'dan hammasini birga olib boradi: yetkazish haqi bitta, kod bitta.")));
        g.items.forEach(function (it) { box.appendChild(lineCard(it.l, it.q, null)); });
        nodes.push(box);
    });
    // Yagona chek
    const receipt = el('div', 'space-y-2');
    receipt.appendChild(el('div', 'text-[11px] font-bold uppercase tracking-wider text-slate-400', T('Umumiy chek')));
    receipt.appendChild(lcBreakdown(sum, T('{0} ta mahsulot', quote.okCount)));
    receipt.appendChild(el('p', 'text-xs text-slate-400', T("Bitta to'lov: {0} ta buyurtma, {1} ta yetkazish. Har bir buyurtma o'z kafolat hisobiga ega.", quote.okCount, quote.deliveryCount || quote.hubCount)));
    nodes.push(receipt);
    if (!lcRequireConsumerSilent(user)) {
        nodes.push(el('p', 'text-sm text-amber-300', T("Buyurtma berish uchun «Xaridor» akkauntidan kiring.")));
        return dashContent.replaceChildren.apply(dashContent, nodes);
    }
    const form = el('form', 'glass rounded-3xl border border-white/10 p-5 space-y-3');
    form.noValidate = true;
    form.appendChild(el('div', 'text-xs font-bold uppercase tracking-wider text-emerald-300', T('Yetkazib berish')));
    const mk = function (ph, val, max, type) { const i = el('input', 'auth-input'); i.type = type || 'text'; i.placeholder = ph; i.value = val || ''; i.maxLength = max; i.setAttribute('aria-label', ph); return i; };
    const dist = mk(T('Tuman / mahalla'), lcProfile(user) && lcProfile(user).district, 80), addr = mk(T("Ko'cha, uy, xonadon"), lcProfile(user) && lcProfile(user).address, 200), phone = mk('+998 90 123 45 67', user.phone, 20, 'tel'), note = mk(T('Izoh (ixtiyoriy)'), '', 300);
    [dist, addr, phone, note].forEach(function (i) { form.appendChild(i); });
    const alertBox = el('div', 'hidden rounded-2xl px-4 py-3 text-sm font-medium'); alertBox.setAttribute('role', 'alert');
    form.appendChild(alertBox);
    const pay = el('button', 'lc-btn solid w-full'); pay.type = 'submit'; pay.disabled = bad || !quote.okCount;
    const payLabel = el('span', '', T("To'lash va buyurtma berish: {0}", bdMoney(sum.totalPrice)));
    pay.appendChild(el('i', 'fa-solid fa-lock')); pay.appendChild(payLabel);
    // Keshbek: xizmat haqini qoplaydi; belgilansa to'lanadigan jami shuncha kamayadi
    const cbBox = cbCheckbox(cbState, quote.serviceFee, function (checked, usable) {
        payLabel.textContent = T("To'lash va buyurtma berish: {0}", bdMoney(sum.totalPrice - (checked ? usable : 0)));
        total.replaceChildren(el('span', '', T('Keshbek qoplaydi') + ': −' + bdMoney(checked ? usable : 0)), el('b', 'text-white', T("To'lanadi") + ': ' + bdMoney(sum.totalPrice - (checked ? usable : 0))));
        total.classList.toggle('hidden', !checked);
    });
    const total = el('div', 'hidden flex items-center justify-between gap-3 text-sm text-amber-200');
    if (cbBox) { form.appendChild(cbBox.node); form.appendChild(total); }
    form.appendChild(pay);
    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAuthAlert(alertBox);
        const errors = [];
        if (dist.value.trim().length < 2) errors.push('Tuman yoki mahallani kiriting.');
        if (addr.value.trim().length < 5) errors.push("Manzilni to'liq kiriting.");
        const ph = normalizePhone(phone.value);
        if (!/^\+998\d{9}$/.test(ph)) errors.push(PHONE_ERR);
        if (errors.length) return showAuthAlert(errors, 'error', alertBox);
        pay.disabled = true;
        const items = cartGet().map(function (l) { return { productId: l.productId, quantityKg: l.quantityKg }; });
        const body = { items: items, district: dist.value.trim(), address: addr.value.trim(), phone: ph, idempotencyKey: lcIdemKey(JSON.stringify([items, dist.value, addr.value, ph, !!(cbBox && cbBox.checked())])) };
        if (cbBox && cbBox.checked()) body.useCashback = true;
        if (note.value.trim()) body.note = note.value.trim();
        try {
            const co = await authed('POST', '/local/orders/checkout-bulk', body);
            cartSet([]); lcPayKey = { sig: '', key: '' };
            lcShowReceipt(co);
            selectDashTab('lorders');
        } catch (err) {
            pay.disabled = false;
            if (err.status === 401) return;
            showAuthAlert(err.messages || [lcErr(err)], 'error', alertBox);
            // Hech narsa yechilmagan: xatoga sabab bo'lgan qatorni ajratib ko'rsatamiz
            if (err.productId && cards[err.productId]) { cards[err.productId].classList.add('border-rose-500/60'); cards[err.productId].scrollIntoView({ behavior: 'smooth', block: 'center' }); }
            if (err.status === 409 || err.status === 400) lcPayKey = { sig: '', key: '' };
        }
    });
    nodes.push(form);
    dashContent.replaceChildren.apply(dashContent, nodes);
}

/** To'lov muvaffaqiyatli: yagona chek va har bir buyurtmaning topshirish kodi */
function lcShowReceipt(co) {
    const box = el('div', 'space-y-3');
    box.appendChild(el('p', 'text-sm text-slate-300', T('To\'langan: {0} · buyurtmalar: {1}', bdMoney(co.payableTotal !== undefined ? co.payableTotal : co.totalPrice), co.orders.length)));
    co.orders.forEach(function (o) {
        const r = el('div', 'flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3');
        const l = el('div', 'min-w-0');
        l.appendChild(el('div', 'font-bold text-white break-words', o.productName + ' · ' + lcKg(o.quantityKg)));
        l.appendChild(el('div', 'text-xs text-slate-400', '🏬 ' + o.hub.name + ' · ' + bdMoney(o.totalPrice)));
        r.appendChild(l);
        const c = el('div', 'text-right shrink-0');
        c.appendChild(el('div', 'text-[10px] font-bold uppercase tracking-wider text-amber-200', T('Topshirish kodi')));
        c.appendChild(el('b', 'font-mono text-2xl tracking-[.25em] text-amber-200', o.deliveryCode));
        r.appendChild(c);
        box.appendChild(r);
    });
    box.appendChild(el('p', 'text-[11px] text-slate-500', T("Kodni faqat kuryer buyurtmani topshirganda ayting. Kodlar «Buyurtmalarim» bo'limida ham bor.")));
    const ok = el('button', 'lc-btn solid w-full'); ok.type = 'button'; ok.appendChild(el('span', '', T('Tushunarli')));
    ok.addEventListener('click', closeWhModal);
    box.appendChild(ok);
    openWhModal(T('Buyurtmalar qabul qilindi!'), T("Bitta to'lov, {0} ta alohida buyurtma", co.orders.length), box);
    sfx.play('booking');
}
function lcRequireConsumerSilent(u) { return !!u && (u.role === 'CONSUMER' || u.role === 'MARKET'); }

// Buyurtma kartochkasi (xaridor): holat, kod, kuryer, pul taqsimoti, amallar
function consumerOrderCard(o, reload) {
    const card = el('article', 'glass rounded-2xl border border-white/10 p-4 space-y-3');
    const top = el('div', 'flex items-start justify-between gap-3');
    const tt = el('div', 'min-w-0');
    tt.appendChild(el('h4', 'font-extrabold text-white text-lg break-words', o.productName));
    tt.appendChild(el('p', 'text-xs text-slate-400', lcKg(o.quantityKg) + ' · ' + T("{0} so'm / kg", formatNumber(o.pricePerKg)) + ' · ' + formatDateTime(o.createdAt)));
    top.appendChild(tt); top.appendChild(lcStatusChip(o.status));
    card.appendChild(top);
    card.appendChild(lcSteps(o.status));
    card.appendChild(el('p', 'text-xs text-slate-400', '🏬 ' + o.hub.name + ' → 📍 ' + o.deliveryAddress));
    if (o.deliveryCode) {
        const code = el('div', 'lc-code');
        const l = el('div', 'min-w-0');
        l.appendChild(el('div', 'text-xs font-bold uppercase tracking-wider text-amber-200', T('Topshirish kodi')));
        l.appendChild(el('div', 'text-[11px] text-amber-100/80', T("Faqat kuryer buyurtmani topshirganda ayting")));
        code.appendChild(l); code.appendChild(el('b', '', o.deliveryCode));
        card.appendChild(code);
    }
    if (o.deliveryGroupId) card.appendChild(el('p', 'text-xs text-emerald-300', '🛵 ' + T("Shu Hub'dagi boshqa mahsulotlar bilan bitta kuryerda, bir xil kod bilan keladi.")));
    if (o.courier) card.appendChild(el('p', 'text-sm text-sky-200', '🛵 ' + o.courier.name + ' · ' + o.courier.phone));
    if (o.cancelReason && o.status === 'CANCELLED') card.appendChild(el('p', 'text-xs text-slate-400', T('Sabab: {0}', o.cancelReason)));
    card.appendChild(lcBreakdown(o, lcKg(o.quantityKg)));
    card.appendChild(lcSplits(o));
    const act = el('div', 'flex flex-wrap gap-2');
    if (o.canConfirm) act.appendChild(actionBtn('fa-check', 'Qabul qildim', true, async function () {
        try { await authed('POST', '/local/orders/' + o.id + '/confirm'); showToast(T('Buyurtma yakunlandi. Rahmat!'), 3000, 'success'); reload(); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); }
    }));
    if (o.canCancel) act.appendChild(actionBtn('fa-ban', 'Bekor qilish', false, async function () {
        if (!confirm(T("Buyurtmani bekor qilasizmi? To'lov to'liq qaytariladi."))) return;
        try { await authed('POST', '/local/orders/' + o.id + '/cancel', {}); showToast(T("Bekor qilindi, mablag' qaytarildi."), 3500); reload(); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); }
    }));
    if (act.children.length) card.appendChild(act);
    return card;
}
let lcPoll = null;
async function renderLocalOrdersTab(user) {
    const rid = ++dashRenderId;
    clearInterval(lcPoll);
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    head.appendChild(sectionTitle('Buyurtmalarim', T("Holat, topshirish kodi va pul taqsimoti real vaqtda yangilanadi")));
    head.appendChild(refreshButton(function () { renderLocalOrdersTab(user); }));
    const res = el('div', 'space-y-4');
    dashContent.replaceChildren(head, res);
    const load = async function (silent) {
        if (!silent) res.replaceChildren(skeleton('list'));
        try {
            const list = await authed('GET', '/local/orders/mine');
            if (rid !== dashRenderId) return;
            setTabBadge('lorders', list.filter(function (o) { return o.status === 'DELIVERING'; }).length);
            if (!list.length) return res.replaceChildren(emptyState({ art: 'bookings', compact: true, title: "Hali buyurtma bermagansiz", text: "Mahalliy bozordan 10 kg dan buyurtma qiling.", cta: { label: 'Mahalliy bozor', icon: 'fa-basket-shopping', fn: function () { selectDashTab('lmarket'); } } }));
            // Bitta chekdan chiqqan buyurtmalar guruhlanadi: umumiy summa + har biri alohida holat/kod bilan
            const out = []; const seen = {};
            list.forEach(function (o) {
                if (!o.checkoutId) return out.push(consumerOrderCard(o, function () { load(); }));
                if (seen[o.checkoutId]) return;
                const grp = list.filter(function (x) { return x.checkoutId === o.checkoutId; });
                if (grp.length < 2) return out.push(consumerOrderCard(o, function () { load(); }));
                seen[o.checkoutId] = true;
                const box = el('section', 'space-y-3 rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-3 sm:p-4');
                const gh = el('div', 'flex flex-wrap items-center justify-between gap-2 px-1');
                gh.appendChild(el('div', 'font-extrabold text-emerald-300', '🧾 ' + T("Bitta to'lov: {0} ta buyurtma", grp.length)));
                gh.appendChild(el('div', 'text-sm font-extrabold text-white', bdMoney(grp.reduce(function (a, x) { return a + x.totalPrice; }, 0))));
                box.appendChild(gh);
                grp.forEach(function (x) { box.appendChild(consumerOrderCard(x, function () { load(); })); });
                out.push(box);
            });
            res.replaceChildren.apply(res, out);
        } catch (err) { if (err.status !== 401 && rid === dashRenderId) res.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', lcErr(err), function () { load(); })); }
    };
    await load();
    lcPoll = setInterval(function () { if (dashTab !== 'lorders' || rid !== dashRenderId) return clearInterval(lcPoll); load(true); }, 20000);
}

// ---------- Fermer: Hub ombori orqali sotish ----------
function hubSteps() {
    const box = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-3');
    [['fa-truck-ramp-box', "1. Hub'ga topshiring", "Yirik partiyani (masalan, 1 tonna) viloyatingizdagi Hub omboriga olib boring."],
     ['fa-clipboard-check', '2. Hub qabul qiladi', "Ombor vaznni tekshirib qabul qiladi, qoldiq balansga yoziladi."],
     ['fa-basket-shopping', '3. Aholiga sotiladi', "Xaridorlar 10 kg dan buyurtma qiladi, kuryer shahar ichida yetkazadi."],
     ['fa-wallet', "4. Pul sizga o'tadi", "To'lov Kafolat hisobida turadi; yetkazilgach mahsulot puli to'liq hisobingizga o'tadi."]].forEach(function (s) {
        const c = el('div', 'glass rounded-2xl border border-white/10 p-3 space-y-1.5');
        c.appendChild(el('i', 'fa-solid text-emerald-400 ' + s[0]));
        c.appendChild(el('div', 'font-extrabold text-white text-sm', T(s[1])));
        c.appendChild(el('p', 'text-xs text-slate-400 leading-relaxed', T(s[2])));
        box.appendChild(c);
    });
    return box;
}
async function renderDashHub(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(skeleton('list'));
    let products, hubs, intakes, sales;
    try {
        const all = await Promise.all([authed('GET', '/hub/retail'), authed('GET', '/hubs'), authed('GET', '/hub/intakes'), authed('GET', '/local/farmer/orders')]);
        products = all[0]; hubs = all[1]; intakes = all[2]; sales = all[3];
    } catch (err) { if (err.status === 401 || rid !== dashRenderId) return; return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', lcErr(err), function () { renderDashHub(user); })); }
    if (rid !== dashRenderId) return;
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    head.appendChild(sectionTitle("Hub ombori orqali sotish", T("Mahsulotingizni Hub omboriga topshiring va mahalliy aholiga chakana soting")));
    head.appendChild(refreshButton(function () { renderDashHub(user); }));
    const nodes = [head, hubSteps()];
    nodes.push(el('h3', 'text-lg font-extrabold text-white mt-2', T('Mening mahsulotlarim')));
    if (!products.length) nodes.push(emptyState({ art: 'listings', compact: true, title: "Mahsulot yo'q", text: "Avval «Mening e'lonlarim» bo'limida mahsulot joylang.", cta: { label: "E'lon joylash", icon: 'fa-plus', fn: function () { openProductModal(); } } }));
    const grid = el('div', 'lc-grid');
    products.forEach(function (p, i) { grid.appendChild(hubProductCard(p, hubs, i)); });
    if (products.length) nodes.push(grid);
    const pending = intakes.filter(function (x) { return x.status === 'ANNOUNCED'; });
    if (intakes.length) {
        nodes.push(el('h3', 'text-lg font-extrabold text-white mt-4', T("Topshirishlar tarixi")));
        const list = el('div', 'space-y-2');
        intakes.slice(0, 12).forEach(function (x) {
            const r = el('div', 'glass rounded-xl border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2');
            const l = el('div', 'min-w-0 text-sm');
            l.appendChild(el('div', 'font-bold text-white', x.productName + ' · ' + lcKg(x.receivedKg !== null ? x.receivedKg : x.declaredKg)));
            l.appendChild(el('div', 'text-xs text-slate-400', '🏬 ' + x.hub.name + ' · ' + formatDateTime(x.createdAt) + (x.note ? ' · ' + x.note : '')));
            if (x.dock) l.appendChild(dockBadge(x.dock));
            const tags = hubIntakeTags(x);
            if (tags) l.appendChild(tags);
            r.appendChild(l);
            const rt = el('div', 'flex items-center gap-2');
            if (x.status === 'ANNOUNCED') rt.appendChild(actionBtn('fa-qrcode', x.masterQr ? 'Master QR' : 'Master QR yaratish', false, function () { openMasterQr(x, function () { renderDashHub(user); }); }));
            const meta = { ANNOUNCED: ["Hub qabulini kutmoqda", 'text-amber-300'], RECEIVED: ['Qabul qilindi', 'text-emerald-300'], REJECTED: ['Rad etildi', 'text-rose-300'], CANCELLED: ['Bekor qilindi', 'text-slate-400'] }[x.status];
            rt.appendChild(el('span', ['text-xs font-bold', meta[1]].join(' '), T(meta[0])));
            if (x.status === 'ANNOUNCED') rt.appendChild(actionBtn('fa-door-open', x.dock ? "Vaqtni o'zgartirish" : 'Rampa va vaqt', false, function () { openIntakeDockForm(x, function () { renderDashHub(user); }); }));
            if (x.status === 'ANNOUNCED') rt.appendChild(actionBtn('fa-xmark', 'Bekor qilish', false, async function () { try { await authed('POST', '/hub/intakes/' + x.id + '/cancel'); renderDashHub(user); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); } }));
            r.appendChild(rt);
            list.appendChild(r);
        });
        nodes.push(list);
    }
    void pending;
    nodes.push(el('h3', 'text-lg font-extrabold text-white mt-4', T('Chakana sotuvlar va pul oqimi')));
    if (!sales.length) nodes.push(el('p', 'text-sm text-slate-400', T("Hali chakana buyurtma yo'q. Hub omboriga mahsulot topshirib, sotuvni yoqing.")));
    sales.forEach(function (o) {
        const c = el('div', 'glass rounded-2xl border border-white/10 p-4 space-y-2');
        const top = el('div', 'flex items-start justify-between gap-3');
        top.appendChild(el('div', 'min-w-0 font-bold text-white', o.productName + ' · ' + lcKg(o.quantityKg) + ' · ' + o.consumerName));
        top.appendChild(lcStatusChip(o.status));
        c.appendChild(top);
        c.appendChild(el('div', 'text-sm text-emerald-300 font-extrabold', T('Sizga: {0}', bdMoney(o.farmerAmount)) + ' · ' + T(o.status === 'COMPLETED' ? "hisobingizga o'tkazildi" : o.status === 'CANCELLED' ? 'bekor qilindi' : "Kafolat hisobida: yetkazilgach o'tadi")));
        c.appendChild(lcSplits(o));
        nodes.push(c);
    });
    dashContent.replaceChildren.apply(dashContent, nodes);
}
function hubProductCard(p, hubs, i) {
    const c = el('article', 'lc-card');
    c.style.setProperty('--i', String(Math.min(i, 12)));
    const top = el('div', 'flex items-start justify-between gap-2');
    const tt = el('div', 'min-w-0');
    tt.appendChild(el('h3', 'font-extrabold text-white text-lg break-words', p.name));
    tt.appendChild(el('p', 'text-xs text-slate-400', p.category + ' · ' + T("Omborimda (B2B): {0}", lcKg(p.quantityKg))));
    top.appendChild(tt);
    top.appendChild(el('span', ['shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full border', p.isRetail ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-slate-500/20 text-slate-300 border-slate-500/30'].join(' '), p.isRetail ? T('Chakana sotuvda') : T('Chakana sotuv o\'chiq')));
    c.appendChild(top);
    if (p.hubStock && p.hub) {
        c.appendChild(el('div', 'text-xs text-sky-300 font-semibold', '🏬 ' + p.hub.name));
        const bar = el('div', 'lc-bar'); const a = el('i', 'a'); a.style.width = (p.hubStock.weightKg ? (p.hubStock.availableKg / p.hubStock.weightKg * 100) : 0) + '%'; const r = el('i', 'r'); r.style.width = (p.hubStock.weightKg ? (p.hubStock.reservedKg / p.hubStock.weightKg * 100) : 0) + '%'; bar.appendChild(a); bar.appendChild(r);
        c.appendChild(bar);
        c.appendChild(el('div', 'text-xs text-slate-300', T('Hub omborida: {0} · sotuvga tayyor: {1} · band: {2}', lcKg(p.hubStock.weightKg), lcKg(p.hubStock.availableKg), lcKg(p.hubStock.reservedKg))));
        c.appendChild(el('div', 'text-xs text-slate-400', T("Chakana narx: {0} so'm/kg · eng kam: {1}", formatNumber(p.retailPricePerKg || 0), lcKg(p.minOrderKg || 10))));
    }
    if (p.pendingIntakes.length) c.appendChild(el('div', 'text-xs text-amber-300', T('Hub qabulini kutmoqda: {0}', lcKg(p.pendingIntakes.reduce(function (a, x) { return a + x.declaredKg; }, 0)))));
    const act = el('div', 'flex flex-wrap gap-2 mt-auto pt-1');
    act.appendChild(actionBtn('fa-truck-ramp-box', "Hub'ga topshirish", true, function () { openIntakeForm(p, hubs); }));
    if (p.hubStock) {
        act.appendChild(actionBtn(p.isRetail ? 'fa-pause' : 'fa-play', p.isRetail ? "Sotuvni to'xtatish" : 'Sotuvni yoqish', false, async function () {
            try { await authed('PATCH', '/hub/retail/' + p.id, { isRetail: !p.isRetail }); renderDashHub(currentUser()); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); }
        }));
        act.appendChild(actionBtn('fa-tag', 'Narxni o\'zgartirish', false, function () {
            openWhForm({ title: "Chakana narx va minimum", sub: p.name, fields: [
                { name: 'retailPricePerKg', label: "Chakana narx (so'm / kg)", type: 'number', required: true, min: 1, value: p.retailPricePerKg || '' },
                { name: 'minOrderKg', label: 'Eng kam buyurtma (kg)', type: 'number', required: true, min: 1, value: p.minOrderKg || 10 }
            ], onSubmit: function (v) { return authed('PATCH', '/hub/retail/' + p.id, { retailPricePerKg: v.retailPricePerKg, minOrderKg: v.minOrderKg }); }, done: 'Saqlandi.' });
        }));
    }
    c.appendChild(act);
    return c;
}
/** PaaS narxi: Hub bazasidagi so'm/kg (fermer e'lon paytida ko'radi) */
function hubPackagingHint(h) {
    return T("Narx: {0} so'm/kg (qabul qilingan vaznga hisoblanadi). Hub xodimi yukni siz uchun qadoqlaydi.", formatNumber(Number(h.packagingFeePerKg) || 0));
}
function openIntakeForm(p, hubs) {
    const active = hubs.filter(function (h) { return h.isActive; });
    if (!active.length) return showToast(T("Hozircha faol Hub ombori yo'q."), 4000, 'error');
    const hub0 = (p.hub && active.filter(function (h) { return h.id === p.hub.id; })[0]) || active[0];
    const picker = dockPicker({ hubId: hub0.id, requireDock: hub0.requireDockBooking });
    openWhForm({
        title: "Hub omboriga topshirish", sub: p.name + ' · ' + T('Sizda mavjud: {0}', lcKg(p.quantityKg)), icon: 'fa-truck-ramp-box', submit: "Topshirishni e'lon qilish",
        onBuilt: function (inputs) { inputs.hubId.addEventListener('change', function () { const h = active.filter(function (x) { return x.id === inputs.hubId.value; })[0]; picker.setHub(inputs.hubId.value, h && h.requireDockBooking); if (h && inputs.usePackaging._hint) inputs.usePackaging._hint.textContent = hubPackagingHint(h); }); },
        fields: [
            { name: 'hubId', label: 'Hub ombori', type: 'select', options: active.map(function (h) { return [h.id, h.name + ' — ' + h.region]; }), value: p.hub ? p.hub.id : active[0].id },
            { name: 'declaredKg', label: 'Topshiriladigan miqdor (kg)', type: 'number', required: true, min: 1, max: p.quantityKg, value: Math.min(p.quantityKg, 1000), hint: "Haqiqiy vaznni Hub qabul paytida tekshiradi." },
            { name: 'retailPricePerKg', label: "Chakana narx (so'm / kg)", type: 'number', required: true, min: 1, value: p.retailPricePerKg || Math.round(p.pricePerKg * 1.4), hint: "Xaridorlar shu narxda oladi. Hub haqi, kuryer va platforma haqi xaridordan alohida olinadi — sizga to'liq shu narx o'tadi." },
            { name: 'minOrderKg', label: 'Eng kam buyurtma (kg)', type: 'number', min: 1, value: p.minOrderKg || 10 },
            { name: 'boxCount', label: "Quti (tara) soni — Master QR uchun", type: 'number', min: 1, max: 100000, step: 1, hint: "Butun partiyaga bitta Master QR yorlig'i beriladi: «1 QR = N quti». Bo'sh qoldirsangiz, QR ni Hub xodimi biriktiradi." },
            { name: 'usePackaging', label: "Hub'da qadoqlash xizmatidan foydalanish", type: 'checkbox', value: false, hint: hubPackagingHint(hub0) },
            { name: 'dock', label: 'Rampa va vaqt', type: 'custom', node: picker.node, get: picker.get }
        ],
        onSubmit: function (v) { const body = { productId: p.id, hubId: v.hubId, declaredKg: v.declaredKg, retailPricePerKg: v.retailPricePerKg }; if (v.boxCount) body.boxCount = Math.round(v.boxCount); if (v.usePackaging) body.usePackaging = true; if (v.minOrderKg) body.minOrderKg = v.minOrderKg; if (v.dock) body.dockSlot = v.dock; return authed('POST', '/hub/intakes', body); },
        done: "Topshirish e'lon qilindi. Mahsulotni Hub omboriga olib boring."
    });
}

// ---------- Hub xodimi / administrator: chakana buyurtmalar, qabul, qoldiq ----------
const hubOps = { tab: 'orders', hubId: '' };
async function renderHubOps(user) {
    const rid = ++dashRenderId;
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    head.appendChild(sectionTitle('Hub: chakana savdo', T("Qabul, qoldiq va mahalliy buyurtmalarni boshqarish")));
    head.appendChild(refreshButton(function () { renderHubOps(user); }));
    const tabs = el('div', 'flex flex-wrap gap-2');
    [['orders', 'Buyurtmalar'], ['intakes', 'Qabul'], ['stock', 'Qoldiq']].forEach(function (t) {
        const b = el('button', ['dp-pill', hubOps.tab === t[0] ? 'on' : ''].join(' ').trim(), T(t[1])); b.type = 'button';
        b.addEventListener('click', function () { hubOps.tab = t[0]; renderHubOps(user); });
        tabs.appendChild(b);
    });
    const body = el('div', 'space-y-3');
    dashContent.replaceChildren(head, tabs, body);
    body.appendChild(skeleton('list'));
    const qs = hubOps.hubId ? '?hubId=' + encodeURIComponent(hubOps.hubId) : '';
    try {
        if (hubOps.tab === 'orders') {
            const list = await authed('GET', '/local/hub/orders' + qs);
            if (rid !== dashRenderId) return;
            setTabBadge('hubops', list.filter(function (o) { return o.status === 'PENDING'; }).length);
            if (!list.length) return body.replaceChildren(emptyState({ art: 'bookings', compact: true, title: "Chakana buyurtma yo'q", text: "Xaridorlar buyurtma berganda shu yerda paydo bo'ladi." }));
            // Bir yetkazish guruhi (bir xaridor, bir Hub, 2+ mahsulot): bitta quti va guruhni bitta bosishda qadoqlash
            const out = []; const seen = {};
            list.forEach(function (o) {
                if (!o.deliveryGroupId) return out.push(hubOrderCard(o, user));
                if (seen[o.deliveryGroupId]) return;
                seen[o.deliveryGroupId] = true;
                const grp = list.filter(function (x) { return x.deliveryGroupId === o.deliveryGroupId; });
                const live = grp.filter(function (x) { return x.status === 'PENDING' || x.status === 'PACKING'; });
                const box = el('section', 'space-y-3 rounded-3xl border border-emerald-500/20 bg-emerald-500/5 p-3 sm:p-4');
                const gh = el('div', 'flex flex-wrap items-center justify-between gap-2 px-1');
                gh.appendChild(el('div', 'font-extrabold text-emerald-300', '📦 ' + T('Bitta kuryer: {0} ta mahsulot', grp.length) + ' · ' + o.consumerName));
                const ga = el('div', 'flex flex-wrap gap-2');
                const runGroup = function (ready) { return async function () { try { await authed('POST', '/local/orders/' + live[0].id + '/pack-group', { ready: ready }); showToast(T(ready ? 'Guruh tayyor: kuryer kutilmoqda' : 'Guruh qadoqlashga o\'tdi'), 3000, 'success'); renderHubOps(user); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); } }; };
                if (live.some(function (x) { return x.status === 'PENDING'; })) ga.appendChild(actionBtn('fa-box', 'Hammasini qadoqlashni boshlash', false, runGroup(false)));
                if (live.some(function (x) { return x.status === 'PENDING' || !x.packed; })) ga.appendChild(actionBtn('fa-check-double', 'Hammasi tayyor (kuryerga)', true, runGroup(true)));
                gh.appendChild(ga);
                box.appendChild(gh);
                grp.forEach(function (x) { box.appendChild(hubOrderCard(x, user)); });
                out.push(box);
            });
            body.replaceChildren.apply(body, out);
        } else if (hubOps.tab === 'intakes') {
            const list = await authed('GET', '/hub/intakes' + qs);
            if (rid !== dashRenderId) return;
            if (!list.length) return body.replaceChildren(emptyState({ art: 'listings', compact: true, title: "Topshirishlar yo'q", text: "Fermerlar Hub'ga mahsulot topshirishni e'lon qilganda shu yerda ko'rinadi." }));
            body.replaceChildren.apply(body, list.map(function (x) { return hubIntakeCard(x, user); }));
        } else {
            const list = await authed('GET', '/hub/stock' + qs);
            if (rid !== dashRenderId) return;
            if (!list.length) return body.replaceChildren(emptyState({ art: 'listings', compact: true, title: "Omborda qoldiq yo'q", text: "Birinchi topshirishni qabul qilgach qoldiq shu yerda ko'rinadi." }));
            body.replaceChildren.apply(body, list.map(function (s) { return hubStockCard(s); }));
        }
    } catch (err) { if (err.status !== 401 && rid === dashRenderId) body.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', lcErr(err), function () { renderHubOps(user); })); }
}
/** Qadoqlashda yaroqsiz qutilar: kafolatli to'lov qayta hisoblanadi — xaridorga ziyon qiymati qaytadi, fermer ulushi kamayadi */
function openOrderDamageForm(o, user) {
    openWhForm({
        title: 'Ziyon (OS&D): yaroqsiz qutilar', sub: o.productName + ' · ' + lcKg(o.quantityKg) + ' · ' + T('Mahsulot summasi: {0}', bdMoney(o.productAmount)), icon: 'fa-triangle-exclamation', submit: 'Qayd etish va qayta hisoblash',
        fields: [
            { name: 'totalBoxes', label: 'Buyurtmadagi jami qutilar', type: 'number', required: true, min: 2, max: 100000, step: 1, value: 10 },
            { name: 'damagedBoxes', label: 'Yaroqsiz qutilar soni', type: 'number', required: true, min: 1, max: 100000, step: 1, value: 1, hint: '…' },
            { name: 'note', label: 'Sabab / izoh', maxLength: 300, placeholder: "Masalan: ezilgan, ho'l bo'lgan" }
        ],
        onBuilt: function (inputs) {
            const paint = function () {
                const t = Math.round(Number(inputs.totalBoxes.value)), d = Math.round(Number(inputs.damagedBoxes.value));
                const hint = inputs.damagedBoxes._hint;
                if (!(t >= 2 && d >= 1 && d <= t)) { hint.textContent = T("Yaroqsiz qutilar soni 1 dan jami qutilar soniga qadar bo'lsin."); return; }
                if (d === t) { hint.textContent = T("Hamma quti yaroqsiz: buyurtma to'liq bekor qilinadi, butun summa xaridorga qaytadi."); return; }
                const goods = Math.round(o.productAmount * d / t);
                hint.textContent = T('Xaridorga qaytadi: {0} · fermerga qoladi: {1} · yo\'l haqi o\'zgarmaydi', bdMoney(goods), bdMoney(o.productAmount - goods));
            };
            inputs.totalBoxes.addEventListener('input', paint); inputs.damagedBoxes.addEventListener('input', paint); paint();
        },
        onSubmit: function (v) { return authed('POST', '/local/orders/' + o.id + '/damage', { totalBoxes: Math.round(v.totalBoxes), damagedBoxes: Math.round(v.damagedBoxes), note: v.note }); },
        done: "Ziyon qayd etildi: to'lov qayta hisoblandi.", after: function () { renderHubOps(user); }
    });
}
function hubOrderCard(o, user) {
    const card = el('article', 'glass rounded-2xl border border-white/10 p-4 space-y-3');
    const top = el('div', 'flex items-start justify-between gap-3');
    const tt = el('div', 'min-w-0');
    tt.appendChild(el('h4', 'font-extrabold text-white break-words', o.productName + ' · ' + lcKg(o.quantityKg)));
    tt.appendChild(el('p', 'text-xs text-slate-400', o.consumerName + ' · ' + o.contactPhone + ' · ' + formatDateTime(o.createdAt)));
    top.appendChild(tt); top.appendChild(lcStatusChip(o.status));
    card.appendChild(top);
    card.appendChild(lcSteps(o.status));
    card.appendChild(el('p', 'text-xs text-slate-300', '📍 ' + o.deliveryAddress + (o.note ? ' · 💬 ' + o.note : '')));
    if (o.status === 'PACKING') card.appendChild(el('p', 'text-xs font-bold ' + (o.packed ? 'text-emerald-300' : 'text-amber-300'), o.packed ? T('Tayyor: kuryer kutilmoqda') : T('Qadoqlash jarayonida')));
    if (o.courier) card.appendChild(el('p', 'text-xs text-sky-200', '🛵 ' + o.courier.name + ' · ' + o.courier.phone));
    if (o.dock) card.appendChild(dockBadge(o.dock));
    card.appendChild(lcSplits(o));
    const act = el('div', 'flex flex-wrap gap-2');
    const run = function (path, body) { return async function () { try { await authed('POST', path, body); renderHubOps(user); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); } }; };
    if (o.status === 'PENDING') act.appendChild(actionBtn('fa-box', 'Qadoqlashni boshlash', true, run('/local/orders/' + o.id + '/pack-start')));
    if (o.status === 'PACKING' && !o.packed) act.appendChild(actionBtn('fa-check', 'Tayyor (kuryerga)', true, run('/local/orders/' + o.id + '/packed')));
    if (o.status === 'PENDING' || o.status === 'PACKING') act.appendChild(actionBtn('fa-triangle-exclamation', 'Ziyon (OS&D)', false, function () { openOrderDamageForm(o, user); }));
    if (o.status === 'PENDING' || o.status === 'PACKING' || (o.status === 'DELIVERING' && user.role === 'ADMIN')) {
        act.appendChild(actionBtn('fa-ban', 'Bekor qilish', false, function () {
            openWhForm({ title: 'Buyurtmani bekor qilish', sub: T("To'lov xaridorga to'liq qaytariladi, qoldiq omborga qaytadi."), submit: 'Bekor qilish', icon: 'fa-ban',
                fields: [{ name: 'reason', label: 'Sabab', required: true, maxLength: 300 }],
                onSubmit: function (v) { return authed('POST', '/local/orders/' + o.id + '/cancel', { reason: v.reason }); }, done: 'Buyurtma bekor qilindi.' });
        }));
    }
    if (act.children.length) card.appendChild(act);
    return card;
}
/** Master QR / quti / qadoqlash / ziyon belgilari (fermer va Hub xodimi kartalarida bir xil) */
function hubIntakeTags(x) {
    const row = el('div', 'flex flex-wrap gap-1.5 pt-1');
    const chip = function (cls, text) { row.appendChild(el('span', 'text-[11px] font-bold px-2 py-0.5 rounded-full border ' + cls, text)); };
    if (x.masterQr) chip('border-sky-400/40 text-sky-200 bg-sky-400/10', '🔳 ' + x.masterQr + ' · ' + T('{0} quti', x.boxCount));
    else if (x.boxCount) chip('border-white/15 text-slate-300', T('{0} quti', x.boxCount));
    if (x.usePackaging) chip(x.packagingStatus === 'DONE' ? 'border-emerald-400/40 text-emerald-200 bg-emerald-400/10' : 'border-amber-400/40 text-amber-200 bg-amber-400/10', '📦 ' + T(x.packagingStatus === 'DONE' ? 'Qadoqlangan' : 'Qadoqlanadi') + (x.packagingFee !== null ? ' · ' + bdMoney(x.packagingFee) : ''));
    if (x.damagedBoxes > 0) chip('border-rose-400/40 text-rose-200 bg-rose-400/10', '⚠ ' + T('Yaroqsiz: {0} quti', x.damagedBoxes));
    return row.childNodes.length ? row : null;
}
/** Master QR: yorliqni ko'rsatish/chop etish yoki (hali yo'q bo'lsa) quti sonini kiritib yaratish */
function openMasterQr(x, done) {
    if (x.masterQr) {
        const body = el('div', 'space-y-3');
        body.appendChild(el('p', 'text-sm text-slate-300', T("«1 QR = {0} quti». QR yorlig'ini butun partiyaga (pallet) yopishtiring: Hub xodimi uni skanerlab qabul qiladi.", x.boxCount)));
        body.appendChild(buildCodeVisual(x.masterQr, x.productName, T('{0} quti', x.boxCount) + ' · ' + lcKg(x.declaredKg), 'qr'));
        return openWhModal('Master QR', x.productName, body, false);
    }
    openWhForm({ title: 'Master QR biriktirish', sub: x.productName + ' · ' + lcKg(x.declaredKg), icon: 'fa-qrcode', submit: 'QR yaratish',
        fields: [{ name: 'boxCount', label: 'Quti (tara) soni', type: 'number', required: true, min: 1, max: 100000, step: 1 }, { name: 'code', label: "QR kod (ixtiyoriy: oldindan bosilgan yorliq bo'lsa)", maxLength: 40, placeholder: 'MQ-XXXXXXXX' }],
        onSubmit: function (v) { return authed('POST', '/hub/intakes/' + x.id + '/master-qr', { boxCount: Math.round(v.boxCount), code: v.code || undefined }); },
        done: 'Master QR biriktirildi.', after: function () { if (done) done(); } });
}
function hubIntakeCard(x, user) {
    const c = el('div', 'glass rounded-2xl border border-white/10 p-4 space-y-2');
    const top = el('div', 'flex items-start justify-between gap-3');
    top.appendChild(el('div', 'min-w-0 font-bold text-white', x.productName + ' · ' + x.farmName));
    const meta = { ANNOUNCED: ['Kutilmoqda', 'text-amber-300'], RECEIVED: ['Qabul qilindi', 'text-emerald-300'], REJECTED: ['Rad etildi', 'text-rose-300'], CANCELLED: ['Bekor', 'text-slate-400'] }[x.status];
    top.appendChild(el('span', ['text-xs font-bold', meta[1]].join(' '), T(meta[0])));
    c.appendChild(top);
    c.appendChild(el('div', 'text-xs text-slate-400', '🏬 ' + x.hub.name + ' · ' + T("E'lon qilingan: {0}", lcKg(x.declaredKg)) + (x.receivedKg !== null ? ' · ' + T('Qabul: {0}', lcKg(x.receivedKg)) : '') + ' · ' + formatDateTime(x.createdAt)));
    if (x.note) c.appendChild(el('div', 'text-xs text-slate-300', '💬 ' + x.note));
    if (x.dock) c.appendChild(dockBadge(x.dock));
    const tags = hubIntakeTags(x);
    if (tags) c.appendChild(tags);
    if (x.status === 'ANNOUNCED') {
        const act = el('div', 'flex flex-wrap gap-2');
        act.appendChild(actionBtn('fa-qrcode', x.masterQr ? 'Master QR' : 'Master QR biriktirish', false, function () { openMasterQr(x, function () { renderHubOps(user); }); }));
        if (x.masterQr && x.boxCount) act.appendChild(actionBtn('fa-boxes-packing', 'Skaner bilan qabul', true, function () { hubScan.code = x.masterQr; selectDashTab('hubscan'); }));
        act.appendChild(actionBtn('fa-clipboard-check', 'Qabul qilish', true, function () {
            openWhForm({ title: 'Mahsulotni qabul qilish', sub: x.productName + ' · ' + T("E'lon qilingan: {0}", lcKg(x.declaredKg)), submit: 'Qabul qilish', icon: 'fa-clipboard-check',
                fields: [{ name: 'receivedKg', label: 'Haqiqiy vazn (kg)', type: 'number', required: true, min: 0.01, max: x.declaredKg, value: x.declaredKg, hint: "Qoldiq balansga shu vazn yoziladi va fermer e'lonidagi miqdordan ayriladi." }, { name: 'note', label: 'Izoh (ixtiyoriy)', maxLength: 300 }],
                onSubmit: function (v) { return authed('POST', '/hub/intakes/' + x.id + '/receive', { receivedKg: v.receivedKg, note: v.note }); }, done: 'Qabul qilindi: qoldiq yangilandi.' });
        }));
        act.appendChild(actionBtn('fa-xmark', 'Rad etish', false, function () {
            openWhForm({ title: 'Topshirishni rad etish', sub: x.productName, submit: 'Rad etish', icon: 'fa-xmark', fields: [{ name: 'note', label: 'Sabab', required: true, maxLength: 300 }],
                onSubmit: function (v) { return authed('POST', '/hub/intakes/' + x.id + '/reject', { note: v.note }); }, done: 'Rad etildi.' });
        }));
        c.appendChild(act);
    }
    void user;
    return c;
}
function hubStockCard(s) {
    const c = el('div', 'glass rounded-2xl border border-white/10 p-4 space-y-2');
    const top = el('div', 'flex items-start justify-between gap-3');
    const tt = el('div', 'min-w-0');
    tt.appendChild(el('div', 'font-extrabold text-white', s.name + ' · ' + s.farmName));
    tt.appendChild(el('div', 'text-xs text-slate-400', '🏬 ' + s.hub.name + ' · ' + (s.isRetail ? T("Chakana sotuvda: {0} so'm/kg", formatNumber(s.retailPricePerKg || 0)) : T('Sotuv o\'chiq'))));
    top.appendChild(tt);
    top.appendChild(actionBtn('fa-sliders', 'Tuzatish', false, function () {
        openWhForm({ title: "Qoldiqni tuzatish", sub: s.name + ' · ' + T('Hozir: {0}', lcKg(s.weightKg)), submit: 'Saqlash', icon: 'fa-sliders',
            fields: [{ name: 'deltaKg', label: "O'zgarish (kg, kamaytirish uchun manfiy)", type: 'number', required: true, hint: "Masalan, yaroqsiz mahsulot: -5. Band qilingan miqdordan kam bo'lib qolmaydi." }, { name: 'note', label: 'Sabab', required: true, maxLength: 200 }],
            onSubmit: function (v) { return authed('POST', '/hub/stock/' + s.id + '/adjust', { deltaKg: v.deltaKg, note: v.note }); }, done: 'Qoldiq tuzatildi.' });
    }));
    c.appendChild(top);
    const bar = el('div', 'lc-bar'); const a = el('i', 'a'); a.style.width = (s.weightKg ? s.availableKg / s.weightKg * 100 : 0) + '%'; const r = el('i', 'r'); r.style.width = (s.weightKg ? s.reservedKg / s.weightKg * 100 : 0) + '%'; bar.appendChild(a); bar.appendChild(r);
    c.appendChild(bar);
    c.appendChild(el('div', 'text-sm text-slate-200', T('Omborda: {0} · sotuvga tayyor: {1} · buyurtmalarga band: {2}', lcKg(s.weightKg), lcKg(s.availableKg), lcKg(s.reservedKg))));
    const MV = { INTAKE: 'Qabul', RESERVE: 'Zaxira', RELEASE: 'Zaxira bo\'shadi', DISPATCH: 'Kuryerga chiqdi', RETURN: 'Omborga qaytdi', ADJUST: 'Tuzatish' };
    if (s.movements.length) c.appendChild(el('div', 'text-[11px] text-slate-500', s.movements.slice(0, 4).map(function (m) { return T(MV[m.type]) + ' ' + formatNumber(m.quantityKg) + ' kg'; }).join(' · ')));
    return c;
}

// ---------- Administrator: Hub'lar ----------
async function renderAdmHubs(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(skeleton('list'));
    let hubs, staff;
    try { const all = await Promise.all([authed('GET', '/hubs'), authed('GET', '/admin/users?role=DISPATCHER&limit=100')]); hubs = all[0]; staff = all[1].items; }
    catch (err) { if (err.status === 401 || rid !== dashRenderId) return; return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', lcErr(err), function () { renderAdmHubs(user); })); }
    if (rid !== dashRenderId) return;
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    head.appendChild(sectionTitle('Hub omborlar', T("Viloyat omborlari va ularning xodimlari")));
    const btns = el('div', 'flex gap-2');
    btns.appendChild(refreshButton(function () { renderAdmHubs(user); }));
    btns.appendChild(actionBtn('fa-plus', "Hub qo'shish", true, function () {
        openWhForm({ title: "Yangi Hub ombori", submit: 'Yaratish', icon: 'fa-warehouse', fields: [
            { name: 'name', label: 'Nomi', required: true, maxLength: 80, placeholder: 'Samarqand Hub' },
            { name: 'region', label: 'Viloyat', type: 'select', options: REGIONS.map(function (r) { return [r, r]; }), value: 'Samarqand' },
            { name: 'district', label: 'Tuman / shahar', maxLength: 80 }, { name: 'address', label: 'Manzil', maxLength: 200 }],
            onSubmit: function (v) { return authed('POST', '/hubs', { name: v.name, region: v.region, district: v.district, address: v.address }); }, done: 'Hub yaratildi.' });
    }));
    head.appendChild(btns);
    const nodes = [head];
    if (!hubs.length) nodes.push(emptyState({ art: 'listings', compact: true, title: "Hub yo'q", text: "Birinchi Hub omborini yarating, so'ng dispetcher xodimni biriktiring." }));
    hubs.forEach(function (h) {
        const c = el('div', 'glass rounded-2xl border border-white/10 p-4 space-y-3');
        const top = el('div', 'flex items-start justify-between gap-3');
        const tt = el('div', 'min-w-0');
        tt.appendChild(el('div', 'font-extrabold text-white text-lg', '🏬 ' + h.name));
        tt.appendChild(el('div', 'text-xs text-slate-400', [h.region, h.district, h.address].filter(Boolean).join(' · ')));
        top.appendChild(tt);
        top.appendChild(el('span', ['shrink-0 text-xs font-bold', h.isActive ? 'text-emerald-300' : 'text-slate-400'].join(' '), h.isActive ? T('Faol') : T('Faol emas')));
        c.appendChild(top);
        const mine = staff.filter(function (s) { return s.hubId === h.id; });
        c.appendChild(el('div', 'text-xs text-slate-300', T('Xodimlar: {0}', mine.length ? mine.map(function (s) { return s.fullName; }).join(', ') : T('biriktirilmagan'))));
        const act = el('div', 'flex flex-wrap gap-2');
        act.appendChild(actionBtn('fa-user-plus', 'Xodim biriktirish', false, function () {
            const free = staff.filter(function (s) { return s.hubId !== h.id; });
            if (!free.length) return showToast(T("Biriktiriladigan dispetcher yo'q. Avval «Foydalanuvchilar» bo'limida dispetcher yarating."), 4500, 'error');
            openWhForm({ title: 'Xodim biriktirish', sub: h.name, submit: 'Biriktirish', icon: 'fa-user-plus', fields: [{ name: 'userId', label: 'Dispetcher', type: 'select', options: free.map(function (s) { return [s.id, s.fullName + ' · ' + s.phone]; }) }],
                onSubmit: function (v) { return authed('POST', '/hubs/' + h.id + '/staff', { userId: v.userId }); }, done: 'Biriktirildi.' });
        }));
        mine.forEach(function (s) { act.appendChild(actionBtn('fa-user-minus', s.fullName, false, async function () { try { await authed('DELETE', '/hubs/' + h.id + '/staff/' + s.id); renderAdmHubs(user); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); } })); });
        act.appendChild(actionBtn('fa-door-open', 'Rampalar', false, function () { hubDocks.hubId = h.id; selectDashTab('hubdocks'); }));
        act.appendChild(actionBtn(h.isActive ? 'fa-eye-slash' : 'fa-eye', h.isActive ? "O'chirish" : 'Faollashtirish', false, async function () { try { await authed('PATCH', '/hubs/' + h.id, { isActive: !h.isActive }); renderAdmHubs(user); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4000, 'error'); } }));
        c.appendChild(act);
        nodes.push(c);
    });
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ---------- Haydovchi: Shahar ichi kuryeri ----------
async function renderCourierTab(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(skeleton('list'));
    let me, hubs, avail, mine;
    try {
        const all = await Promise.all([authed('GET', '/local/courier/me'), authed('GET', '/hubs'), authed('GET', '/local/courier/available'), authed('GET', '/local/courier/mine')]);
        me = all[0]; hubs = all[1]; avail = all[2]; mine = all[3];
    } catch (err) { if (err.status === 401 || rid !== dashRenderId) return; return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', lcErr(err), function () { renderCourierTab(user); })); }
    if (rid !== dashRenderId) return;
    const head = el('div', 'flex flex-wrap items-center justify-between gap-3');
    head.appendChild(sectionTitle('Shahar ichi kuryeri', T("Hub ombordan shahar ichidagi kichik buyurtmalarni yetkazing: har buyurtma uchun qat'iy haq")));
    head.appendChild(refreshButton(function () { renderCourierTab(user); }));
    const mode = el('div', 'glass rounded-2xl border border-white/10 p-4 space-y-3');
    mode.appendChild(el('div', 'font-extrabold text-white', me.courierMode ? '🟢 ' + T('Kuryer rejimi yoqilgan') : '⚪ ' + T('Kuryer rejimi o\'chiq')));
    mode.appendChild(el('p', 'text-xs text-slate-400', T("Yetkazish haqi: {0} (buyurtma topshirilgach, Kafolat hisobidan avtomatik o'tadi). Bir vaqtda {1} tagacha buyurtma olasiz.", bdMoney(me.courierFee), me.maxActive)));
    const mr = el('div', 'flex flex-wrap items-center gap-2');
    const active = hubs.filter(function (h) { return h.isActive && normRegionClient(h.region) === normRegionClient(user.driver ? user.driver.region : ''); });
    const sel = el('select', 'auth-input sm:!w-auto sm:min-w-[14rem]'); sel.setAttribute('aria-label', T('Hub ombori'));
    if (!active.length) sel.appendChild(new Option(T("Viloyatingizda Hub yo'q"), ''));
    active.forEach(function (h) { sel.appendChild(new Option(h.name, h.id)); });
    if (me.hub) sel.value = me.hub.id;
    mr.appendChild(sel);
    mr.appendChild(actionBtn(me.courierMode ? 'fa-toggle-on' : 'fa-toggle-off', me.courierMode ? "Rejimni o'chirish" : 'Kuryer bo\'lish', !me.courierMode, async function () {
        try { await authed('PATCH', '/local/courier/mode', { enabled: !me.courierMode, hubId: sel.value || undefined }); renderCourierTab(user); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4500, 'error'); }
    }));
    mode.appendChild(mr);
    const nodes = [head, mode];
    if (me.courierMode && me.hub && me.dockCount > 0) nodes.push(courierDockCard(me, user, function () { renderCourierTab(user); }));
    if (me.courierMode) {
        nodes.push(el('h3', 'text-lg font-extrabold text-white', T('Tayyor buyurtmalar')));
        if (!avail.length) nodes.push(el('p', 'text-sm text-slate-400', T("Hozircha tayyor buyurtma yo'q. Hub qadoqlab bo'lgach shu yerda paydo bo'ladi.")));
        avail.forEach(function (o) {
            const c = el('article', 'glass rounded-2xl border border-white/10 p-4 space-y-2');
            const top = el('div', 'flex items-start justify-between gap-3');
            top.appendChild(el('div', 'min-w-0 font-extrabold text-white break-words', lcItemsText(o.items)));
            top.appendChild(el('div', 'earn-amt !text-xl shrink-0', bdMoney(o.courierFee)));
            c.appendChild(top);
            if (o.items.length > 1) c.appendChild(el('div', 'text-xs font-bold text-emerald-300', '📦 ' + T('Bitta yetkazish: {0} ta mahsulot birga olinadi', o.items.length)));
            c.appendChild(el('div', 'text-xs text-slate-300', '🏬 ' + o.hub.name + (o.hubAddress ? ' (' + o.hubAddress + ')' : '') + ' → 📍 ' + o.deliveryRegion + ', ' + o.deliveryDistrict));
            c.appendChild(el('div', 'text-[11px] text-slate-500', T("Aniq manzil va telefon buyurtmani olgandan keyin ochiladi.")));
            c.appendChild(actionBtn('fa-hand', o.items.length > 1 ? 'Hammasini olish' : 'Buyurtmani olish', true, async function () { try { await authed('POST', '/local/orders/' + o.id + '/accept'); if (o.items.length > 1) showToast(T('{0} ta mahsulot birga olindi', o.items.length), 3000, 'success'); renderCourierTab(user); } catch (err) { if (err.status !== 401) showToast(lcErr(err), 4500, 'error'); } }));
            nodes.push(c);
        });
    }
    const myActive = mine.filter(function (o) { return o.status === 'DELIVERING'; });
    nodes.push(el('h3', 'text-lg font-extrabold text-white mt-2', T("Yo'ldagi buyurtmalarim")));
    if (!myActive.length) nodes.push(el('p', 'text-sm text-slate-400', T("Hozir yo'lda buyurtma yo'q.")));
    // Bir guruhdagi buyurtmalar (bir Hub, bir xaridor) bitta yetkazish: bitta karta, bitta kod
    const delivered = {};
    myActive.forEach(function (o) {
        const gid = o.deliveryGroupId || o.id;
        if (delivered[gid]) return;
        delivered[gid] = true;
        const grp = myActive.filter(function (x) { return (x.deliveryGroupId || x.id) === gid; });
        const c = el('article', 'glass rounded-2xl border border-violet-500/30 p-4 space-y-2');
        c.appendChild(el('div', 'font-extrabold text-white break-words', lcItemsText(grp.map(function (x) { return { productName: x.productName, quantityKg: x.quantityKg }; }))));
        if (grp.length > 1) c.appendChild(el('div', 'text-xs font-bold text-emerald-300', '📦 ' + T('Bitta yetkazish: {0} ta mahsulot birga olinadi', grp.length)));
        if (o.dock) c.appendChild(dockBadge(o.dock));
        c.appendChild(el('div', 'text-sm text-slate-200', '📍 ' + o.deliveryDistrict + ', ' + o.deliveryAddress));
        c.appendChild(el('div', 'text-sm text-sky-200', '👤 ' + o.consumerName + ' · ' + o.contactPhone));
        if (o.note) c.appendChild(el('div', 'text-xs text-slate-400', '💬 ' + o.note));
        c.appendChild(el('div', 'text-xs text-emerald-300 font-bold', T("Yetkazib berish haqi: {0}", bdMoney(grp.reduce(function (a, x) { return a + x.courierFee; }, 0)))));
        // e-BOL: har bir mahsulot fermeri kodi bilan alohida imzolanadi
        grp.forEach(function (x) { c.appendChild(ebolPanel({ kind: 'LOCAL', id: x.id, label: grp.length > 1 ? x.productName : '', signed: x.isSigned, onSigned: function () { renderCourierTab(user); } })); });
        c.appendChild(actionBtn('fa-key', 'Kod bilan topshirish', true, function () {
            openWhForm({ title: 'Buyurtmani topshirish', sub: T("Xaridordan 4 xonali topshirish kodini oling"), submit: 'Topshirish', icon: 'fa-check',
                fields: [{ name: 'code', label: 'Topshirish kodi', required: true, maxLength: 4, placeholder: '0000' }],
                onSubmit: function (v) { return authed('POST', '/local/orders/' + o.id + '/deliver', { code: v.code }); }, done: "Yetkazildi! Yetkazish haqi hisobingizga o'tkazildi." });
        }));
        nodes.push(c);
    });
    const done = mine.filter(function (o) { return o.status === 'COMPLETED'; });
    if (done.length) nodes.push(el('p', 'text-xs text-slate-400 mt-2', T('Yakunlangan yetkazishlar: {0} · jami daromad: {1}', done.length, bdMoney(done.reduce(function (a, o) { return a + o.courierFee; }, 0)))));
    dashContent.replaceChildren.apply(dashContent, nodes);
}
const normRegionClient = function (s) { return String(s || '').trim().toLowerCase().replace(/[‘’`ʻʼ]/g, "'"); };


// ===== Dispetcher paneli: haydovchisiz yuklar -> mos haydovchiga biriktirish =====
async function renderDispatchPanel(user) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Yuklar yuklanmoqda...'));
    let list;
    let disputes = [];
    try { list = await authed('GET', '/shipments/unassigned'); disputes = await authed('GET', '/shipments/disputes').catch(function () { return []; }); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDispatchPanel(user); }));
    }
    if (rid !== dashRenderId) return;
    setTabBadge('dispatch', list.length);
    const head = el('div', 'space-y-2');
    const row = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    row.appendChild(el('h2', 'text-2xl font-extrabold text-white', 'Dispetcher paneli'));
    row.appendChild(refreshButton(function () { renderDispatchPanel(user); }));
    head.appendChild(row);
    head.appendChild(el('p', 'text-sm text-slate-400', "Platformadagi haydovchisiz yuklar. To'lovi kafolat hisobiga o'tgan yukni mos haydovchiga biriktiring."));
    const stats = el('div', 'grid grid-cols-2 gap-3');
    stats.appendChild(statCard('fa-boxes-packing', 'Bo\'sh yuklar', String(list.length), 'text-amber-400'));
    stats.appendChild(statCard('fa-shield-halved', "To'lovi kafolatlangan", String(list.filter(function (s) { return s.paymentStatus === 'HELD'; }).length), 'text-emerald-400'));
    head.appendChild(stats);
    const nodes = [head];
    if (disputes.length) {
        const dh = el('div', 'space-y-1'); dh.id = 'dsp-disputes';
        dh.appendChild(el('h3', 'text-lg font-extrabold text-rose-300', T('Ochiq nizolar') + ' (' + disputes.length + ')'));
        dh.appendChild(el('p', 'text-xs text-slate-400', T("Sifatsiz yuk / rad etish bo'yicha nizolar. Nizoni yopsangiz, topshirish davom etadi.")));
        nodes.push(dh);
        disputes.forEach(function (s) { nodes.push(dispatchCard(s, user)); });
    }
    if (!list.length) nodes.push(emptyState({ art: 'shipments', compact: true, title: "Haydovchisiz yuk yo'q", text: "Barcha yuklar haydovchilarga biriktirilgan.", cta: { label: 'Yangilash', icon: 'fa-rotate', fn: function () { renderDispatchPanel(user); } } }));
    list.forEach(function (s) { nodes.push(dispatchCard(s, user)); });
    dashContent.replaceChildren.apply(dashContent, nodes);
}

function dispatchCard(s, user) {
    const card = el('div', 'glass rounded-2xl border border-white/10 p-5 space-y-3');
    card.id = 'dsp-' + s.id;
    const top = el('div', 'flex items-start justify-between gap-3');
    const l = el('div', 'min-w-0');
    l.appendChild(el('h4', 'font-extrabold text-white text-lg truncate', s.cargoName));
    l.appendChild(el('p', 'text-xs text-slate-400 font-semibold uppercase tracking-wider', s.category + ' · ' + formatNumber(s.weightKg) + ' kg'));
    top.appendChild(l);
    if (s.paymentStatus) top.appendChild(paymentPill(s.paymentStatus, true));
    card.appendChild(top);
    card.appendChild(shipmentRoute(s));
    if (s.price && s.price.deliveryFee) card.appendChild(el('p', 'text-sm font-bold text-sky-300', T("Yo'l haqi") + ': ' + bdMoney(s.price.deliveryFee)));
    const who = [];
    if (s.farmer) who.push(T('Fermer') + ': ' + s.farmer.farmName + ' · ' + s.farmer.phone);
    if (s.market) who.push(T('Market') + ': ' + s.market.companyName + ' · ' + s.market.phone);
    who.forEach(function (t) { card.appendChild(el('p', 'text-xs text-slate-300 break-words', t)); });
    if (typeof pbDisputeBanner === 'function') { const db = pbDisputeBanner(s); if (db) card.appendChild(db); }
    if (s.dispute) {
        const rb = el('button', 'flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-extrabold border border-rose-500/50 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition disabled:opacity-50'); rb.type = 'button'; rb.dataset.resolveDispute = s.id;
        rb.appendChild(el('i', 'fa-solid fa-gavel')); rb.appendChild(el('span', '', 'Nizoni yopish (Resolve Dispute)'));
        rb.addEventListener('click', async function () {
            if (!window.confirm(T('Nizo yopilsinmi? Topshirish davom etadi.'))) return;
            rb.disabled = true;
            try { await authed('POST', '/shipments/' + s.id + '/dispute/resolve', {}); showToast(T('Nizo yopildi.'), 3000, 'success'); renderDispatchPanel(user); }
            catch (err) { if (err.status !== 401) showToast((err.messages && err.messages[0]) || T('Xatolik yuz berdi.'), 4500, 'error'); rb.disabled = false; }
        });
        card.appendChild(rb);
    }
    const ready = s.paymentStatus === 'HELD';
    const btn = el('button', 'flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-extrabold border transition disabled:opacity-50 disabled:cursor-not-allowed bg-emerald-500 border-emerald-500 text-slate-950 hover:bg-emerald-400');
    btn.type = 'button'; btn.dataset.assign = s.id; btn.disabled = !ready;
    btn.appendChild(el('i', 'fa-solid fa-user-plus')); btn.appendChild(el('span', '', 'Haydovchiga biriktirish'));
    btn.addEventListener('click', function () { openAssignDriverModal(s, user); });
    if (s.status === 'OPEN' && !s.driver) card.appendChild(btn); // nizo kartasida (yo'ldagi yuk) biriktirish tugmasi kerak emas
    const bolRow = el('div', 'flex flex-wrap gap-2'); bolRow.appendChild(bolButtons(s.id)); card.appendChild(bolRow);
    if (!ready && s.status === 'OPEN') card.appendChild(el('p', 'text-xs text-amber-300', "Xaridor to'lovi kafolat hisobiga o'tgach biriktirish mumkin."));
    return card;
}

async function openAssignDriverModal(s, user) {
    const body = el('div', 'space-y-3');
    body.appendChild(el('p', 'text-sm text-slate-400', T('Yuk og\'irligi: {0} kg. Faqat bo\'sh va sig\'adigan haydovchilar ko\'rsatiladi.', formatNumber(s.weightKg))));
    const box = el('div', 'space-y-2');
    box.id = 'dsp-drivers';
    box.appendChild(el('p', 'text-sm text-slate-400 text-center py-4', T('Haydovchilar yuklanmoqda...')));
    body.appendChild(box);
    openWhModal(s.cargoName, s.origin.region + ' → ' + s.destination.region, body);
    let drivers;
    try { drivers = await authed('GET', '/drivers/available?weightKg=' + encodeURIComponent(s.weightKg)); }
    catch (err) { if (err.status !== 401) box.replaceChildren(el('p', 'text-sm text-rose-300 text-center py-4', (err.messages && err.messages[0]) || 'Xatolik')); return; }
    if (!drivers.length) return box.replaceChildren(el('p', 'text-sm text-slate-300 text-center py-4', T("Hozircha bo'sh va sig'adigan haydovchi yo'q.")));
    // yo'nalish bo'yicha mos (shu viloyatdagi) haydovchilar tepada
    drivers.sort(function (a, b) { return (b.region === s.origin.region) - (a.region === s.origin.region); });
    box.replaceChildren.apply(box, drivers.map(function (d) {
        const r = el('div', 'rounded-2xl border border-white/10 bg-white/5 p-3 flex items-center gap-3');
        const mid = el('div', 'min-w-0 flex-1');
        mid.appendChild(el('div', 'font-extrabold text-white break-words', d.fullName));
        mid.appendChild(el('div', 'text-xs text-slate-400', [d.vehicleType, d.plateNumber, formatNumber(d.freeKg) + ' kg', d.region].filter(Boolean).join(' · ')));
        mid.appendChild(el('div', 'text-xs text-slate-500', d.phone));
        r.appendChild(mid);
        const b = el('button', 'shrink-0 px-4 py-2 rounded-xl text-sm font-extrabold bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:opacity-50');
        b.type = 'button'; b.dataset.driver = d.id; b.textContent = T('Tayinlash');
        b.addEventListener('click', async function () {
            b.disabled = true;
            try {
                await authed('POST', '/shipments/' + s.id + '/assign-driver', { driverId: d.id });
                closeWhModal();
                showToast(T('Yuk {0} ga biriktirildi', d.fullName), 3500, 'success');
                renderDispatchPanel(user);
            } catch (err) {
                b.disabled = false;
                if (err.status !== 401) showAuthAlert(err.messages || ['Xatolik'], 'error', document.getElementById('wh-alert'));
            }
        });
        r.appendChild(b);
        return r;
    }));
}

// Kabinet tablari ro'yxati (app.js selectDashTab shu obyektdan chaqiradi)
const LOCAL_TABS = {
    dispatch: renderDispatchPanel, lmarket: renderLocalMarketTab, lcart: renderCartTab, lorders: renderLocalOrdersTab,
    hub: renderDashHub, hubops: renderHubOps, hubdocks: renderHubDocks, cashback: renderCashbackTab, 'adm-hubs': renderAdmHubs, courier: renderCourierTab
};
