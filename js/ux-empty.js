/* ===== UX: bo'sh holatlar, diagrammalar, 404, onboarding =====
 * js/app.js'dan ajratilgan (2-bosqich). app.js'dan keyin yuklanadi; global nomlar o'zgarmagan. */
// ===== UX: bo'sh holatlar, diagrammalar, 404 va onboarding =====

// ----- Bo'sh holatlar: qora-emerald illyustratsiyalar (SVG) -----
const EMPTY_DEFS = '<defs><linearGradient id="ea-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6ee7b7"/><stop offset="1" stop-color="#059669"/></linearGradient>'
    + '<radialGradient id="ea-glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#10B981" stop-opacity=".35"/><stop offset="1" stop-color="#10B981" stop-opacity="0"/></radialGradient></defs>'
    + '<circle class="pulse" cx="110" cy="80" r="70" fill="url(#ea-glow)"/><ellipse cx="110" cy="152" rx="72" ry="8" fill="rgba(16,185,129,.18)"/>';
const GLASS = 'fill="rgba(255,255,255,.07)" stroke="rgba(255,255,255,.22)" stroke-width="1.5"';
const GLASS_ROUND = [GLASS, 'stroke-linejoin="round"'].join(' ');
const EMPTY_ART = {
    listings: '<rect x="58" y="90" width="104" height="58" rx="11" ' + GLASS + '/><path d="M58 110h104M58 129h104" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/>'
        + '<path d="M110 90V58" stroke="url(#ea-g)" stroke-width="4" stroke-linecap="round"/><path d="M110 72c-24-2-32-17-32-28 19 0 32 9 32 28z" fill="url(#ea-g)"/><path d="M110 62c21 0 32-15 32-26-19 0-32 9-32 26z" fill="url(#ea-g)" opacity=".8"/>'
        + '<circle cx="164" cy="64" r="15" fill="url(#ea-g)"/><path d="M164 56v16M156 64h16" stroke="#022c22" stroke-width="3.2" stroke-linecap="round"/>',
    shipments: '<rect x="36" y="72" width="82" height="52" rx="9" ' + GLASS + '/><path d="M118 86h28l17 19v19h-45z" fill="url(#ea-g)"/><path d="M126 91h16l11 13h-27z" fill="#022c22" opacity=".5"/>'
        + '<circle cx="66" cy="128" r="12" fill="#0f172a" stroke="#34d399" stroke-width="3"/><circle cx="66" cy="128" r="3.5" fill="#34d399"/><circle cx="143" cy="128" r="12" fill="#0f172a" stroke="#34d399" stroke-width="3"/><circle cx="143" cy="128" r="3.5" fill="#34d399"/>'
        + '<path d="M24 146h172" stroke="rgba(148,163,184,.4)" stroke-width="2.5" stroke-dasharray="10 8" stroke-linecap="round"/><path d="M178 52c-10 0-17 7-17 16 0 12 17 26 17 26s17-14 17-26c0-9-7-16-17-16z" fill="url(#ea-g)"/><circle cx="178" cy="68" r="6" fill="#022c22"/>',
    payments: '<rect x="48" y="66" width="112" height="76" rx="15" ' + GLASS + '/><path d="M48 86h112" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/><rect x="124" y="98" width="46" height="26" rx="9" fill="rgba(16,185,129,.2)" stroke="#34d399" stroke-width="2"/><circle cx="138" cy="111" r="4.5" fill="#34d399"/>'
        + '<circle cx="150" cy="56" r="22" fill="url(#ea-g)"/><circle cx="150" cy="56" r="15" fill="none" stroke="#022c22" stroke-width="2.5" opacity=".6"/><path d="M141 56l7 7 12-13" stroke="#022c22" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    warehouse: '<path d="M38 88L110 48l72 40v58H38z" ' + GLASS_ROUND + '/><path d="M38 88L110 48l72 40" fill="none" stroke="url(#ea-g)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<rect x="84" y="102" width="52" height="44" rx="5" fill="rgba(16,185,129,.16)" stroke="#34d399" stroke-width="2"/><path d="M84 116h52M84 130h52" stroke="#34d399" stroke-width="1.6" opacity=".7"/>'
        + '<rect x="148" y="124" width="22" height="22" rx="4" fill="url(#ea-g)" opacity=".9"/><rect x="50" y="128" width="22" height="18" rx="4" fill="url(#ea-g)" opacity=".7"/>',
    bookings: '<rect x="68" y="42" width="84" height="106" rx="13" ' + GLASS + '/><rect x="94" y="33" width="32" height="18" rx="7" fill="url(#ea-g)"/>'
        + '<path d="M82 74l6 6 10-11M82 100l6 6 10-11M82 126l6 6 10-11" fill="none" stroke="#34d399" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'
        + '<path d="M106 76h34M106 102h34M106 128h24" stroke="rgba(255,255,255,.3)" stroke-width="4" stroke-linecap="round"/>',
    search: '<circle cx="100" cy="76" r="34" ' + GLASS + '/><circle cx="100" cy="76" r="34" fill="none" stroke="url(#ea-g)" stroke-width="8"/><path d="M126 102l34 34" stroke="url(#ea-g)" stroke-width="11" stroke-linecap="round"/>'
        + '<path d="M86 70c4-8 14-10 22-5" stroke="rgba(255,255,255,.4)" stroke-width="3.5" stroke-linecap="round" fill="none"/>'
};
function emptyArt(kind) {
    const svg = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 165" class="empty-art" aria-hidden="true" focusable="false">' + EMPTY_DEFS + (EMPTY_ART[kind] || EMPTY_ART.search) + '</svg>', 'image/svg+xml').documentElement;
    return document.importNode(svg, true);
}
// o: { art, title, text, cta: { label, icon, fn }, secondary: { label, icon, fn }, compact }
function emptyState(o) {
    const box = el('div', ['empty-state glass rounded-3xl border border-white/10 text-center px-6 space-y-5', o.compact ? 'empty-compact py-9' : 'py-14'].join(' '));
    box.appendChild(emptyArt(o.art));
    const txt = el('div', 'relative space-y-2 max-w-md mx-auto');
    txt.appendChild(el('h3', 'text-xl sm:text-2xl font-extrabold text-white', o.title));
    if (o.text) txt.appendChild(el('p', 'text-sm text-slate-400 leading-relaxed', o.text));
    box.appendChild(txt);
    if (o.cta || o.secondary) {
        const row = el('div', 'relative flex flex-wrap items-center justify-center gap-3 pt-1');
        if (o.cta) {
            const b = el('button', 'cta-big');
            b.type = 'button';
            b.appendChild(el('i', 'fa-solid ' + (o.cta.icon || 'fa-plus')));
            b.appendChild(el('span', '', o.cta.label));
            b.addEventListener('click', o.cta.fn);
            row.appendChild(b);
        }
        if (o.secondary) {
            const s2 = el('button', 'cta-ghost');
            s2.type = 'button';
            s2.appendChild(el('i', 'fa-solid ' + (o.secondary.icon || 'fa-arrow-right')));
            s2.appendChild(el('span', '', o.secondary.label));
            s2.addEventListener('click', o.secondary.fn);
            row.appendChild(s2);
        }
        box.appendChild(row);
    }
    return box;
}
const goCatalog = function () { closeDashboard(); scrollToMarket(); };

