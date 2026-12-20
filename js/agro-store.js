/* ===== Agro-Store (Dori & O'g'itlar) mock katalogi =====
 * js/app.js'dan ajratilgan (app.js'dan KEYIN yuklanadi). Barcha global nomlar o'zgarmagan: app.js scope'idagi el, T, dashContent, currentUser va h.k. runtime'da ishlatiladi. */
// ===== Agro-Store (Dori & O'g'itlar): «TEZ KUNDA» — mock katalog (GET /agro-store?mode=crop|livestock) =====
let agroMode = 'crop';
function agroLang() { let l = 'uz'; try { l = localStorage.getItem('agrargo_lang') || 'uz'; } catch (e) {} return (l === 'ru' || l === 'en') ? l : 'uz'; }
const AGRO_ICONS = { FERTILIZER: 'fa-seedling', PESTICIDE: 'fa-spray-can-sparkles', SEED_CARE: 'fa-leaf', FEED: 'fa-wheat-awn', SILAGE: 'fa-warehouse', VITAMIN: 'fa-capsules', BRIQUETTE: 'fa-cube' };
function agroMoney(n) { return Math.round(Number(n)).toLocaleString('ru-RU').replace(/[\u00a0\u202f]/g, ' '); }
let agroView = 'carousel'; // 'carousel' (Glassy Carousel) yoki 'catalog' (oddiy katalog)
function agroCard(p, lang, noImage) {
    const card = el('article', 'ag-card'); card.dataset.agro = p.id;
    if (!noImage) {
        const img = el('div', 'ag-img'); img.dataset.soon = T('TEZ KUNDA'); img.setAttribute('role', 'img'); img.setAttribute('aria-label', p.name[lang]);
        if (p.imageUrl) { const im = el('img', 'ag-photo'); im.src = productPhotoUrl(p.imageUrl); im.alt = p.name[lang]; im.loading = 'lazy'; img.appendChild(im); }
        else img.appendChild(el('i', 'fa-solid ' + (AGRO_ICONS[p.category] || 'fa-box')));
        card.appendChild(img);
    }
    const body = el('div', 'ag-body');
    body.appendChild(el('h4', '', p.name[lang]));
    if (p.supplier) body.appendChild(el('p', 'ag-supplier', p.supplier.orgName));
    body.appendChild(el('p', 'ag-desc', p.description[lang]));
    const use = el('div', 'ag-usage'); use.appendChild(el('b', '', "Ishlatish bo'yicha qo'llanma"));
    use.appendChild(el('span', '', p.usage[lang])); body.appendChild(use);
    const price = el('div', 'ag-price'); price.appendChild(el('small', '', 'Narxi'));
    const pv = el('strong', '', agroMoney(p.price) + ' '); pv.appendChild(el('small', '', p.unit === 'litr' ? "so'm/litr" : "so'm/kg")); price.appendChild(pv); body.appendChild(price);
    const ship = el('div', 'ag-ship'); ship.appendChild(el('span', '', 'Shahar ichida yetkazish'));
    const sv = el('b', '', p.cityDeliveryFee == null ? '—' : agroMoney(p.cityDeliveryFee) + ' '); if (p.cityDeliveryFee != null) sv.appendChild(el('span', '', "so'm")); ship.appendChild(sv); body.appendChild(ship);
    if (p.partialFreight) {
        const pf = el('div', 'ag-partial'); pf.dataset.partial = '1';
        const b = el('b', ''); b.appendChild(el('i', 'fa-solid fa-boxes-stacked')); b.appendChild(el('span', '', 'PARTIAL FREIGHT (Qisman yuklash)')); pf.appendChild(b);
        pf.appendChild(el('span', '', "Yuk tashuvchilar boshqa yuklar bilan birga partial (qisman) olib ketishi mumkin.")); body.appendChild(pf);
    }
    const ord = el('button', 'ag-order', 'Buyurtma berish (tez kunda)'); ord.type = 'button'; ord.disabled = true; body.appendChild(ord);
    card.appendChild(body);
    return card;
}
async function renderAgroStore(user) {
    const rid = ++dashRenderId;
    const lang = agroLang();
    const head = el('div', 'space-y-4');
    head.appendChild(sectionTitle("Agro-Store (Dori & O'g'itlar)", "Dori, o'g'it va chorva ozuqalarini fermer narxida sotib oling — platforma yuk tashuvchilari yetkazadi."));
    const banner = el('div', 'ag-banner'); banner.id = 'ag-banner'; banner.appendChild(el('i', 'fa-solid fa-hourglass-half'));
    const bt = el('div'); const tag = el('span', 'ag-soon'); tag.appendChild(el('i', 'fa-solid fa-clock')); tag.appendChild(el('span', '', 'TEZ KUNDA')); bt.appendChild(tag);
    bt.appendChild(el('p', '', "Bu bo'lim tez orada ishga tushadi. Hozircha ko'rgazma uchun namunaviy ma'lumotlar ko'rsatilmoqda.")); banner.appendChild(bt); head.appendChild(banner);
    const sw = el('div', 'ag-switch'); sw.id = 'ag-switch'; sw.setAttribute('role', 'group');
    [['crop', 'fa-seedling', 'Ekin dorilari va O\'g\'itlar'], ['livestock', 'fa-cow', 'Chorvachilik Mahsulotlari']].forEach(function (m) {
        const b = el('button'); b.type = 'button'; b.dataset.mode = m[0]; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(agroMode === m[0]));
        b.appendChild(el('i', 'fa-solid ' + m[1])); b.appendChild(el('span', '', m[2]));
        b.addEventListener('click', function () { if (agroMode !== m[0]) { agroMode = m[0]; renderAgroStore(user); } });
        sw.appendChild(b);
    });
    const vt = el('div', 'ag-viewtoggle'); vt.id = 'ag-view';
    [['carousel', 'fa-layer-group', 'Karusel'], ['catalog', 'fa-table-cells-large', 'Katalog']].forEach(function (v) {
        const b = el('button'); b.type = 'button'; b.dataset.view = v[0]; b.setAttribute('aria-pressed', String(agroView === v[0]));
        b.appendChild(el('i', 'fa-solid ' + v[1] + ' mr-1.5')); b.appendChild(el('span', '', v[2]));
        b.addEventListener('click', function () { if (agroView !== v[0]) { agroView = v[0]; renderAgroStore(user); } });
        vt.appendChild(b);
    });
    const ctl = el('div', 'flex flex-wrap items-center gap-3'); ctl.appendChild(sw); ctl.appendChild(vt); head.appendChild(ctl);
    dashContent.replaceChildren(head, skeleton('list'));
    let data;
    try { data = await authed('GET', '/agro-store?mode=' + agroMode); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(head, dashMessage('fa-triangle-exclamation text-rose-400', "Katalogni yuklab bo'lmadi.", function () { renderAgroStore(user); }));
    }
    if (rid !== dashRenderId) return;
    const nodes = [head];
    if (agroView === 'carousel' && data.products.length) {
        const car = gcMount(data.products.map(function (p) {
            return gcSlide({ photo: p.imageUrl, icon: AGRO_ICONS[p.category] || 'fa-box', title: p.name[lang], chip: T('TEZ KUNDA'),
                price: agroMoney(p.price) + ' ' + T("so'm") + '/' + T(p.unit), qty: p.stockQty != null ? agroMoney(p.stockQty) + ' ' + T(p.unit) : '—',
                loc: p.supplier ? p.supplier.orgName : 'AgrarGo Agro-Store', pin: { text: p.source === 'SUPPLIER' ? T('Tasdiqlangan sotuvchi') : T("Namuna ma'lumot"), tone: p.source === 'SUPPLIER' ? 'ok' : '' }, quick: 'Batafsil', detail: agroCard(p, lang, true) });
        }), 'Agro-Store karuseli');
        const holder = el('div'); holder.id = 'ag-carousel'; if (car) holder.appendChild(car); nodes.push(holder);
    } else {
        const grid = el('div', 'ag-grid'); grid.id = 'ag-grid'; grid.dataset.mode = data.mode;
        data.products.forEach(function (p) { grid.appendChild(agroCard(p, lang)); });
        nodes.push(grid);
    }
    if (data.mode === 'livestock' && data.posts.length) {
        nodes.push(sectionTitle('Chorvador fermerlar postlari', "Hamkasblar e'lon va savollari (namuna)"));
        const posts = el('div', 'ag-posts'); posts.id = 'ag-posts';
        data.posts.forEach(function (x) {
            const c = el('div', 'ag-post'); c.appendChild(el('b', '', x.author)); c.appendChild(el('p', '', x.text[lang]));
            c.appendChild(el('small', '', x.region[lang] + ' · ♥ ' + x.likes)); posts.appendChild(c);
        });
        nodes.push(posts);
    }
    dashContent.replaceChildren.apply(dashContent, nodes);
}

