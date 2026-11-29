/* ===== Agro-Logistika Yangiliklari va rolga mos AI maslahat =====
 * Server: GET /news (ochiq; token bo'lsa roliga mos `aiInsight`, Admin/Dispetcherga `aiInsights`), POST/PATCH/DELETE /news (ADMIN, DISPATCHER).
 * Mehmonga ai_insight maydonlari serverdan UMUMAN kelmaydi: yopiq blokda faqat bezak chiziqlar ko'rsatiladi.
 * Bosh sahifa (#news) va kabinet bo'limi (LOCAL_TABS.news) shu faylda. Umumiy yordamchilar (el, authed, apiRequest, sectionTitle ...) app.js'dan.
 */

const NW_CATS = {
    ROADS: ['fa-road', "Yo'llar"],
    AGRO: ['fa-seedling', "Qishloq xo'jaligi"],
    MARKET: ['fa-chart-line', 'Bozorlar'],
    LOGISTICS: ['fa-truck-fast', 'Yuk tashish']
};
const NW_ROLE_NAMES = { FARMER: 'Fermer', DRIVER: 'Haydovchi', MARKET: 'Market', ADMIN: 'Admin' };
const NW_STAFF = ['ADMIN', 'DISPATCHER'];
const NW_REGIONS = ['Respublika', 'Toshkent', 'Toshkent viloyati', 'Samarqand', "Farg'ona", 'Andijon', 'Namangan', 'Buxoro', 'Navoiy', 'Jizzax', 'Sirdaryo', 'Qashqadaryo', 'Surxondaryo', 'Xorazm', "Qoraqalpog'iston"];

const nwState = { home: { items: [], cat: '', loaded: false, failed: false, fallback: false, retrying: false }, cab: { items: [], regions: [], cat: '', region: '', loaded: false, fallback: false } };
const NW_RETRY_DELAYS = [2500, 6000]; // Render cold start: 2 marta qayta urinish
const nwSleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
function nwFallbackItems() { return (window.NEWS_FALLBACK || []).map(function (n) { return Object.assign({}, n); }); }
/** Server uyg'onayotgan/vaqtincha javob bermayotgan bo'lsa: avtomatik 2 marta qayta urinadi; muvaffaqiyatsiz bo'lsa Error tashlaydi */
async function nwFetchNews(path, token, onAttemptFail) {
    let lastErr;
    for (let i = 0; i <= NW_RETRY_DELAYS.length; i++) {
        try { return await apiRequest('GET', path, undefined, token || undefined, { noQueue: true }); }
        catch (e) { lastErr = e; if (e && (e.status === 401 || e.status === 403)) throw e; if (onAttemptFail) onAttemptFail(i); if (i < NW_RETRY_DELAYS.length) await nwSleep(NW_RETRY_DELAYS[i]); }
    }
    throw lastErr;
}