// ----- Jonli raqamlar (statistika) -----
function countUp(node, value) {
    const m = /^(\D*?)(\d[\d\s  ]*(?:[.,]\d+)?)(.*)$/.exec(String(value));
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!m || reduce) { node.textContent = value; return; }
    const target = parseFloat(m[2].replace(/[\s  ]/g, '').replace(',', '.'));
    if (!isFinite(target) || target === 0 || target > 1e13) { node.textContent = value; return; }
    node.textContent = '';
    const pre = document.createTextNode(m[1]);
    const num = el('span', 'stat-num', formatNumber(0));
    const post = document.createTextNode(m[3]);
    node.append(pre, num, post);
    const t0 = performance.now(), dur = 900;
    const frac = /[.,]\d+$/.test(m[2]);
    const step = function (now) {
        if (!node.isConnected && now - t0 > 50) { return; }
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        num.textContent = formatNumber(frac ? target * e : Math.round(target * e));
        if (k < 1) requestAnimationFrame(step);
        else node.textContent = value; // oxirida aniq asl matn
    };
    requestAnimationFrame(step);
}

// ----- Diagrammalar (Chart.js, lazy) -----
let chartLibPromise = null;
// Diagramma ranglari mavzuga mos (qorong'i / yorug')
function chartTheme() {
    return currentTheme() === 'light'
        ? { text: '#4a6650', grid: 'rgba(20,80,40,.14)', tip: 'rgba(243,242,228,.97)', tipText: '#12301f', tipBorder: 'rgba(10,95,48,.45)', slice: 'rgba(243,242,228,.95)' }
        : { text: '#94a3b8', grid: 'rgba(255,255,255,.07)', tip: 'rgba(2,6,23,.94)', tipText: '#ffffff', tipBorder: 'rgba(16,185,129,.4)', slice: 'rgba(2,6,23,.9)' };
}
function applyChartTheme(C) {
    const t = chartTheme();
    C.defaults.color = t.text; C.defaults.borderColor = t.grid;
    C.defaults.plugins.tooltip.backgroundColor = t.tip; C.defaults.plugins.tooltip.titleColor = t.tipText; C.defaults.plugins.tooltip.bodyColor = t.tipText; C.defaults.plugins.tooltip.borderColor = t.tipBorder;
}
function loadChartLib() {
    if (window.Chart) return Promise.resolve(window.Chart);
    if (!chartLibPromise) chartLibPromise = loadScriptOnce('vendor/chart.umd.js').then(function () {
        const C = window.Chart;
        C.defaults.color = '#94a3b8';
        C.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
        C.defaults.font.weight = '600';
        C.defaults.borderColor = 'rgba(255,255,255,.07)';
        C.defaults.plugins.legend.labels.usePointStyle = true;
        C.defaults.plugins.legend.labels.boxWidth = 8;
        C.defaults.plugins.tooltip.backgroundColor = 'rgba(2,6,23,.94)';
        C.defaults.plugins.tooltip.borderColor = 'rgba(16,185,129,.4)';
        C.defaults.plugins.tooltip.borderWidth = 1;
        C.defaults.plugins.tooltip.padding = 12;
        C.defaults.plugins.tooltip.cornerRadius = 12;
        C.defaults.plugins.tooltip.titleColor = '#fff';
        return C;
    }).catch(function (e) { chartLibPromise = null; throw e; });
    return chartLibPromise;
}
let liveCharts = [];
function destroyCharts() { liveCharts.forEach(function (c) { try { c.destroy(); } catch (e) {} }); liveCharts = []; }
const CHART_COLORS = { emerald: '#10B981', teal: '#14b8a6', blue: '#3b82f6', amber: '#f59e0b', rose: '#f43f5e', purple: '#a855f7', slate: '#64748b', lime: '#84cc16' };
const chartLocale = function () { const l = (window.I18N && I18N.lang) || 'uz'; return l === 'ru' ? 'ru-RU' : l === 'en' ? 'en-US' : 'uz-UZ'; };
// Uzbek tilida brauzer oy nomini "M05" deb qaytaradi: o'zbekcha qisqa nomlar o'zimizda
const UZ_MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
const monthShort = function (d) { return ((window.I18N && I18N.lang) || 'uz') === 'uz' ? UZ_MONTHS[d.getMonth()] : d.toLocaleDateString(chartLocale(), { month: 'short' }); };
function recentMonths(n) {
    const out = [], now = new Date();
    for (let i = n - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        out.push({ key: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), label: monthShort(d) });
    }
    return out;
}
const monthKey = function (iso) { const d = new Date(iso); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
function barGradient(ctx, c1, c2) {
    const a = ctx.chart.chartArea;
    if (!a) return c1;
    const g = ctx.chart.ctx.createLinearGradient(0, a.bottom, 0, a.top);
    g.addColorStop(0, c2); g.addColorStop(1, c1);
    return g;
}
// build(Chart) -> konfiguratsiya; hasData=false bo'lsa diagramma o'rniga qisqa izoh
function chartCard(title, sub, hasData, build, opts) {
    opts = opts || {};
    const card = el('div', ['chart-card glass rounded-3xl border border-white/10 p-5', opts.cls || ''].join(' '));
    const head = el('div', 'space-y-0.5');
    head.appendChild(el('h3', 'font-extrabold text-white', title));
    if (sub) head.appendChild(el('p', 'text-xs text-slate-400', sub));
    card.appendChild(head);
    const box = el('div', 'chart-box' + (opts.tall ? ' tall' : ''));
    card.appendChild(box);
    if (hasData) {
        const bars = el('div', 'sk-bars absolute inset-0');
        bars.setAttribute('aria-hidden', 'true');
        [40, 68, 32, 82, 54, 92].forEach(function (h) { const b = sk(''); b.style.height = h + '%'; bars.appendChild(b); });
        box.appendChild(bars);
    }
    if (!hasData) {
        const e = el('div', 'chart-empty');
        e.appendChild(el('i', 'fa-solid fa-chart-simple text-2xl text-emerald-400/60'));
        e.appendChild(el('span', '', opts.emptyText || "Ma'lumot paydo bo'lishi bilan diagramma shu yerda ko'rinadi."));
        box.appendChild(e);
        return card;
    }
    const canvas = el('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', title);
    box.appendChild(canvas);
    loadChartLib().then(function (Chart) {
        setTimeout(function () {
            if (!canvas.isConnected) return;
            applyChartTheme(Chart);
            const cfg = build(Chart);
            cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false }, cfg.options || {});
            liveCharts.push(new Chart(canvas, cfg));
            const ph = box.querySelector('.sk-bars'); if (ph) ph.remove();
        }, 30);
    }).catch(function () {
        box.replaceChildren(el('div', 'chart-empty', "Diagrammani yuklab bo'lmadi."));
    });
    return card;
}
const moneyShort = function (v) {
    v = Number(v);
    if (Math.abs(v) >= 1e9) return (v / 1e9).toFixed(1).replace('.', ',') + ' mlrd';
    if (Math.abs(v) >= 1e6) return (v / 1e6).toFixed(1).replace('.', ',') + ' mln';
    if (Math.abs(v) >= 1e3) return Math.round(v / 1e3) + ' ming';
    return String(Math.round(v));
};
function barChartCard(title, sub, labels, datasets, opts) {
    opts = opts || {};
    const has = datasets.some(function (d) { return d.data.some(function (v) { return v > 0; }); });
    return chartCard(title, sub, has, function () {
        return {
            type: 'bar',
            data: { labels: labels, datasets: datasets.map(function (d, i) {
                const col = d.color || CHART_COLORS.emerald;
                return { label: T(d.label), data: d.data, borderRadius: 8, borderSkipped: false, maxBarThickness: 38,
                    backgroundColor: function (ctx) { return barGradient(ctx, col, col + '55'); }, hoverBackgroundColor: col };
            }) },
            options: {
                interaction: { mode: 'index', intersect: false },
                plugins: { legend: { display: datasets.length > 1 }, tooltip: { callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + (opts.fmt ? opts.fmt(c.parsed.y) : formatNumber(c.parsed.y)); } } } },
                scales: { x: { stacked: !!opts.stacked, grid: { display: false } }, y: { stacked: !!opts.stacked, beginAtZero: true, ticks: { callback: function (v) { return opts.axis ? opts.axis(v) : formatNumber(v); }, maxTicksLimit: 6 } } }
            }
        };
    }, opts);
}
// Doughnut: items = [[yorliq, qiymat, rang]]
function doughnutCard(title, sub, items, opts) {
    opts = opts || {};
    const shown = items.filter(function (x) { return x[1] > 0; });
    const total = shown.reduce(function (s, x) { return s + x[1]; }, 0);
    return chartCard(title, sub, shown.length > 0, function () {
        return {
            type: 'doughnut',
            data: { labels: shown.map(function (x) { return T(x[0]); }), datasets: [{ data: shown.map(function (x) { return x[1]; }), backgroundColor: shown.map(function (x) { return x[2]; }), borderColor: chartTheme().slice, borderWidth: 3, hoverOffset: 10 }] },
            options: {
                cutout: '66%',
                plugins: { legend: { position: 'bottom', labels: { padding: 14 } },
                    tooltip: { callbacks: { label: function (c) { return ' ' + c.label + ': ' + (opts.fmt ? opts.fmt(c.parsed) : formatNumber(c.parsed)) + ' (' + Math.round(c.parsed / total * 100) + '%)'; } } } }
            }
        };
    }, opts);
}
// Savdo/xarid oylik qatorlari (to'lovlardan): rol bo'yicha farmerAmount yoki amount
function monthlyFromPayments(list, statuses, dateField, pick) {
    const months = recentMonths(6), sums = {};
    list.forEach(function (p) {
        if (statuses.indexOf(p.status) === -1 || !p[dateField]) return;
        const k = monthKey(p[dateField]);
        sums[k] = (sums[k] || 0) + Number(pick(p));
    });
    return { labels: months.map(function (m) { return m.label; }), data: months.map(function (m) { return sums[m.key] || 0; }) };
}
const BOOKING_COLORS = [['Kutilmoqda', 'PENDING', CHART_COLORS.amber], ['Tasdiqlangan', 'APPROVED', CHART_COLORS.emerald], ['Rad etilgan', 'REJECTED', CHART_COLORS.rose], ['Bekor qilingan', 'CANCELLED', CHART_COLORS.slate]];
const bookingSlices = function (counter) { return BOOKING_COLORS.map(function (b) { return [b[0], counter(b[1]), b[2]]; }); };
const WH_ORDER_COLORS = [['Kutilmoqda', 'PENDING', CHART_COLORS.amber], ["Yig'ilmoqda", 'PICKING', CHART_COLORS.blue], ["Yig'ildi", 'PICKED', CHART_COLORS.purple], ["Yo'lda", 'DISPATCHED', CHART_COLORS.teal], ['Yetkazildi', 'DELIVERED', CHART_COLORS.emerald], ['Bekor qilindi', 'CANCELLED', CHART_COLORS.slate]];