function renderDashPrices(user) {
    dashRenderId++;
    priceState.q = '';
    priceState.items = [];
    const nodes = [];
    const head = el('div', 'flex flex-wrap items-end justify-between gap-4');
    head.appendChild(sectionTitle('Bozor narxlari', "Toshkent, Samarqand va Jizzax bozorlaridagi bugungi narxlar"));
    if (PRICE_STAFF.indexOf(user.role) !== -1) {
        const add = actionBtn('fa-plus', 'Yangi narx kiritish', true, openPriceModal);
        add.id = 'pr-add';
        head.appendChild(add);
    }
    nodes.push(head);
    const sw = el('div', 'pr-search');
    sw.appendChild(el('i', 'fa-solid fa-magnifying-glass'));
    const input = el('input');
    input.type = 'search'; input.id = 'pr-search'; input.maxLength = 80; input.autocomplete = 'off';
    input.placeholder = "Bozor yoki mahsulot nomi bo'yicha qidiring...";
    input.setAttribute('aria-label', 'Qidiruv');
    input.addEventListener('input', function () {
        clearTimeout(priceState.timer);
        priceState.timer = setTimeout(function () { priceState.q = input.value.trim(); loadPrices(); }, 250);
    });
    sw.appendChild(input);
    nodes.push(sw);
    const count = el('div', 'text-sm font-semibold text-slate-300');
    count.id = 'pr-count';
    nodes.push(count);
    const res = el('div');
    res.id = 'pr-results';
    nodes.push(res);
    dashContent.replaceChildren.apply(dashContent, nodes);
    startPricesBg();
    loadPrices();
}