function nwLang() { const l = (window.I18N && I18N.lang) || 'uz'; return l === 'ru' || l === 'en' ? l : 'uz'; }
function nwPick(obj, base) { const L = nwLang(); const k = base + L[0].toUpperCase() + L.slice(1); return obj[k] || obj[base + 'Uz'] || ''; }
function nwDate(iso) {
    const loc = nwLang() === 'ru' ? 'ru-RU' : nwLang() === 'en' ? 'en-GB' : 'uz-UZ';
    try { return new Date(iso).toLocaleDateString(loc, { day: 'numeric', month: 'short' }) + ', ' + new Date(iso).toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
}
function nwRegionLabel(r) { return T(r); }

/** AI blok (ochiq): faqat server bergan matn, joriy tilda */
function nwAiOpen(role, data) {
    const box = el('div', 'nw-ai open');
    box.dataset.role = role;
    const h = el('div', 'nw-ai-h');
    h.appendChild(el('span', '', T('✨ AI Maslahat ({0} uchun)', T(NW_ROLE_NAMES[role] || 'Admin'))));
    box.appendChild(h);
    box.appendChild(el('p', 'nw-ai-t', data[nwLang()] || data.uz || ''));
    return box;
}

/** AI blok (mehmon uchun yopiq): haqiqiy matn yo'q, faqat blur ostidagi bezak va kirish tugmasi */
function nwAiLocked() {
    const box = el('div', 'nw-ai locked');
    const bg = el('div', 'nw-lock-bg'); bg.setAttribute('aria-hidden', 'true');
    bg.appendChild(el('i')); bg.appendChild(el('i')); bg.appendChild(el('i')); bg.appendChild(el('i'));
    box.appendChild(bg);
    const fg = el('div', 'nw-lock-fg');
    const h = el('div', 'nw-lock-h'); h.appendChild(el('i', 'fa-solid fa-lock')); h.appendChild(el('span', '', T('✨ AI Agro-Tahlil va Maslahat')));
    fg.appendChild(h);
    fg.appendChild(el('p', 'nw-lock-p', T("Rolingizga mos AI ogohlantirish va yo'l tavsiyalarini ko'rish uchun tizimga kiring")));
    const b = el('button', 'nw-login'); b.type = 'button';
    b.appendChild(el('i', 'fa-solid fa-right-to-bracket')); b.appendChild(el('span', '', T("Kirish / Ro'yxatdan o'tish")));
    b.addEventListener('click', function () { if (typeof whModal !== 'undefined' && whModal.classList.contains('open')) closeWhModal(); openAuthModal('login'); });
    fg.appendChild(b);
    box.appendChild(fg);
    return box;
}

/** Zaxira (server javob bermagan) rejimida kirgan foydalanuvchiga: xulosa serverdan keladi */
function nwAiPending() {
    const box = el('div', 'nw-ai');
    box.appendChild(el('div', 'nw-ai-h', T('✨ AI Agro-Tahlil va Maslahat')));
    box.appendChild(el('p', 'nw-ai-t', T("AI maslahat server bilan aloqa tiklangach ko'rinadi")));
    return box;
}
function nwSafeUrl(u) { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch (e) { return null; } }

/** AI bloklari: kirgan foydalanuvchiga roliga mos matn, mehmonga yopiq blok, zaxira rejimida «kutilmoqda» */
function nwAiBlocks(n, opts) {
    if (n.aiInsight && n.aiInsight.role) return [nwAiOpen(n.aiInsight.role, n.aiInsight)];
    if (n.aiInsights) return ['farmer', 'driver', 'market'].map(function (r) { return nwAiOpen(r.toUpperCase(), n.aiInsights[r]); });
    if (!opts.authed) return [nwAiLocked()];
    if (n.fallback) return [nwAiPending()];
    return [];
}
function nwSourceNode(n) {
    if (!n.sourceName) return null;
    const su = n.sourceUrl && nwSafeUrl(n.sourceUrl);
    const src = el('div', 'nw-src'); src.appendChild(el('i', 'fa-solid fa-link'));
    if (su) { const a = el('a', '', T('Manba: {0}', n.sourceName)); a.href = su; a.target = '_blank'; a.rel = 'noopener noreferrer nofollow'; src.appendChild(a); }
    else src.appendChild(el('span', '', T('Manba: {0}', n.sourceName)));
    return src;
}
function nwMeta(n) {
    const meta = el('div', 'nw-meta');
    const c = NW_CATS[n.category] || NW_CATS.AGRO;
    const cat = el('span', 'nw-cat'); cat.dataset.c = n.category; cat.appendChild(el('i', 'fa-solid ' + c[0])); cat.appendChild(el('span', '', T(c[1]))); meta.appendChild(cat);
    const reg = el('span', 'nw-reg'); reg.appendChild(el('i', 'fa-solid fa-location-dot')); reg.appendChild(el('span', '', nwRegionLabel(n.region))); meta.appendChild(reg);
    if (n.isActive === false) meta.appendChild(el('span', 'nw-off', T('Yashirin')));
    meta.appendChild(el('span', 'nw-time', nwDate(n.publishedAt)));
    return meta;
}

/** Mehmon uchun kirish eshigi: ro'yxatdan o'tmagan foydalanuvchi to'liq yangiliklarni ko'ra olmaydi — Kirish/Ro'yxatdan o'tish oynasi ochiladi */
const NW_LOGIN_MSG = "To'liq yangiliklar va AI tahlillarni ko'rish uchun tizimga kiring yoki ro'yxatdan o'ting";
function nwRequireLogin(after) {
    if (nwAuthed()) return true;
    afterLoginAction = after;
    openAuthModal('login');
    showAuthAlert(NW_LOGIN_MSG, 'info');
    return false;
}
/** «Barcha yangiliklarni ko'rish»: kirgan foydalanuvchiga to'liq bo'lim (filtrlar, qidiruv/hudud, rolga mos AI tahlil) */
function openAllNews() {
    if (!nwRequireLogin(openAllNews)) return;
    closeWhModal(); openDashboard('news');
}
/** «Batafsil» oynasi: to'liq matn, manba va rolga mos AI tahlil/tavsiyalar */
function nwDetailBody(n, opts) {
    const box = el('div', 'nw-wrap nw-detail space-y-3');
    box.appendChild(nwMeta(n));
    box.appendChild(el('h3', 'nw-d-title', nwPick(n, 'title')));
    box.appendChild(el('p', 'nw-d-sum', nwPick(n, 'summary')));
    const src = nwSourceNode(n); if (src) box.appendChild(src);
    nwAiBlocks(n, opts).forEach(function (b) { box.appendChild(b); });
    return box;
}
function nwOpenDetail(n, opts) {
    nwState.detail = { n: n, opts: opts };
    openWhModal(T(NW_CATS[n.category] ? NW_CATS[n.category][1] : 'Yangiliklar'), nwRegionLabel(n.region) + ' · ' + nwDate(n.publishedAt), nwDetailBody(n, opts), true);
}

function nwCard(n, opts) {
    opts = opts || {};
    const card = el('article', 'nw-card' + (opts.full ? '' : ' nw-compact')); card.dataset.id = n.id; card.dataset.cat = n.category;
    card.appendChild(nwMeta(n));
    card.appendChild(el('h3', 'nw-title', nwPick(n, 'title')));
    card.appendChild(el('p', 'nw-sum', nwPick(n, 'summary')));
    if (opts.full) {
        // Kabinet: to'liq AI xulosa va manba kartochka ostida
        nwAiBlocks(n, opts).forEach(function (b) { card.appendChild(b); });
        const src = nwSourceNode(n); if (src) card.appendChild(src);
    } else {
        // Bosh sahifa: ixcham kartochka; matn/AI tahlil faqat «Batafsil» oynasida
        const foot = el('div', 'nw-foot');
        const more = el('button', 'nw-more'); more.type = 'button';
        more.appendChild(el('span', '', T('Batafsil'))); more.appendChild(el('i', 'fa-solid fa-arrow-right'));
        more.addEventListener('click', function () { if (nwRequireLogin(function () { nwOpenDetail(n, { authed: true }); })) nwOpenDetail(n, opts); });
        foot.appendChild(more);
        const ai = el('span', 'nw-aitag'); ai.appendChild(el('i', 'fa-solid ' + (opts.authed ? 'fa-wand-magic-sparkles' : 'fa-lock'))); ai.appendChild(el('span', '', 'AI'));
        foot.appendChild(ai);
        card.appendChild(foot);
    }
    if (opts.staff) {
        const a = el('div', 'nw-actions');
        const tg = el('button', 'nw-mini', n.isActive === false ? T("Ko'rsatish") : T('Yashirish')); tg.type = 'button';
        tg.addEventListener('click', async function () { try { await authed('PATCH', '/news/' + n.id, { isActive: n.isActive === false }); showToast('✓'); nwLoadCab(true); } catch (e) { showToast((e.messages && e.messages[0]) || 'Xatolik'); } });
        const del = el('button', 'nw-mini', T("O'chirish")); del.type = 'button';
        del.addEventListener('click', async function () { if (!confirm(T("Yangilik o'chirilsinmi?"))) return; try { await authed('DELETE', '/news/' + n.id); nwLoadCab(true); } catch (e) { showToast((e.messages && e.messages[0]) || 'Xatolik'); } });
        a.appendChild(tg); a.appendChild(del); card.appendChild(a);
    }
    return card;
}

function nwChips(host, current, onPick, stateKey) {
    host.replaceChildren();
    [['', 'Barchasi'], ['ROADS', "Yo'llar"], ['AGRO', "Qishloq xo'jaligi"], ['MARKET', 'Bozorlar'], ['LOGISTICS', 'Yuk tashish']].forEach(function (x) {
        const b = el('button', 'nw-chip' + (current === x[0] ? ' on' : '')); b.type = 'button'; b.dataset.cat = x[0]; b.setAttribute('aria-pressed', String(current === x[0]));
        if (x[0]) b.appendChild(el('i', 'fa-solid ' + NW_CATS[x[0]][0]));
        b.appendChild(el('span', '', T(x[1])));
        b.addEventListener('click', function () { onPick(x[0]); });
        host.appendChild(b);
    });
}

function nwAuthed() { return !!currentUser(); }

/* ---------- Bosh sahifa ---------- */
function nwRenderHome() {
    const grid = document.getElementById('news-grid'), chips = document.getElementById('news-filters');
    if (!grid || !chips) return;
    const st = nwState.home, user = currentUser();
    chips.replaceChildren(); // bosh sahifada filtr yo'q: faqat TOP-3; filtrlar to'liq bo'limda
    if (!st.loaded) { grid.replaceChildren(el('div', 'nw-skel'), el('div', 'nw-skel'), el('div', 'nw-skel')); return; }
    const items = st.items;
    if (!items.length) { grid.replaceChildren(el('div', 'nw-empty', T('Hozircha yangiliklar yo\'q'))); return; }
    const cards = items.slice(0, 3).map(function (n) { return nwCard(n, { authed: !!user }); });
    if (st.fallback) { const note = el('div', 'nw-note'); note.id = 'news-note'; note.appendChild(el('i', 'fa-solid ' + (st.retrying ? 'fa-spinner fa-spin' : 'fa-circle-info'))); note.appendChild(el('span', '', T(st.retrying ? "Server uyg'onmoqda, yangiliklar qayta yuklanmoqda..." : "Server vaqtincha javob bermayapti — zaxira yangiliklar ko'rsatilmoqda"))); cards.unshift(note); }
    grid.replaceChildren.apply(grid, cards);
}
async function nwLoadHome() {
    const st = nwState.home;
    try {
        const r = await nwFetchNews('/news?limit=12', storageGet(TOKEN_KEY), function () {
            // birinchi muvaffaqiyatsizlikdayoq bo'sh qoldirmay, zaxira yangiliklarni ko'rsatamiz; qayta urinish fonda davom etadi
            if (!st.items.length || !st.loaded) { st.items = nwFallbackItems(); st.fallback = true; st.retrying = true; st.loaded = true; nwRenderHome(); }
        });
        st.items = r.items || []; st.fallback = false; st.failed = false; st.retrying = false;
        if (!st.items.length) { st.items = nwFallbackItems(); st.fallback = true; } // baza bo'sh bo'lsa ham bo'sh ko'rinmasin
    } catch (e) {
        st.failed = true; st.retrying = false;
        if (!st.items.length || !st.fallback) { st.items = nwFallbackItems(); st.fallback = true; }
    }
    st.loaded = true; nwRenderHome();
    if (st.fallback) { clearTimeout(nwState.retryTimer); nwState.retryTimer = setTimeout(nwLoadHome, 60000); } // zaxira rejimida har daqiqada qayta urinadi
}

/* ---------- Kabinet: «Yangiliklar va AI Tahlil» ---------- */
async function nwLoadCab(force) {
    const st = nwState.cab, host = document.getElementById('nw-cab-list');
    if (!host) return;
    if (force || !st.loaded) host.replaceChildren(el('div', 'nw-skel'), el('div', 'nw-skel'));
    try {
        const qs = ['limit=50'].concat(st.cat ? ['category=' + st.cat] : [], st.region ? ['region=' + encodeURIComponent(st.region)] : [], NW_STAFF.indexOf(currentUser().role) !== -1 ? ['includeInactive=true'] : []).join('&');
        const r = await nwFetchNews('/news?' + qs, storageGet(TOKEN_KEY));
        st.items = r.items || []; st.regions = r.regions || []; st.fallback = false;
        if (!st.items.length && !st.cat && !st.region) { st.items = nwFallbackItems(); st.fallback = true; }
    } catch (e) {
        if (e && e.status === 401) return; // sessiya tugagan: authed() boshqaradi
        st.fallback = true;
        st.items = nwFallbackItems().filter(function (n) { return (!st.cat || n.category === st.cat) && (!st.region || n.region === st.region); });
    }
    st.loaded = true; nwRenderCab();
}
function nwRenderCab() {
    const host = document.getElementById('nw-cab-list'), chips = document.getElementById('nw-cab-chips'), sel = document.getElementById('nw-cab-region');
    if (!host || !chips) return;
    const st = nwState.cab, user = currentUser();
    nwChips(chips, st.cat, function (c) { st.cat = c; nwLoadCab(true); });
    if (sel) {
        const regs = Array.from(new Set(NW_REGIONS.concat(st.regions)));
        sel.replaceChildren(Object.assign(el('option', '', T('Barcha hududlar')), { value: '' }));
        regs.forEach(function (r) { sel.appendChild(Object.assign(el('option', '', nwRegionLabel(r)), { value: r })); });
        sel.value = st.region;
    }
    const cabNote = st.fallback ? el('div', 'nw-note') : null;
    if (cabNote) { cabNote.appendChild(el('i', 'fa-solid fa-circle-info')); cabNote.appendChild(el('span', '', T("Server vaqtincha javob bermayapti — zaxira yangiliklar ko'rsatilmoqda"))); }
    if (!st.items.length) { host.replaceChildren(el('div', 'nw-empty', T(st.cat || st.region ? "Bu filtr bo'yicha yangilik topilmadi" : "Hozircha yangiliklar yo'q"))); return; }
    const cards = st.items.map(function (n) { return nwCard(n, { full: true, authed: true, staff: !st.fallback && NW_STAFF.indexOf(user.role) !== -1 }); });
    if (cabNote) cards.unshift(cabNote);
    host.replaceChildren.apply(host, cards);
}
function nwAdminForm() {
    const f = el('form', 'nw-form'); f.id = 'nw-form'; f.noValidate = true;
    f.appendChild(el('h4', 'font-extrabold', T('Yangilik qo\'shish')));
    const t = el('input', 'auth-input'); t.id = 'nw-f-title'; t.maxLength = 200; t.placeholder = T("Sarlavha (o'zbekcha)");
    const s = el('textarea', 'auth-input'); s.id = 'nw-f-sum'; s.rows = 3; s.maxLength = 1500; s.placeholder = T("Qisqa matn (o'zbekcha)");
    const row = el('div', 'nw-bar');
    const cat = el('select', 'nw-sel'); cat.id = 'nw-f-cat'; Object.keys(NW_CATS).forEach(function (k) { cat.appendChild(Object.assign(el('option', '', T(NW_CATS[k][1])), { value: k })); });
    const reg = el('select', 'nw-sel'); reg.id = 'nw-f-reg'; NW_REGIONS.forEach(function (r) { reg.appendChild(Object.assign(el('option', '', nwRegionLabel(r)), { value: r })); });
    row.appendChild(cat); row.appendChild(reg);
    const b = el('button', 'nw-login'); b.type = 'submit'; b.id = 'nw-f-save'; b.appendChild(el('i', 'fa-solid fa-wand-magic-sparkles')); b.appendChild(el('span', '', T('Saqlash va AI xulosa yaratish')));
    const msg = el('p', 'text-sm font-semibold'); msg.id = 'nw-f-msg';
    f.appendChild(t); f.appendChild(s); f.appendChild(row); f.appendChild(b); f.appendChild(msg);
    f.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (t.value.trim().length < 5 || s.value.trim().length < 10) { msg.textContent = T('Sarlavha va qisqa matnni to\'ldiring'); return; }
        b.disabled = true;
        try {
            await authed('POST', '/news', { titleUz: t.value.trim(), summaryUz: s.value.trim(), category: cat.value, region: reg.value });
            msg.textContent = T("Yangilik qo'shildi, AI xulosalar avtomatik yaratildi."); t.value = ''; s.value = ''; nwState.home.loaded = false; nwLoadHome(); nwLoadCab(true);
        } catch (err) { msg.textContent = (err.messages && err.messages[0]) || 'Xatolik'; }
        b.disabled = false;
    });
    return f;
}
function renderNewsTab(user) {
    dashRenderId++;
    const st = nwState.cab; st.cat = ''; st.region = ''; st.loaded = false;
    const nodes = [sectionTitle(T('Yangiliklar va AI Tahlil'), T("Hudud va kategoriya bo'yicha yangiliklar, ostida esa rolingizga mos to'liq AI xulosa"))];
    const wrap = el('div', 'nw-wrap space-y-4');
    const bar = el('div', 'nw-bar');
    const sel = el('select', 'nw-sel'); sel.id = 'nw-cab-region'; sel.setAttribute('aria-label', T('Hudud'));
    sel.addEventListener('change', function () { st.region = sel.value; nwLoadCab(true); });
    bar.appendChild(sel);
    const chips = el('div', 'nw-filters'); chips.id = 'nw-cab-chips'; chips.style.margin = '0';
    bar.appendChild(chips);
    wrap.appendChild(bar);
    if (NW_STAFF.indexOf(user.role) !== -1) {
        const rb = el('button', 'nw-login'); rb.type = 'button'; rb.id = 'nw-refresh';
        rb.appendChild(el('i', 'fa-solid fa-rotate')); rb.appendChild(el('span', '', T('Yangiliklarni hozir yangilash')));
        const rm = el('span', 'text-sm font-semibold'); rm.id = 'nw-refresh-msg';
        rb.addEventListener('click', async function () {
            rb.disabled = true; rm.textContent = T('RSS tasmalari o\'qilmoqda...');
            try {
                const r = await authed('POST', '/news/refresh');
                rm.textContent = r.running ? T('Yangilash allaqachon davom etmoqda') : T('{0} ta yangi yangilik qo\'shildi', r.created) + (r.failedFeeds && r.failedFeeds.length ? ' · ' + T('Ochilmagan manbalar: {0}', r.failedFeeds.join(', ')) : '');
                nwState.home.loaded = false; nwLoadHome(); nwLoadCab(true);
            } catch (err) { rm.textContent = (err.messages && err.messages[0]) || 'Xatolik'; }
            rb.disabled = false;
        });
        const rrow = el('div', 'nw-bar'); rrow.appendChild(rb); rrow.appendChild(rm); wrap.appendChild(rrow);
        wrap.appendChild(nwAdminForm());
    }
    const list = el('div', 'nw-grid'); list.id = 'nw-cab-list'; wrap.appendChild(list);
    nodes.push(wrap);
    dashContent.replaceChildren.apply(dashContent, nodes);
    nwRenderCab_init();
}
function nwRenderCab_init() { nwRenderCab(); nwLoadCab(true); }