// Fermer / market kabinetidagi diagrammalar bloki
async function buildRoleCharts(role, bookings) {
    const safe = function (p) { return p.catch(function (e) { if (e.status === 401) throw e; return null; }); };
    const wrap = el('div', 'grid grid-cols-1 lg:grid-cols-3 gap-4');
    const pays = (await safe(authed('GET', '/payments'))) || [];
    if (role === 'FARMER') {
        const items = (await safe(authed('GET', '/warehouse/items/mine?limit=50'))) || { items: [] };
        const mo = monthlyFromPayments(pays, ['RELEASED'], 'releasedAt', function (p) { return p.farmerAmount != null ? p.farmerAmount : p.amount; });
        wrap.appendChild(barChartCard('Oylik savdolar', "So'nggi 6 oy: hisobingizga o'tgan mablag'", mo.labels, [{ label: 'Savdo summasi', data: mo.data }], { fmt: money, axis: moneyShort, cls: 'lg:col-span-2', emptyText: "Birinchi savdo amalga oshgach oylik diagramma shu yerda ko'rinadi." }));
        wrap.appendChild(doughnutCard('Bronlar taqsimoti', 'Holat bo\'yicha', bookingSlices(function (st) { return bookings.filter(function (b) { return b.status === st; }).length; })));
        const zones = WH_ZONE_ORDER.map(function (z) { return [WH_ZONES[z].label, items.items.filter(function (it) { return it.zone === z && it.status !== 'REJECTED'; }).reduce(function (s, it) { return s + Number(it.weightKg || 0); }, 0), [CHART_COLORS.blue, CHART_COLORS.emerald, CHART_COLORS.amber, CHART_COLORS.purple][WH_ZONE_ORDER.indexOf(z)] || CHART_COLORS.teal]; });
        wrap.appendChild(doughnutCard('Ombor qoldiqlari', 'Zonalar bo\'yicha, kg', zones, { fmt: kg, cls: 'lg:col-span-3', emptyText: "Omborga yuk yuborganingizda qoldiqlar shu yerda ko'rinadi." }));
    } else {
        const orders = (await safe(authed('GET', '/warehouse/orders/mine'))) || [];
        const paid = monthlyFromPayments(pays, ['RELEASED'], 'releasedAt', function (p) { return p.amount; });
        const held = monthlyFromPayments(pays, ['HELD'], 'heldAt', function (p) { return p.amount; });
        wrap.appendChild(barChartCard('Oylik xaridlar', "So'nggi 6 oy: to'langan va Kafolat hisobidagi summa", paid.labels, [{ label: "To'langan", data: paid.data, color: CHART_COLORS.emerald }, { label: "Kafolat hisobida", data: held.data, color: CHART_COLORS.blue }], { fmt: money, axis: moneyShort, stacked: true, cls: 'lg:col-span-2', emptyText: "Birinchi xarid amalga oshgach oylik diagramma shu yerda ko'rinadi." }));
        wrap.appendChild(doughnutCard('Bronlar taqsimoti', "Holat bo'yicha", bookingSlices(function (st) { return bookings.filter(function (b) { return b.status === st; }).length; })));
        wrap.appendChild(doughnutCard('Ombor buyurtmalari', "Holat bo'yicha", WH_ORDER_COLORS.map(function (c) { return [c[0], orders.filter(function (o) { return o.status === c[1]; }).length, c[2]]; }), { cls: 'lg:col-span-3', emptyText: "Omborxonadan buyurtma berganingizda taqsimot shu yerda ko'rinadi." }));
    }
    return wrap;
}