// ----- Yangi narx kiritish oynasi -----
async function openPriceModal() {
    hideAuthAlert(priceAlert);
    priceForm.reset();
    resetPriceDrop();
    const dl = document.getElementById('pr-product-list');
    dl.replaceChildren.apply(dl, Array.from(new Set(priceState.items.map(function (p) { return p.productName; }))).map(function (n) { const o = el('option'); o.value = n; return o; }));
    priceModal.classList.add('open');
    syncScrollLock();
    if (!priceState.markets) {
        try { priceState.markets = await authed('GET', '/market-prices/markets'); } catch (err) { return showAuthAlert(err.messages || ["Bozorlar ro'yxatini yuklab bo'lmadi."], 'error', priceAlert); }
    }
    const sel = document.getElementById('pr-market');
    if (sel.options.length < 2) {
        priceState.markets.forEach(function (g) {
            const og = el('optgroup');
            og.label = g.region;
            g.markets.forEach(function (m) { const o = el('option', '', m); o.value = m; og.appendChild(o); });
            sel.appendChild(og);
        });
    }
}
function closePriceModal() {
    priceModal.classList.remove('open');
    syncScrollLock();
}
function resetPriceDrop() {
    const d = document.getElementById('pr-drop');
    d.querySelectorAll('img').forEach(function (i) { i.remove(); });
    d.firstElementChild.classList.remove('hidden');
    document.getElementById('pr-drop-text').textContent = T('Rasm tanlang yoki shu yerga tashlang (JPG, PNG, WEBP, 3 MB gacha)');
}
function showPriceFile(file) {
    const d = document.getElementById('pr-drop');
    resetPriceDrop();
    if (!file) return;
    d.firstElementChild.classList.add('hidden');
    const im = el('img'); im.alt = '';
    im.src = URL.createObjectURL(file);
    im.addEventListener('load', function () { URL.revokeObjectURL(im.src); });
    d.insertBefore(im, d.firstElementChild);
    document.getElementById('pr-drop-text').textContent = file.name;
}
(function () {
    const input = document.getElementById('pr-file');
    const drop = document.getElementById('pr-drop');
    const check = function (f) {
        if (!f) return true;
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { showAuthAlert(['Faqat JPG, PNG yoki WEBP rasm yuklang.'], 'error', priceAlert); return false; }
        if (f.size > 3 * 1024 * 1024) { showAuthAlert(['Rasm hajmi 3 MB dan oshmasligi kerak.'], 'error', priceAlert); return false; }
        hideAuthAlert(priceAlert);
        return true;
    };
    input.addEventListener('change', function () {
        const f = input.files[0];
        if (!check(f)) { input.value = ''; return resetPriceDrop(); }
        showPriceFile(f);
    });
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('drag'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('drag'); }); });
    drop.addEventListener('drop', function (e) {
        const f = e.dataTransfer && e.dataTransfer.files[0];
        if (!f || !check(f)) return;
        try { const dt = new DataTransfer(); dt.items.add(f); input.files = dt.files; } catch (err) {}
        showPriceFile(f);
    });
})();
priceForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideAuthAlert(priceAlert);
    const market = document.getElementById('pr-market').value;
    const product = document.getElementById('pr-product').value.trim();
    const price = Number(document.getElementById('pr-price').value);
    const errors = [];
    if (!market) errors.push('Bozorni tanlang.');
    if (product.length < 2) errors.push('Mahsulot nomini kiriting.');
    if (!Number.isInteger(price) || price < 1) errors.push("Bugungi narxni butun son (so'm) ko'rinishida kiriting.");
    if (errors.length) return showAuthAlert(errors, 'error', priceAlert);
    const token = storageGet(TOKEN_KEY);
    if (!token) return handleSessionExpired(reopenDash);
    const fd = new FormData();
    fd.append('marketName', market); fd.append('productName', product); fd.append('priceToday', String(price));
    const file = document.getElementById('pr-file').files[0];
    if (file) fd.append('image', file);
    setLoading(priceForm, true);
    let res;
    try { res = await fetch(API_URL + '/market-prices', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd }); }
    catch (err) { setLoading(priceForm, false); return showAuthAlert(["Serverga ulanib bo'lmadi. Qayta urinib ko'ring."], 'error', priceAlert); }
    let data = null; try { data = await res.json(); } catch (err) {}
    setLoading(priceForm, false);
    if (res.status === 401) { closePriceModal(); return handleSessionExpired(reopenDash); }
    if (!res.ok) {
        const msg = res.status === 413 ? ['Rasm hajmi 3 MB dan oshmasligi kerak.'] : res.status === 403 ? ["Narx kiritish faqat administrator va dispetcher uchun."]
            : (data && data.message ? [].concat(data.message) : ["Narxni saqlab bo'lmadi."]);
        return showAuthAlert(msg, 'error', priceAlert);
    }
    closePriceModal();
    showSuccessCheck('Narx saqlandi!', data.productName + ': ' + formatNumber(data.priceYesterday) + ' → ' + formatNumber(data.priceToday), 'price');
    if (dashTab === 'prices') loadPrices();
});