Object.assign(LOCAL_TABS, { news: renderNewsTab });

// Til o'zgarganda keshdagi ma'lumotdan qayta chiziladi; kirish/chiqishda mehmon/rol ko'rinishi qayta yuklanadi
document.addEventListener('i18n:change', function () { nwRefreshDetail(); nwRenderHome(); if (document.getElementById('nw-cab-list')) nwRenderCab(); });
document.addEventListener('auth:change', function () { nwState.detail = null; nwState.home.loaded = false; nwRenderHome(); nwLoadHome(); });
const nwAllBtn = document.getElementById('news-all');
if (nwAllBtn) nwAllBtn.addEventListener('click', openAllNews);
nwRenderHome();
nwLoadHome();
setInterval(function () { if (!document.hidden) nwLoadHome(); }, 300000);

/** Til o'zgarganda ochiq turgan «Batafsil» oynasi matni ham yangilanadi */
function nwRefreshDetail() {
    const d = nwState.detail;
    if (!d || typeof whModal === 'undefined' || !whModal.classList.contains('open')) { nwState.detail = null; return; }
    document.getElementById('wh-title').textContent = T(NW_CATS[d.n.category] ? NW_CATS[d.n.category][1] : 'Yangiliklar');
    document.getElementById('wh-sub').textContent = nwRegionLabel(d.n.region) + ' · ' + nwDate(d.n.publishedAt);
    document.getElementById('wh-body').replaceChildren(nwDetailBody(d.n, d.opts));
}