// Admin: platforma bo'yicha diagrammalar
function buildAdminCharts(s) {
    const wrap = el('div', 'grid grid-cols-1 lg:grid-cols-3 gap-4');
    const months = recentMonths(6);
    const monthly = (s.monthly || []).map(function (m, i) { return { label: months[i] ? months[i].label : m.month, sales: Number(m.sales), bookings: m.bookings }; });
    const has = monthly.some(function (m) { return m.sales > 0 || m.bookings > 0; });
    wrap.appendChild(chartCard('Oylik savdolar va bronlar', "Chiqarilgan to'lovlar (ustun) va yangi bronlar soni (chiziq)", has, function () {
        return {
            data: {
                labels: monthly.map(function (m) { return m.label; }),
                datasets: [
                    { type: 'bar', label: T('Savdo summasi'), data: monthly.map(function (m) { return m.sales; }), borderRadius: 8, borderSkipped: false, maxBarThickness: 42, yAxisID: 'y',
                        backgroundColor: function (ctx) { return barGradient(ctx, CHART_COLORS.emerald, CHART_COLORS.emerald + '44'); } },
                    { type: 'line', label: T('Bronlar soni'), data: monthly.map(function (m) { return m.bookings; }), yAxisID: 'y1', borderColor: CHART_COLORS.amber, backgroundColor: CHART_COLORS.amber, tension: .35, pointRadius: 4, pointHoverRadius: 7, borderWidth: 3 }
                ]
            },
            options: {
                interaction: { mode: 'index', intersect: false },
                plugins: { tooltip: { callbacks: { label: function (c) { return ' ' + c.dataset.label + ': ' + (c.dataset.yAxisID === 'y' ? money(c.parsed.y) : formatNumber(c.parsed.y)); } } } },
                scales: { x: { grid: { display: false } }, y: { beginAtZero: true, position: 'left', ticks: { callback: moneyShort, maxTicksLimit: 6 } }, y1: { beginAtZero: true, position: 'right', grid: { display: false }, ticks: { precision: 0, maxTicksLimit: 6 } } }
            }
        };
    }, { cls: 'lg:col-span-2', tall: true }));
    const n = function (o, k) { return (o && o[k]) || 0; };
    wrap.appendChild(doughnutCard('Bronlar taqsimoti', "Holat bo'yicha", bookingSlices(function (st) { return n(s.bookings, st); }), { tall: true }));
    wrap.appendChild(barChartCard("Ombor qoldig'i", 'Zonalar bo\'yicha, kg', s.warehouse.byZone.map(function (z) { return T(WH_ZONES[z.zone].label); }), [{ label: 'Qoldiq (kg)', data: s.warehouse.byZone.map(function (z) { return Number(z.weightKg); }), color: CHART_COLORS.teal }], { fmt: kg, cls: 'lg:col-span-2', emptyText: "Omborga yuk qabul qilinganda qoldiqlar shu yerda ko'rinadi." }));
    wrap.appendChild(doughnutCard('Foydalanuvchilar', "Rollar bo'yicha", Object.keys(ADM_ROLE_LABEL).map(function (r, i) { return [ADM_ROLE_LABEL[r], n(s.users.byRole, r), [CHART_COLORS.emerald, CHART_COLORS.amber, CHART_COLORS.blue, CHART_COLORS.purple, CHART_COLORS.rose, '#94a3b8', '#22d3ee'][i]]; })));
    return wrap;
}

