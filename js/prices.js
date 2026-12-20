/* ===== Bozor narxlari =====
 * js/app.js'dan ajratilgan (app.js'dan KEYIN yuklanadi). Barcha global nomlar o'zgarmagan: app.js scope'idagi el, T, dashContent, currentUser va h.k. runtime'da ishlatiladi. */
// ===== Bozor narxlari =====
const PRICE_STAFF = ['ADMIN', 'DISPATCHER'];
const priceState = { q: '', rid: 0, items: [], markets: null, timer: null, bgTimer: null, bgIdx: 0 };
const priceModal = document.getElementById('price-modal');
const priceForm = document.getElementById('price-form');
const priceAlert = document.getElementById('price-alert');

// Orqa fon: Market roli rasmlari (market.jpg ... market7.jpg), har 10 soniyada silliq almashadi
async function priceBgShow() {
    const list = ROLE_BG.MARKET;
    const wrap = document.getElementById('pr-bg');
    for (let tries = 0; tries < list.length; tries++) {
        const src = list[priceState.bgIdx % list.length];
        priceState.bgIdx++;
        if (!(await roleBgPreload(src))) continue;
        if (!priceState.bgTimer) return;
        const layers = wrap.querySelectorAll('.rp-bg-layer');
        const cur = wrap.querySelector('.rp-bg-layer.on');
        const next = cur === layers[0] ? layers[1] : layers[0];
        next.style.backgroundImage = 'url("' + src + '")';
        next.classList.add('on');
        if (cur) cur.classList.remove('on');
        return;
    }
}
function startPricesBg() {
    if (priceState.bgTimer) return;
    const wrap = document.getElementById('pr-bg');
    wrap.classList.remove('pr-off');
    priceState.bgIdx = Math.floor(Math.random() * ROLE_BG.MARKET.length);
    priceState.bgTimer = setInterval(function () { if (!document.hidden) priceBgShow(); }, ROLE_BG_INTERVAL);
    priceBgShow();
}
function stopPricesBg() {
    clearInterval(priceState.bgTimer);
    priceState.bgTimer = null;
    const wrap = document.getElementById('pr-bg');
    if (!wrap) return;
    wrap.classList.add('pr-off');
    wrap.querySelectorAll('.rp-bg-layer').forEach(function (l) { l.classList.remove('on'); l.style.backgroundImage = ''; });
}

function priceHue(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return h;
}

function buildPriceCard(p, i) {
    const c = el('article', 'pr-card');
    c.style.setProperty('--i', String(Math.min(i, 12)));
    const imgBox = el('div', 'pr-img');
    const placeholder = function () {
        const ph = el('div', 'pr-ph', p.productName.charAt(0).toUpperCase());
        ph.style.setProperty('--h', String(priceHue(p.productName)));
        imgBox.replaceChildren(ph);
    };
    if (p.image) {
        const im = el('img');
        im.src = API_URL + p.image; im.alt = p.productName; im.loading = 'lazy';
        im.addEventListener('error', placeholder);
        imgBox.appendChild(im);
    } else placeholder();
    c.appendChild(imgBox);

    const body = el('div', 'p-5 flex flex-col gap-3 flex-1');
    const mk = el('div', 'flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300');
    mk.appendChild(el('i', 'fa-solid fa-location-dot'));
    mk.appendChild(el('span', 'min-w-0 break-words', p.marketName));
    body.appendChild(mk);
    body.appendChild(el('h3', 'text-xl font-extrabold text-white break-words', p.productName));

    const row = el('div', 'flex items-end justify-between gap-3 mt-auto pt-3 border-t border-white/10');
    const left = el('div', 'space-y-1 min-w-0');
    left.appendChild(el('div', 'text-sm text-slate-400', T("Kecha: {0} so'm", formatNumber(p.priceYesterday))));
    left.appendChild(el('div', 'text-lg font-black text-white', T("Bugun: {0} so'm", formatNumber(p.priceToday))));
    row.appendChild(left);
    const pct = Math.abs(p.changePercent);
    const sign = p.trend === 'up' ? '+' : p.trend === 'down' ? '-' : '';
    const t = el('span', ['pr-trend', p.trend].join(' '));
    t.title = p.trend === 'up' ? T('Narx oshgan') : p.trend === 'down' ? T('Narx tushgan') : T("Narx o'zgarmagan");
    t.appendChild(el('i', ['fa-solid', p.trend === 'up' ? 'fa-arrow-up' : p.trend === 'down' ? 'fa-arrow-down' : 'fa-minus'].join(' ')));
    t.appendChild(el('span', '', sign + formatNumber(pct) + '%'));
    row.appendChild(t);
    body.appendChild(row);
    body.appendChild(el('div', 'text-[11px] text-slate-500', T('Yangilandi: {0}', formatDate(p.createdAt))));
    c.appendChild(body);
    return c;
}

async function loadPrices() {
    const box = document.getElementById('pr-results');
    const count = document.getElementById('pr-count');
    if (!box) return;
    const rid = ++priceState.rid;
    if (!priceState.items.length) {
        const g = el('div', 'pr-grid');
        for (let i = 0; i < 6; i++) g.appendChild(el('div', 'sk-card h-80'));
        box.replaceChildren(g);
    }
    let items;
    try {
        items = await authed('GET', '/market-prices' + (priceState.q ? '?q=' + encodeURIComponent(priceState.q) : ''));
    } catch (err) {
        if (err.status === 401 || rid !== priceState.rid) return;
        return box.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], loadPrices));
    }
    if (rid !== priceState.rid) return;
    priceState.items = items;
    count.textContent = items.length ? T('Topildi: {0}', items.length) : '';
    if (!items.length) {
        return box.replaceChildren(emptyState({ art: 'listings', compact: true,
            title: priceState.q ? 'Hech narsa topilmadi' : "Bozor narxlari hali kiritilmagan",
            text: priceState.q ? "Boshqa bozor yoki mahsulot nomini yozib ko'ring." : "Narxlar dispetcher yoki administrator tomonidan kiritiladi." }));
    }
    const grid = el('div', 'pr-grid');
    items.forEach(function (p, i) { grid.appendChild(buildPriceCard(p, i)); });
    box.replaceChildren(grid);
}