// ----- 404: mavjud bo'lmagan havola -----
const notFoundView = document.getElementById('not-found');
function showNotFound() {
    if (notFoundView.classList.contains('open')) return;
    notFoundView.classList.add('open');
    notFoundView.setAttribute('aria-hidden', 'false');
    syncScrollLock();
    const b = document.getElementById('nf-home');
    if (b) setTimeout(function () { b.focus({ preventScroll: true }); }, 350);
}
function closeNotFound(toHash) {
    notFoundView.classList.remove('open');
    notFoundView.setAttribute('aria-hidden', 'true');
    syncScrollLock();
    // Noto'g'ri yo'l/hash olib tashlanadi (qayta 404 chiqmasligi uchun)
    try { history.replaceState(null, '', (location.pathname.replace(/[^\/]*$/, '') || '/') + location.search); } catch (e) {}
    if (toHash === '#market') openCatalog();
    else if (toHash) scrollToSection(toHash); // ikki silliq skrollni aralashtirmaslik uchun faqat bittasi
    else window.scrollTo({ top: 0 });
}
// Noma'lum #havola yoki noto'g'ri yo'l (SPA qayta yo'naltirish bo'lgan hostingda) 404 ko'rsatadi
function isUnknownRoute() {
    const path = location.pathname;
    if (!/(\/|\/index\.html)$/.test(path)) return true;
    const h = location.hash;
    if (!h || h === '#') return false;
    if (/^#role-(farmer|driver|market)$/.test(h)) return false;
    let id; try { id = decodeURIComponent(h.slice(1)); } catch (e) { return true; }
    return !document.getElementById(id);
}
function routeNotFound() {
    if (isUnknownRoute()) showNotFound();
    else if (notFoundView.classList.contains('open')) { notFoundView.classList.remove('open'); notFoundView.setAttribute('aria-hidden', 'true'); syncScrollLock(); }
}
window.addEventListener('hashchange', routeNotFound);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && notFoundView.classList.contains('open')) closeNotFound(); });

// ----- Onboarding: birinchi kirishdagi interaktiv tur -----
const TOUR_KEY = 'agrargo_tour_v1_';
const tabStep = function (tab, title, text) { return { sel: '.dash-tab[data-tab="' + tab + '"]', title: title, text: text }; };
const TOUR_STEPS = {
    FARMER: [
        { sel: '#dash-content [data-tour="primary"]', title: "1. Bu yerdan e'lon qo'shasiz", text: "Mahsulot turi, miqdori va narxini kiriting: do'konlar e'loningizni darhol ko'radi." },
        tabStep('products', "2. Mening e'lonlarim", "E'lonlar, Hub orqali sotish va omborxona shu bo'limda: yuqoridagi tugmalar bilan almashtirasiz."),
        tabStep('bookings', '3. Zakazlar va yuk tashish', "Bronlarni tasdiqlaysiz, haydovchi va yuk holatini kuzatasiz, ombor buyurtmalarini ko'rasiz."),
        tabStep('payments', "4. Moliya va to'lovlar", "Xaridor puli xavfsiz (Escrow) saqlanadi va yuk yetkazilgach hisobingizga o'tadi; keshbek ham shu yerda."),
        tabStep('profile', '5. Profil va sozlamalar', "Ma'lumotlar, Telegram bot, obuna, ishonch badjlari va qo'llanma (PDF) shu bo'limda.")
    ],
    MARKET: [
        { sel: '#dash-content [data-tour="primary"]', title: '1. Bu yerdan mahsulot tanlaysiz', text: "Katalogda fermerlarning tayyor mahsulotlarini ko'ring va bron qiling." },
        tabStep('bookings', '2. Buyurtmalaringiz shu yerda', "Kutilayotgan, yo'ldagi va yetib kelgan yuklar; yo'lda jonli xarita, yetib kelganda «Yukni qabul qildim» tugmasi."),
        tabStep('payments', '3. Moliya va to\'lovlar', "Kafolatli to'lov hisob, hisob-fakturalar va oylik Excel hisobotlar. Pul yukni qabul qilganingizdan keyin avtomatik haydovchi va fermerga bo'linadi."),
        tabStep('profile', '4. Profil va sozlamalar', "Telegram botni ulab, bron va yuk holati xabarlarini oling.")
    ],
    DRIVER: [
        { sel: '#dash-content [data-tour="primary"]', title: "1. Bu yerdan yuklarni ko'rasiz", text: "Hududingizdagi to'lovi kafolatlangan yuklar; yo'nalish, yuk turi va tonnaj bo'yicha filtrlang." },
        tabStep('myloads', "2. Mening zakazlarim / Yo'lim", "Qabul qilgan yuklaringiz, yo'lga chiqish va yetkazish tugmalari, shahar ichi kuryeri shu yerda."),
        tabStep('dfinance', '3. Balans va moliya', "Hisobingizga tushgan va kafolat hisobida kutilayotgan pul, keshbek."),
        tabStep('profile', '4. Profil', "Mashina ma'lumotlari, hujjatlar tekshiruvi, obuna va Telegram xabarnomalar.")
    ],
    DISPATCHER: [
        tabStep('whboard', '1. Ombor zonalari', "Yukni qabul qilish, tekshirish, saqlash va jo'natish zonalari bo'yicha boshqaring."),
        tabStep('whunits', '2. Kameralar', "Harorat va namlik ko'rsatkichlarini kuzating."),
        tabStep('whorders', '3. Buyurtmalar', "Market buyurtmalarini yig'ing, haydovchi biriktiring va jo'nating."),
        tabStep('whinventory', '4. Inventarizatsiya', "Qoldiq va muddati yaqin yuklar hisobi.")
    ],
    ADMIN: [
        tabStep('adm-dashboard', '1. Boshqaruv paneli', "Platforma bo'yicha statistika va diagrammalar."),
        tabStep('adm-users', '2. Foydalanuvchilar', "Akkauntlarni qidirish, tahrirlash va bloklash."),
        tabStep('adm-reviews', '3. Sharhlar', "Spam yoki nomaqbul sharhlarni yashirish va o'chirish."),
        tabStep('adm-settings', '4. Sayt sozlamalari', "Aloqa, ijtimoiy tarmoqlar va omborxona joylashuvi.")
    ]
};
const tourState = { steps: [], i: 0, user: null, active: false };
const tourSeen = function (u) { try { return localStorage.getItem(TOUR_KEY + u.id) === '1'; } catch (e) { return true; } };
const tourMark = function (u) { try { localStorage.setItem(TOUR_KEY + u.id, '1'); } catch (e) {} };
function maybeStartTour(user) {
    if (!user || tourSeen(user) || tourState.active || !dashboardView.classList.contains('open')) return;
    startTour(user);
}
function replayTour() {
    const user = currentUser();
    if (!user) return;
    closeAccountMenu();
    if (!dashboardView.classList.contains('open')) openDashboard();
    setTimeout(function () { startTour(user); }, 900);
}
function tourVisible(sel) {
    const n = document.querySelector(sel);
    if (!n) return null;
    const r = n.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? n : null;
}
function startTour(user) {
    if (tourState.active) return;
    const list = TOUR_STEPS[user.role] || [];
    const steps = [{ title: T('Xush kelibsiz, {0}!', user.fullName.split(' ')[0]), text: T("AgrarGo kabinetiga xush kelibsiz. 1 daqiqada asosiy bo'limlarni ko'rsatamiz."), raw: true }]
        .concat(list.filter(function (s) { return tourVisible(s.sel); }))
        .concat([{ title: T('Hammasi tayyor!'), text: T("Qo'llanmani istalgan payt hisob menyusidagi \"Qo'llanma\" tugmasi orqali qayta ko'rishingiz mumkin."), raw: true }]);
    tourState.steps = steps; tourState.i = 0; tourState.user = user; tourState.active = true;
    let layer = document.getElementById('tour-layer');
    if (!layer) {
        layer = el('div'); layer.id = 'tour-layer'; layer.setAttribute('role', 'dialog'); layer.setAttribute('aria-modal', 'true'); layer.setAttribute('aria-label', 'Qo\'llanma');
        layer.innerHTML = '<div class="tour-dim"></div><div class="tour-spot center"></div><div class="tour-tip" aria-live="polite"></div>';
        document.body.appendChild(layer);
        window.addEventListener('resize', tourReposition);
        dashboardView.addEventListener('scroll', tourReposition, { passive: true });
        document.addEventListener('keydown', tourKeys);
    }
    layer.hidden = false;
    showTourStep(0);
}
function finishTour(skipped) {
    if (!tourState.active) return;
    tourMark(tourState.user);
    tourState.active = false;
    const layer = document.getElementById('tour-layer');
    if (layer) layer.hidden = true;
    const tip = layer && layer.querySelector('.tour-tip'); if (tip) tip.classList.remove('show');
    if (!skipped) showToast('Qo\'llanma yakunlandi. Muvaffaqiyatlar!', 3000);
}
function tourKeys(e) {
    if (!tourState.active) return;
    if (e.key === 'Escape') { e.preventDefault(); finishTour(true); }
    else if (e.key === 'ArrowRight' || e.key === 'Enter') { if (e.target.closest && e.target.closest('.tour-back, .tour-skip')) return; e.preventDefault(); showTourStep(tourState.i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); showTourStep(tourState.i - 1); }
}
function showTourStep(i) {
    const steps = tourState.steps;
    if (i >= steps.length) return finishTour(false);
    if (i < 0) i = 0;
    tourState.i = i;
    const s = steps[i];
    const layer = document.getElementById('tour-layer');
    const tip = layer.querySelector('.tour-tip');
    tip.classList.remove('show');
    const last = i === steps.length - 1;
    tip.replaceChildren();
    tip.appendChild(el('div', 'tour-step', T('{0} / {1}', i + 1, steps.length)));
    tip.appendChild(el('h4', '', s.raw ? s.title : T(s.title)));
    tip.appendChild(el('p', '', s.raw ? s.text : T(s.text)));
    const dots = el('div', 'tour-dots');
    steps.forEach(function (_, k) { dots.appendChild(el('i', k === i ? 'on' : '')); });
    tip.appendChild(dots);
    const act = el('div', 'tour-actions');
    const skip = el('button', 'tour-skip', last ? '' : 'O\'tkazib yuborish'); skip.type = 'button';
    if (last) skip.style.visibility = 'hidden';
    skip.addEventListener('click', function () { finishTour(true); });
    const right = el('div', 'flex gap-2');
    if (i > 0) { const back = el('button', 'tour-btn tour-back', 'Orqaga'); back.type = 'button'; back.addEventListener('click', function () { showTourStep(i - 1); }); right.appendChild(back); }
    const next = el('button', 'tour-btn tour-next', last ? 'Boshladik!' : 'Keyingi'); next.type = 'button';
    next.addEventListener('click', function () { showTourStep(i + 1); });
    right.appendChild(next);
    act.append(skip, right);
    tip.appendChild(act);
    const target = s.sel ? tourVisible(s.sel) : null;
    if (target) target.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    setTimeout(function () { tourReposition(); tip.classList.add('show'); next.focus({ preventScroll: true }); }, target ? 380 : 60);
}
function tourReposition() {
    if (!tourState.active) return;
    const s = tourState.steps[tourState.i];
    const layer = document.getElementById('tour-layer');
    const spot = layer.querySelector('.tour-spot'), tip = layer.querySelector('.tour-tip');
    const target = s.sel ? tourVisible(s.sel) : null;
    const vw = window.innerWidth, vh = window.innerHeight;
    const dock = vw <= 640;
    tip.classList.toggle('dock', dock);
    if (!target) {
        spot.classList.add('center');
        spot.style.cssText = 'top:' + (vh / 2) + 'px;left:' + (vw / 2) + 'px;width:0;height:0';
        if (!dock) { tip.style.top = Math.max(16, vh / 2 - tip.offsetHeight / 2) + 'px'; tip.style.left = Math.max(16, vw / 2 - tip.offsetWidth / 2) + 'px'; }
        return;
    }
    const r = target.getBoundingClientRect(), pad = 8;
    spot.classList.remove('center');
    spot.style.top = (r.top - pad) + 'px'; spot.style.left = (r.left - pad) + 'px';
    spot.style.width = (r.width + pad * 2) + 'px'; spot.style.height = (r.height + pad * 2) + 'px';
    if (dock) return;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let top = r.bottom + pad + 14;
    if (top + th > vh - 12) top = Math.max(12, r.top - pad - 14 - th);
    let left = r.left + r.width / 2 - tw / 2;
    left = Math.min(Math.max(12, left), vw - tw - 12);
    // yon tomonda joylashgan (vertikal menyu) elementlar: tooltip o'ng tomonga
    if (r.left < 260 && r.width < 280 && r.height < 80 && vw > 900) { left = r.right + pad + 16; top = Math.min(Math.max(12, r.top + r.height / 2 - th / 2), vh - th - 12); }
    tip.style.top = top + 'px'; tip.style.left = left + 'px';
}
