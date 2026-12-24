/* ===== Super Admin paneli =====
 * js/app.js'dan ajratilgan (2-bosqich). app.js'dan keyin yuklanadi; global nomlar o'zgarmagan. */
// ===== SUPER ADMIN PANELI =====
const ADM_PANEL_OPTIONS = [['SAFETY_ADMIN', 'Safety admin'], ['FINANCE_ADMIN', 'Finance admin'], ['HUB_ADMIN', 'Hub admin'], ['SUPER_ADMIN', 'Super admin']];
const ADM_PANEL_LABEL = { SUPER_ADMIN: 'Super admin', SAFETY_ADMIN: 'Safety admin', FINANCE_ADMIN: 'Finance admin', HUB_ADMIN: 'Hub admin' };
const ADM_ROLE_LABEL = { FARMER: 'Fermer', MARKET: 'Market', DRIVER: 'Haydovchi', DISPATCHER: 'Dispetcher', ADMIN: 'Admin', CONSUMER: 'Xaridor', AGRO_SUPPLIER: 'Agro-Store sotuvchisi' };
const ADM_PRODUCT_STATUS = {
    ACTIVE: { label: 'Faol', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
    BOOKED: { label: 'Bron qilingan', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
    SOLD:   { label: 'Sotilgan', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
};
const admState = {
    users: { role: '', active: '', q: '', page: 1 },
    products: { status: '', q: '', page: 1 },
    shipments: { status: '', page: 1 },
    payments: 'ALL',
    reviews: { state: '', page: 1 },
    audit: { entity: '', page: 1 }
};
let admSearchTimer = null;

function admFilterBar(parts) {
    const bar = el('div', 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3');
    parts.forEach(function (p) { bar.appendChild(p); });
    return bar;
}
function admSelect(options, value, onChange) {
    const s = el('select', 'auth-input');
    options.forEach(function (o) { s.appendChild(new Option(o[1], o[0])); });
    s.value = value;
    s.addEventListener('change', function () { onChange(s.value); });
    return s;
}
function admSearch(value, placeholder, onChange) {
    const i = el('input', 'auth-input');
    i.type = 'search'; i.placeholder = placeholder; i.value = value; i.maxLength = 60;
    i.addEventListener('input', function () {
        clearTimeout(admSearchTimer);
        admSearchTimer = setTimeout(function () { onChange(i.value.trim()); }, 400);
    });
    return i;
}
function admPager(data, goto) {
    const row = el('div', 'flex items-center justify-center gap-3 flex-wrap');
    if (data.page > 1) row.appendChild(actionBtn('fa-chevron-left', 'Oldingi', false, function () { goto(data.page - 1); }));
    row.appendChild(el('span', 'text-xs font-bold text-slate-400', data.page + ' / ' + data.pages + ' · jami ' + data.total));
    if (data.page < data.pages) row.appendChild(actionBtn('fa-chevron-right', 'Keyingi', false, function () { goto(data.page + 1); }));
    return row;
}
// cols: [header, fn(row) -> Node|string]
function admTable(cols, rows, empty) {
    const wrap = el('div', 'glass rounded-2xl border border-white/10 overflow-x-auto');
    if (!rows.length) { wrap.appendChild(el('p', 'text-sm text-slate-400 text-center py-10 px-4', empty)); return wrap; }
    const t = el('table', 'w-full text-sm text-left min-w-[44rem]');
    const hr = el('tr', 'text-[11px] uppercase tracking-wider text-slate-400');
    cols.forEach(function (c) { hr.appendChild(el('th', 'px-4 py-3 font-bold whitespace-nowrap', c[0])); });
    const th = el('thead', 'border-b border-white/10'); th.appendChild(hr); t.appendChild(th);
    const tb = el('tbody', 'divide-y divide-white/5');
    rows.forEach(function (r) {
        const tr = el('tr', 'text-slate-200 align-top');
        cols.forEach(function (c) {
            const td = el('td', 'px-4 py-3');
            const v = c[1](r);
            if (v instanceof Node) td.appendChild(v); else td.textContent = v === null || v === undefined ? '—' : String(v);
            tr.appendChild(td);
        });
        tb.appendChild(tr);
    });
    t.appendChild(tb); wrap.appendChild(t);
    return wrap;
}
function admBtn(icon, label, fn, tone) {
    const b = el('button', 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition whitespace-nowrap ' + (tone === 'danger'
        ? 'border-rose-500/40 text-rose-300 hover:bg-rose-500/10' : tone === 'ok' ? 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10' : 'border-white/15 text-slate-200 hover:bg-white/10'));
    b.type = 'button'; b.appendChild(el('i', 'fa-solid ' + icon)); b.appendChild(el('span', '', label));
    b.addEventListener('click', fn);
    return b;
}
function admActions(btns) { const d = el('div', 'flex flex-wrap gap-1.5'); btns.forEach(function (b) { d.appendChild(b); }); return d; }
async function admErrToast(err) { if (err.status !== 401) showToast(err.raw || err.messages[0], 5000); }
async function admLoad(user, title, path, render, reload) {
    const rid = ++dashRenderId;
    dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Yuklanmoqda...'));
    let data;
    try { data = await authed('GET', path); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], reload));
    }
    if (rid !== dashRenderId) return;
    return data;
}
function admHead(title, onRefresh, extra) {
    const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
    head.appendChild(el('h2', 'text-2xl font-extrabold text-white', title));
    const b = el('div', 'flex gap-2 flex-wrap');
    b.appendChild(refreshButton(onRefresh));
    (extra || []).forEach(function (x) { b.appendChild(x); });
    head.appendChild(b);
    return head;
}
const admName = function (name, sub) {
    const d = el('div', 'min-w-0');
    d.appendChild(el('div', 'font-bold text-white', name));
    if (sub) d.appendChild(el('div', 'text-xs text-slate-400', sub));
    return d;
};
const admDate = function (iso) { return iso ? formatDateTime(iso) : '—'; };

// ----- Boshqaruv paneli -----
function admBars(entries, tone) {
    const total = Math.max(1, entries.reduce(function (a, e) { return a + e[1]; }, 0));
    const box = el('div', 'space-y-3');
    entries.forEach(function (e) {
        const row = el('div', 'space-y-1');
        const top = el('div', 'flex justify-between text-xs font-bold');
        top.appendChild(el('span', 'text-slate-300', e[0]));
        top.appendChild(el('span', 'text-white', String(e[1])));
        row.appendChild(top);
        const tr = el('div', 'h-2 rounded-full bg-white/10 overflow-hidden');
        const f = el('div', 'h-full rounded-full ' + (e[2] || tone || 'bg-emerald-500'));
        f.style.width = Math.round(e[1] / total * 100) + '%';
        tr.appendChild(f); row.appendChild(tr); box.appendChild(row);
    });
    return box;
}
function admPanel(title, body) {
    const p = el('div', 'glass rounded-2xl border border-white/10 p-5 space-y-4');
    p.appendChild(el('h3', 'font-extrabold text-white', title));
    p.appendChild(body);
    return p;
}

async function renderAdmDashboard(user) {
    const s = await admLoad(user, '', '/admin/stats', null, function () { renderAdmDashboard(user); });
    if (!s) return;
    const n = function (o, k) { return (o && o[k]) || 0; };
    const nodes = [admHead('Boshqaruv paneli', function () { renderAdmDashboard(user); })];
    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
    stats.appendChild(statCard('fa-users', 'Foydalanuvchilar', String(s.users.total), 'text-emerald-400'));
    stats.appendChild(statCard('fa-user-lock', 'Bloklanganlar', String(s.users.blocked), s.users.blocked ? 'text-rose-400' : 'text-slate-400'));
    stats.appendChild(statCard('fa-boxes-stacked', "Faol e'lonlar", String(n(s.products, 'ACTIVE')), 'text-blue-400'));
    stats.appendChild(statCard('fa-inbox', 'Kutilayotgan bronlar', String(n(s.bookings, 'PENDING')), 'text-amber-400'));
    stats.appendChild(statCard('fa-truck-fast', 'Faol yuklar', String(n(s.shipments, 'LOADING') + n(s.shipments, 'IN_TRANSIT')), 'text-purple-400'));
    if (s.listings) stats.appendChild(statCard('fa-headset', "Operator kiritgan e'lonlar", s.listings.byOperator + ' / ' + s.listings.total + ' (' + s.listings.operatorPercent + '%)', 'text-sky-400')); // operator samaradorligi
    stats.appendChild(statCard('fa-wallet', "Aylanma (mahsulot summasi)", money(s.payments.volume), 'text-emerald-400'));
    if (s.payments.deliveryTotal !== undefined) stats.appendChild(statCard('fa-truck', "Yetkazish haqi (alohida)", money(s.payments.deliveryTotal), 'text-sky-400'));
    if (s.payments.serviceFeeTotal !== undefined) stats.appendChild(statCard('fa-percent', "Xizmat haqi (alohida)", money(s.payments.serviceFeeTotal), 'text-amber-400'));
    stats.appendChild(statCard('fa-shield-halved', "Kafolat hisobida", money(s.payments.heldAmount), 'text-blue-400'));
    if (s.kyc) stats.appendChild(statCard('fa-id-card', "KYC tasdiqlanmagan bitimlar", String(s.kyc.pendingDeals) + ' / ' + String(s.kyc.missingDeals), (s.kyc.pendingDeals + s.kyc.missingDeals) ? 'text-amber-400' : 'text-slate-400')); // PENDING / KYC yo'q bilan to'lov bosqichidan o'tganlar
    if (s.manualRefunds) stats.appendChild(statCard('fa-hand-holding-dollar', "Qo'lda qaytarish kutilmoqda", s.manualRefunds.pending + ' · ' + money(s.manualRefunds.pendingAmount), s.manualRefunds.pending ? 'text-rose-400' : 'text-slate-400'));
    if (s.notifications) stats.appendChild(statCard('fa-paper-plane', 'Yuborilmagan xabarlar (Telegram)', String(s.notifications.failed), s.notifications.failed ? 'text-rose-400' : 'text-slate-400'));
    stats.appendChild(statCard('fa-warehouse', 'Ombor qoldig\'i', kg(s.warehouse.totalKg), 'text-amber-400'));
    nodes.push(stats);
    nodes.push(buildAdminCharts(s));

    const g = el('div', 'grid grid-cols-1 lg:grid-cols-2 gap-4');
    g.appendChild(admPanel('Foydalanuvchilar rollar bo\'yicha', admBars(Object.keys(ADM_ROLE_LABEL).map(function (r) { return [ADM_ROLE_LABEL[r], n(s.users.byRole, r)]; }))));

    const chart = el('div', 'flex items-end gap-1.5 h-32');
    const maxN = Math.max.apply(null, s.signups.map(function (d) { return d.total; }).concat([1]));
    s.signups.forEach(function (d) {
        const col = el('div', 'flex-1 flex flex-col items-center justify-end h-full gap-1 group');
        const bar = el('div', 'w-full rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-300 min-h-[3px]');
        bar.style.height = Math.max(3, Math.round(d.total / maxN * 100)) + '%';
        bar.title = d.date + ': ' + d.total;
        col.appendChild(bar);
        chart.appendChild(col);
    });
    const wrap = el('div', 'space-y-2');
    wrap.appendChild(chart);
    wrap.appendChild(el('div', 'flex justify-between text-[10px] text-slate-500', s.signups[0].date.slice(5) + '  →  ' + s.signups[s.signups.length - 1].date.slice(5)));
    g.appendChild(admPanel("So'nggi 14 kunda ro'yxatdan o'tganlar", wrap));

    g.appendChild(admPanel('Bronlar', admBars([['Kutilmoqda', n(s.bookings, 'PENDING'), 'bg-amber-400'], ['Tasdiqlangan', n(s.bookings, 'APPROVED')], ['Rad etilgan', n(s.bookings, 'REJECTED'), 'bg-rose-500'], ['Bekor qilingan', n(s.bookings, 'CANCELLED'), 'bg-slate-500']])));
    g.appendChild(admPanel('Yuklar', admBars(['OPEN', 'LOADING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'].map(function (k) { return [SHIPMENT_STATUS[k].label, n(s.shipments, k)]; }))));
    g.appendChild(admPanel("To'lovlar", admBars(['PENDING', 'HELD', 'RELEASED', 'REFUNDED', 'CANCELLED'].map(function (k) {
        const x = s.payments.byStatus[k]; return [PAYMENT_STATUS[k].short + (x ? ' · ' + money(x.amount) : ''), x ? x.count : 0];
    }))));
    g.appendChild(admPanel('Omborxona zonalari', admBars(s.warehouse.byZone.map(function (z) { return [WH_ZONES[z.zone].label + ' · ' + kg(z.weightKg), z.itemCount]; }))));
    nodes.push(g);

    const links = el('div', 'flex flex-wrap gap-3');
    links.appendChild(actionBtn('fa-users', 'Foydalanuvchilar', true, function () { selectDashTab('adm-users'); }));
    links.appendChild(actionBtn('fa-gear', 'Sayt sozlamalari', false, function () { selectDashTab('adm-settings'); }));
    links.appendChild(actionBtn('fa-clipboard-list', 'Audit jurnali', false, function () { selectDashTab('adm-audit'); }));
    nodes.push(links);
    nodes.push(el('p', 'text-xs text-slate-500', "Oxirgi 24 soatda audit jurnaliga yozilgan amallar: " + s.auditLast24h));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Foydalanuvchilar -----
const ADM_PROFILE_FIELDS = {
    FARMER: [['farmName', "Xo'jalik nomi", 'text'], ['region', 'Viloyat', 'region'], ['district', 'Tuman', 'text'], ['address', 'Manzil', 'text'], ['stir', 'STIR', 'stir']],
    DRIVER: [['vehicleType', 'Transport turi', 'vehicle'], ['plateNumber', 'Davlat raqami', 'plate'], ['capacityKg', "Yuk sig'imi (kg)", 'number'], ['region', 'Faoliyat viloyati', 'region'], ['licenseNumber', 'Haydovchilik guvohnomasi', 'text']],
    MARKET: [['companyName', "Kompaniya / do'kon nomi", 'text'], ['region', 'Viloyat', 'region'], ['district', 'Tuman', 'text'], ['address', 'Manzil', 'text'], ['stir', 'STIR', 'stir']]
};
function admStatusPill(active) {
    return whPill(active ? 'Faol' : 'Bloklangan', active ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' : 'bg-rose-500/15 text-rose-300 border-rose-500/30', active ? 'fa-circle-check' : 'fa-user-lock');
}
async function admEditUser(id) {
    let u;
    try { u = await authed('GET', '/admin/users/' + id); } catch (err) { return admErrToast(err); }
    const prof = u.farmer || u.driver || u.market || {};
    const defs = ADM_PROFILE_FIELDS[u.role] || [];
    const fields = [{ name: 'fullName', label: 'Ism va familiya', required: true, value: u.fullName, maxLength: 100 }];
    defs.forEach(function (d) {
        const f = { name: d[0], label: d[1], value: prof[d[0]] === null || prof[d[0]] === undefined ? '' : prof[d[0]] };
        if (d[2] === 'region') { f.type = 'select'; f.options = REGIONS.map(function (r) { return [r, r]; }); f.value = prof[d[0]] || REGIONS[0]; }
        else if (d[2] === 'vehicle') { f.type = 'select'; f.options = VEHICLE_TYPES.map(function (r) { return [r, r]; }); f.value = prof[d[0]] || VEHICLE_TYPES[0]; }
        else if (d[2] === 'number') { f.type = 'number'; f.min = 1; f.value = prof[d[0]] ? Number(prof[d[0]]) : undefined; }
        if (d[2] === 'stir') f.maxLength = 9;
        fields.push(f);
    });
    openWhForm({
        title: 'Foydalanuvchini tahrirlash', sub: ADM_ROLE_LABEL[u.role] + ' · ' + u.phone, icon: 'fa-floppy-disk', submit: 'Saqlash', fields: fields,
        onSubmit: function (v) {
            const body = { fullName: v.fullName };
            defs.forEach(function (d) { if (v[d[0]] !== undefined) body[d[0]] = v[d[0]]; });
            return authed('PATCH', '/admin/users/' + id, body);
        },
        done: "Foydalanuvchi ma'lumotlari yangilandi."
    });
}
function admToggleUser(u) {
    const block = u.isActive;
    openWhForm({
        title: block ? 'Foydalanuvchini bloklash' : 'Foydalanuvchini faollashtirish', sub: u.fullName + ' · ' + u.phone, icon: block ? 'fa-user-lock' : 'fa-user-check', submit: block ? 'Bloklash' : 'Faollashtirish',
        fields: [{ name: 'reason', label: 'Sabab (audit jurnaliga yoziladi)', type: 'textarea', maxLength: 300 }]
            .concat(block ? [{ name: 'info', type: 'checkbox', label: "Bloklangach foydalanuvchining barcha sessiyalari darhol yopiladi va kira olmaydi. Tasdiqlayman.", value: true }] : []),
        onSubmit: function (v) { return authed('PATCH', '/admin/users/' + u.id + '/status', { isActive: !block, reason: v.reason }); },
        done: block ? 'Foydalanuvchi bloklandi.' : 'Foydalanuvchi faollashtirildi.'
    });
}
function admPasswordDialog(u) {
    openWhForm({
        title: 'Parolni almashtirish', sub: u.fullName + ' · ' + u.phone, icon: 'fa-key', submit: "Parolni o'rnatish",
        fields: [{ name: 'password', label: 'Yangi parol', required: true, hint: 'Kamida 8 belgi, harf va raqam. Foydalanuvchining barcha sessiyalari yopiladi.', maxLength: 72 }],
        onSubmit: function (v) { return authed('POST', '/admin/users/' + u.id + '/password', { password: v.password }); },
        done: "Parol o'zgartirildi."
    });
}
function admAdminRoleDialog(u) {
    openWhForm({
        title: 'Admin paneli roli', sub: u.fullName + ' · ' + u.phone, icon: 'fa-user-shield', submit: 'Saqlash',
        fields: [{ name: 'adminRole', label: 'Panel roli', type: 'select', options: ADM_PANEL_OPTIONS, value: u.adminRole || 'SUPER_ADMIN', hint: "Rol o'zgarsa xodimning sessiyalari yopiladi: qayta kirishi kerak." }],
        onSubmit: function (v) { return authed('PATCH', '/admin/users/' + u.id + '/admin-role', { adminRole: v.adminRole }); },
        done: "Panel roli yangilandi."
    });
}
function admStaffDialog() {
    openWhForm({
        title: "Xodim qo'shish", sub: "Dispetcher yoki administrator akkaunti yaratiladi.", icon: 'fa-user-plus', submit: 'Yaratish',
        fields: [
            { name: 'fullName', label: 'Ism va familiya', required: true, maxLength: 100 },
            { name: 'phone', label: 'Telefon (+998XXXXXXXXX)', required: true, placeholder: '+998901234567', maxLength: 13 },
            { name: 'role', label: 'Rol', type: 'select', options: [['DISPATCHER', 'Dispetcher'], ['ADMIN', 'Admin']], value: 'DISPATCHER' },
            { name: 'adminRole', label: "Admin paneli (faqat Admin uchun)", type: 'select', options: [['', '—']].concat(ADM_PANEL_OPTIONS), value: '' },
            { name: 'password', label: 'Vaqtinchalik parol', required: true, hint: 'Kamida 8 belgi, harf va raqam.', maxLength: 72 }
        ],
        // Dispetcher tanlansa «Admin paneli» o'chiriladi va tozalanadi; Admin tanlansa qayta faollashadi
        onBuilt: function (inputs) {
            const sync = function () {
                const isAdmin = inputs.role.value === 'ADMIN', sel = inputs.adminRole;
                sel.disabled = !isAdmin;
                sel.setAttribute('aria-disabled', String(!isAdmin));
                sel.classList.toggle('opacity-50', !isAdmin);
                sel.classList.toggle('cursor-not-allowed', !isAdmin);
                if (!isAdmin) sel.value = ''; else if (!sel.value) sel.value = 'SAFETY_ADMIN';
            };
            inputs.role.addEventListener('change', sync);
            sync();
        },
        onSubmit: function (v) { return authed('POST', '/admin/staff', Object.assign({ fullName: v.fullName, phone: v.phone.replace(/\s/g, ''), role: v.role, password: v.password }, v.role === 'ADMIN' ? { adminRole: v.adminRole } : {})); },
        done: 'Xodim yaratildi.'
    });
}

async function renderAdmUsers(user) {
    const f = admState.users;
    const qs = whQuery({ role: f.role, active: f.active, q: f.q, page: f.page, limit: 15 });
    const d = await admLoad(user, '', '/admin/users' + qs, null, function () { renderAdmUsers(user); });
    if (!d) return;
    const again = function () { renderAdmUsers(user); };
    const nodes = [admHead('Foydalanuvchilar', again, [excelButton('/reports/admin.xlsx', XLSX_NAME('admin', new Date().toISOString().slice(0, 10))), actionBtn('fa-user-plus', "Xodim qo'shish", true, admStaffDialog)])];
    nodes.push(admFilterBar([
        admSearch(f.q, 'Ism, telefon, xo\'jalik yoki davlat raqami...', function (v) { f.q = v; f.page = 1; again(); }),
        admSelect([['', 'Barcha rollar']].concat(Object.keys(ADM_ROLE_LABEL).map(function (r) { return [r, ADM_ROLE_LABEL[r]]; })), f.role, function (v) { f.role = v; f.page = 1; again(); }),
        admSelect([['', 'Barcha holatlar'], ['true', 'Faol'], ['false', 'Bloklangan']], f.active, function (v) { f.active = v; f.page = 1; again(); })
    ]));
    nodes.push(admTable([
        ['Foydalanuvchi', function (u) { const n = admName(u.fullName, u.phone); if (u.isVerified) n.firstChild.appendChild(verifiedMark()); withPenalty(n.firstChild, u.penaltyPoints); if (u.banned) n.firstChild.appendChild(el('span', 'ml-1.5 text-[10px] font-black text-rose-300 border border-rose-500/40 rounded-full px-2 py-0.5', 'BANNED')); return n; }],
        ['Rol', function (u) { return ADM_ROLE_LABEL[u.role] + (u.role === 'ADMIN' && u.adminRole ? ' · ' + T(ADM_PANEL_LABEL[u.adminRole] || u.adminRole) : ''); }],
        ['Tashkilot / hudud', function (u) { return [u.org, u.region].filter(Boolean).join(' · ') || '—'; }],
        ['Holat', function (u) { return admStatusPill(u.isActive); }],
        ["Ro'yxatdan o'tgan", function (u) { return admDate(u.createdAt); }],
        ['Amallar', function (u) {
            const me = currentUser();
            const b = [admBtn('fa-pen', 'Tahrirlash', function () { admEditUser(u.id); }), admBtn('fa-key', 'Parol', function () { admPasswordDialog(u); })];
            if (!me || me.id !== u.id) b.push(admBtn(u.isActive ? 'fa-user-lock' : 'fa-user-check', u.isActive ? 'Bloklash' : 'Faollashtirish', function () { admToggleUser(u); }, u.isActive ? 'danger' : 'ok'));
            if (u.role === 'ADMIN' && (!me || me.id !== u.id)) b.push(admBtn('fa-user-shield', 'Panel roli', function () { admAdminRoleDialog(u); }));
            const vb = admVerifyButton(u);
            if (vb) b.push(vb);
            return admActions(b);
        }]
    ], d.items, "Foydalanuvchilar topilmadi."));
    nodes.push(admPager(d, function (p) { f.page = p; again(); }));
    dashContent.replaceChildren.apply(dashContent, nodes);
    if (f.q) { const s = dashContent.querySelector('input[type=search]'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } }
}

// ----- E'lonlar -----
function admProductDialog(p) {
    openWhForm({
        title: "E'lonni tahrirlash", sub: p.farmer.farmName, icon: 'fa-floppy-disk', submit: 'Saqlash',
        fields: [
            { name: 'name', label: 'Nomi', required: true, value: p.name, maxLength: 100 },
            { name: 'category', label: 'Toifa', required: true, value: p.category, maxLength: 50 },
            { name: 'quantityKg', label: 'Miqdor (kg)', type: 'number', min: 0.01, required: true, value: Number(p.quantityKg) },
            { name: 'pricePerKg', label: "Narx (so'm / kg)", type: 'number', min: 0.01, required: true, value: Number(p.pricePerKg) },
            { name: 'status', label: 'Holat', type: 'select', options: Object.keys(ADM_PRODUCT_STATUS).map(function (k) { return [k, ADM_PRODUCT_STATUS[k].label]; }), value: p.status },
            { name: 'description', label: 'Tavsif', type: 'textarea', value: p.description || '', maxLength: 1000 }
        ],
        onSubmit: function (v) { return authed('PATCH', '/admin/products/' + p.id, { name: v.name, category: v.category, quantityKg: v.quantityKg, pricePerKg: v.pricePerKg, status: v.status, description: v.description }); },
        done: "E'lon yangilandi."
    });
}
async function renderAdmProducts(user) {
    const f = admState.products;
    const d = await admLoad(user, '', '/admin/products' + whQuery({ status: f.status, q: f.q, page: f.page, limit: 15 }), null, function () { renderAdmProducts(user); });
    if (!d) return;
    const again = function () { renderAdmProducts(user); };
    const nodes = [admHead("E'lonlar", again)];
    nodes.push(admFilterBar([
        admSearch(f.q, "Mahsulot yoki xo'jalik nomi...", function (v) { f.q = v; f.page = 1; again(); }),
        admSelect([['', 'Barcha holatlar']].concat(Object.keys(ADM_PRODUCT_STATUS).map(function (k) { return [k, ADM_PRODUCT_STATUS[k].label]; })), f.status, function (v) { f.status = v; f.page = 1; again(); })
    ]));
    nodes.push(admTable([
        ["E'lon", function (p) { return admName(p.name, p.category); }],
        ['Fermer', function (p) { return admName(p.farmer.farmName, p.farmer.fullName + ' · ' + p.farmer.phone); }],
        ['Miqdor', function (p) { return kg(p.quantityKg); }],
        ['Narx / kg', function (p) { return money(p.pricePerKg); }],
        ['Holat', function (p) { return whPill(ADM_PRODUCT_STATUS[p.status].label, ADM_PRODUCT_STATUS[p.status].cls); }],
        ['Bronlar', function (p) { return String(p.bookingCount); }],
        ['Amallar', function (p) {
            return admActions([admBtn('fa-pen', 'Tahrirlash', function () { admProductDialog(p); }),
                admBtn('fa-trash', "O'chirish", async function () {
                    if (!window.confirm(T("\"{0}\" e'lonini o'chirasizmi?", p.name))) return;
                    try { await authed('DELETE', '/admin/products/' + p.id); showToast("E'lon o'chirildi."); again(); } catch (err) { admErrToast(err); }
                }, 'danger')]);
        }]
    ], d.items, "E'lonlar topilmadi."));
    nodes.push(admPager(d, function (p) { f.page = p; again(); }));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Fermer nomidan e'lon (operator) -----
async function renderAdmOperator(user) {
    const again = function () { renderAdmOperator(user); };
    const stats = await admLoad(user, '', '/admin/stats', null, again);
    if (!stats) return;
    const nodes = [admHead("Fermer nomidan e'lon yaratish", again)];
    const L = stats.listings || { total: 0, byOperator: 0, byFarmer: 0, operatorPercent: 0 };
    const sg = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4'); sg.id = 'op-stats';
    sg.appendChild(statCard('fa-headset', "Operator kiritgan e'lonlar", String(L.byOperator), 'text-sky-400'));
    sg.appendChild(statCard('fa-tractor', "Fermer o'zi kiritgan", String(L.byFarmer), 'text-emerald-400'));
    sg.appendChild(statCard('fa-boxes-stacked', "Jami e'lonlar", String(L.total), 'text-blue-400'));
    sg.appendChild(statCard('fa-percent', 'Operator ulushi', L.operatorPercent + '%', 'text-amber-400'));
    nodes.push(sg);
    const card = el('form', 'glass rounded-2xl border border-white/10 p-5 space-y-3'); card.id = 'op-form'; card.noValidate = true;
    const lab = function (text, node) { const l = el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider space-y-1'); l.appendChild(el('span', '', text)); l.appendChild(node); return l; };
    const inp = function (type, ph, id) { const i = el('input', 'auth-input'); i.type = type; i.placeholder = ph || ''; i.id = id; if (type === 'number') { i.min = '0'; i.step = 'any'; i.inputMode = 'decimal'; } return i; };
    // 1) fermerni telefon yoki ism bo'yicha qidirish
    const q = inp('search', "Telefon (+998...) yoki ism, kamida 3 belgi", 'op-q'); q.autocomplete = 'off';
    const found = el('div', 'space-y-1'); found.id = 'op-found';
    const chosen = el('p', 'text-sm font-bold text-emerald-300'); chosen.id = 'op-chosen'; chosen.textContent = T('Fermer tanlanmagan');
    let farmerPhone = '', timer = null;
    q.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(async function () {
            const v = q.value.trim();
            if (v.length < 3) { found.replaceChildren(); return; }
            try {
                const rows = await authed('GET', '/admin/operator-products/farmers?q=' + encodeURIComponent(v));
                if (!rows.length) { found.replaceChildren(el('p', 'text-xs text-slate-400', T('Fermer topilmadi'))); return; }
                found.replaceChildren.apply(found, rows.map(function (r) {
                    const b = el('button', 'w-full text-left px-3 py-2 rounded-xl border border-white/10 hover:border-emerald-500/50 text-sm text-slate-200'); b.type = 'button'; b.dataset.phone = r.phone;
                    b.textContent = (r.fullName || '') + ' · ' + r.phone + (r.farmName ? ' · ' + r.farmName : '') + (r.region ? ' · ' + r.region : '');
                    b.addEventListener('click', function () { farmerPhone = r.phone; chosen.textContent = T('Tanlangan fermer') + ': ' + (r.fullName || '') + ' · ' + r.phone; found.replaceChildren(); });
                    return b;
                }));
            } catch (err) { admErrToast(err); }
        }, 300);
    });
    card.appendChild(lab('Fermer', q)); card.appendChild(found); card.appendChild(chosen);
    // 2) mahsulot
    const name = inp('text', 'Masalan: Pomidor', 'op-name'); name.maxLength = 100;
    const cat = el('select', 'auth-input'); cat.id = 'op-cat';
    ['Sabzavot', 'Meva', 'Poliz', 'Don', 'Boshqa'].forEach(function (c) { const o = el('option', '', T(c)); o.value = c; cat.appendChild(o); });
    const qty = inp('number', '1000', 'op-qty'), price = inp('number', '3000', 'op-price');
    const kind = el('select', 'auth-input'); kind.id = 'op-kind';
    [['', 'Qadoq tanlanmagan'], ['BAG', 'Oddiy qop'], ['CRATE', 'Oddiy yashik'], ['STANDARD_CRATE', 'Standart yashik']].forEach(function (o) { const op = el('option', '', T(o[1])); op.value = o[0]; kind.appendChild(op); });
    const pBag = inp('number', '4000', 'op-pbag'), pCrate = inp('number', '4200', 'op-pcrate'), pStd = inp('number', '4400', 'op-pstd');
    const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-3');
    [lab('Mahsulot nomi', name), lab('Toifa', cat), lab('Miqdor (kg)', qty), lab("Narx (so'm/kg)", price), lab('Qadoq turi', kind), lab("Oddiy qopda (so'm/kg)", pBag), lab("Oddiy yashikda (so'm/kg)", pCrate), lab("Standart yashikda (so'm/kg)", pStd)]
        .forEach(function (n) { n.firstChild.textContent = T(n.firstChild.textContent); grid.appendChild(n); });
    card.appendChild(grid);
    card.appendChild(el('p', 'text-xs text-slate-400', T("QR-pasport faqat standart yashikdagi e'lonlar uchun beriladi.")));
    const submit = el('button', 'w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold py-3 rounded-2xl'); submit.type = 'submit'; submit.id = 'op-submit';
    submit.appendChild(el('i', 'fa-solid fa-check')); submit.appendChild(el('span', '', T("E'lonni fermer nomidan joylash")));
    card.appendChild(submit);
    card.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!farmerPhone) { showToast(T('Avval fermerni tanlang'), 3500); return; }
        if (name.value.trim().length < 2 || !(Number(qty.value) > 0) || !(Number(price.value) > 0)) { showToast(T("Nom, miqdor va narxni to'ldiring"), 3500); return; }
        const product = { name: name.value.trim(), category: cat.value, quantityKg: Number(qty.value), pricePerKg: Number(price.value) };
        if (kind.value) product.packagingKind = kind.value;
        [['priceBagPerKg', pBag], ['priceCratePerKg', pCrate], ['priceStdCratePerKg', pStd]].forEach(function (r) { if (Number(r[1].value) > 0) product[r[0]] = Number(r[1].value); });
        submit.disabled = true;
        try { await authed('POST', '/admin/operator-products', { farmerPhone: farmerPhone, product: product }); showToast(T("E'lon fermer nomidan joylandi"), 3500); again(); }
        catch (err) { admErrToast(err); submit.disabled = false; }
    });
    nodes.push(card);
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Ochiq nizolar va yuklash dalili (operator) -----
const adm$ = function (n) { return Number(n || 0).toLocaleString('ru-RU', { maximumFractionDigits: 0 }); };
function admPhotoRow(label, urls) {
    const box = el('div', 'space-y-1');
    box.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-slate-500 font-bold', T(label) + ' (' + (urls || []).length + ')'));
    const row = el('div', 'flex gap-2 flex-wrap');
    (urls || []).forEach(function (u) {
        const a = el('a', 'block'); a.href = API_URL + u; a.target = '_blank'; a.rel = 'noopener';
        const im = el('img', 'w-24 h-24 object-cover rounded-xl border border-white/10'); im.src = API_URL + u; im.alt = T(label); im.loading = 'lazy'; a.appendChild(im); row.appendChild(a);
    });
    if (!(urls || []).length) row.appendChild(el('span', 'text-xs text-slate-500', '—'));
    box.appendChild(row); return box;
}
async function renderAdmDisputes(user) {
    const again = function () { renderAdmDisputes(user); };
    const disputes = await admLoad(user, '', '/deals/admin/disputes', null, again);
    if (!disputes) return;
    let waiting = []; try { waiting = await authed('GET', '/deals/admin/awaiting-loading'); } catch (e) { waiting = []; }
    const nodes = [admHead('Ochiq nizolar', again)];
    nodes.push(el('p', 'text-sm text-slate-400', T("Nizo — xaridor sifat bo'yicha e'tiroz bergan bitim. Yuklash va qabul rasmlarini solishtiring, qarorni sabab bilan yozing.")));
    if (!disputes.length) nodes.push(el('div', 'glass rounded-2xl border border-white/10 p-6 text-center text-slate-400', T('Ochiq nizolar yo\'q')));
    disputes.forEach(function (d) {
        const card = el('article', 'glass rounded-2xl border border-white/10 p-5 space-y-3'); card.dataset.dispute = d.id;
        const top = el('div', 'flex flex-wrap items-start justify-between gap-2');
        top.appendChild(el('h4', 'font-extrabold text-white text-lg', d.productName + ' · ' + adm$(d.quantityKg) + ' kg'));
        top.appendChild(el('span', 'text-xs font-bold px-3 py-1 rounded-full border border-amber-500/40 text-amber-300', T('Bitim') + ' #' + d.id.slice(0, 8)));
        card.appendChild(top);
        const info = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-300');
        info.appendChild(el('div', '', T('Fermer') + ': ' + d.farmer.name + ' · ' + d.farmer.phone));
        info.appendChild(el('div', '', T('Xaridor') + ': ' + d.market.name + ' · ' + d.market.phone));
        info.appendChild(el('div', 'font-bold text-emerald-300', T('Summa') + ': ' + adm$(d.totalAmount) + " so'm"));
        info.appendChild(el('div', '', T('Ruxsat etilgan nobud') + ': ' + d.allowedSpoilagePercent + '% · ' + T("Xaridor da'vosi") + ': ' + d.disputeSpoilagePercent + '%'));
        card.appendChild(info);
        if (d.disputeNote) card.appendChild(el('p', 'text-sm text-slate-300 italic', '«' + d.disputeNote + '»'));
        const photos = el('div', 'grid grid-cols-1 md:grid-cols-2 gap-4'); // yuklash va qabul rasmlari yonma-yon
        photos.appendChild(admPhotoRow('Yuklashdagi rasmlar', d.loadingPhotos)); photos.appendChild(admPhotoRow('Qabuldagi dalil rasmlari', d.deliveryPhotos));
        card.appendChild(photos);
        const note = el('textarea', 'auth-input w-full'); note.rows = 2; note.maxLength = 500; note.placeholder = T('Qaror sababi / izoh (majburiy)'); note.setAttribute('aria-label', T('Qaror sababi / izoh (majburiy)'));
        const refund = el('input', 'auth-input'); refund.type = 'number'; refund.min = '0'; refund.step = 'any'; refund.inputMode = 'decimal'; refund.placeholder = T("Xaridorga qaytariladigan summa (so'm)"); refund.setAttribute('aria-label', T("Xaridorga qaytariladigan summa (so'm)"));
        card.appendChild(note); card.appendChild(refund);
        const btns = el('div', 'flex flex-wrap gap-2');
        const act = function (kind, label, cls) {
            const b = el('button', 'flex-1 min-w-[12rem] px-4 py-3 rounded-xl text-sm font-extrabold border transition disabled:opacity-50 ' + cls, T(label)); b.type = 'button'; b.dataset.kind = kind;
            b.addEventListener('click', async function () {
                if (note.value.trim().length < 3) { showToast(T('Qaror sababini yozing'), 3500); note.focus(); return; }
                if (kind === 'PARTIAL' && !(Number(refund.value) > 0)) { showToast(T('Qaytariladigan summani kiriting'), 3500); refund.focus(); return; }
                if (!window.confirm(T('Qarorni tasdiqlaysizmi? Uni qaytarib bo\'lmaydi.'))) return;
                b.disabled = true;
                try { await authed('POST', '/deals/' + d.id + '/dispute/resolve', kind === 'FULL' ? { kind: kind, note: note.value.trim() } : { kind: kind, note: note.value.trim(), refundAmount: Number(refund.value) }); showToast(T('Nizo hal qilindi'), 3500); again(); }
                catch (err) { admErrToast(err); b.disabled = false; }
            });
            btns.appendChild(b);
        };
        act('FULL', 'Fermer foydasiga hal qilish', 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25');
        act('PARTIAL', 'Xaridor foydasiga / qisman hal qilish', 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25');
        card.appendChild(btns);
        nodes.push(card);
    });
    // ----- Qo'lda qaytarish kerak (qoldiqdan oshgan nizo qaytarishi / bekor qilingan bitim bo'nagi) -----
    let manual = []; try { manual = await authed('GET', '/deals/admin/manual-refunds'); } catch (e) { manual = []; }
    nodes.push(el('h3', 'text-xl font-extrabold text-white pt-2', T("Qo'lda qaytarish kerak")));
    nodes.push(el('p', 'text-sm text-slate-400', T("Xaridorga pulni o'zingiz qaytaring, so'ng kim, qachon, qayerga qaytarganingizni (yoki chek havolasini) yozib yoping.")));
    if (!manual.length) nodes.push(el('div', 'glass rounded-2xl border border-white/10 p-4 text-center text-slate-400', T("Qo'lda qaytarish kutilmayapti")));
    manual.forEach(function (m) {
        const c = el('article', 'glass rounded-2xl border border-rose-500/30 p-4 space-y-2'); c.dataset.manualRefund = m.id;
        c.appendChild(el('h4', 'font-extrabold text-white', m.productName + ' · ' + adm$(m.quantityKg) + ' kg'));
        c.appendChild(el('p', 'text-lg font-extrabold text-rose-300', T('Qaytarish summasi') + ': ' + adm$(m.amount) + " so'm"));
        c.appendChild(el('p', 'text-sm text-slate-300', T('Xaridor') + ': ' + m.market.name + ' · ' + m.market.phone));
        if (m.reason) c.appendChild(el('p', 'text-xs text-slate-400', m.reason));
        const note = el('textarea', 'auth-input w-full'); note.rows = 2; note.maxLength = 500; note.placeholder = T("Kim, qachon, qayerga qaytardi / chek havolasi (majburiy)"); note.setAttribute('aria-label', T("Kim, qachon, qayerga qaytardi / chek havolasi (majburiy)"));
        const b = el('button', 'w-full px-4 py-3 rounded-xl text-sm font-extrabold border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50', T("Qo'lda qaytarildi")); b.type = 'button'; b.dataset.action = 'manual-refund-done';
        b.addEventListener('click', async function () {
            if (note.value.trim().length < 3) { showToast(T("Izohni yozing: kim, qachon, qayerga qaytardi"), 3500); note.focus(); return; }
            b.disabled = true;
            try { await authed('POST', '/deals/' + m.id + '/manual-refund/complete', { note: note.value.trim() }); showToast(T("Qo'lda qaytarish yopildi"), 3500); again(); }
            catch (err) { admErrToast(err); b.disabled = false; }
        });
        c.appendChild(note); c.appendChild(b); nodes.push(c);
    });
    nodes.push(el('h3', 'text-xl font-extrabold text-white pt-2', T('Yuklash dalili kutilayotgan bitimlar')));
    nodes.push(el('p', 'text-sm text-slate-400', T("Bo'nak to'langan, lekin yuklash rasmlari yuborilmagan: fermer dalada bo'lsa, operator fermer nomidan yuboradi.")));
    if (!waiting.length) nodes.push(el('div', 'glass rounded-2xl border border-white/10 p-4 text-center text-slate-400', T('Hammasi yuborilgan')));
    waiting.forEach(function (w) {
        const c = el('article', 'glass rounded-2xl border border-white/10 p-4 space-y-2'); c.dataset.awaiting = w.id;
        c.appendChild(el('h4', 'font-extrabold text-white', w.productName + ' · ' + adm$(w.quantityKg) + ' kg'));
        c.appendChild(el('p', 'text-sm text-slate-300', T('Fermer') + ': ' + w.farmer.name + ' · ' + w.farmer.phone));
        if (window.DealFlow) c.appendChild(window.DealFlow.mountById(w.id, { role: 'ADMIN', onChange: again }));
        nodes.push(c);
    });
    // ----- Yuborilmagan Telegram xabarlari -----
    let failed = []; try { failed = await authed('GET', '/admin/notifications/failed'); } catch (e) { failed = []; }
    if (failed.length) {
        const fc = el('div', 'glass rounded-2xl border border-rose-500/30 p-4 space-y-2'); fc.dataset.failedNotifications = String(failed.length);
        fc.appendChild(el('h3', 'text-lg font-extrabold text-white', T('Yuborilmagan xabarlar (Telegram)') + ': ' + failed.length));
        fc.appendChild(el('p', 'text-xs text-slate-400', failed.slice(0, 3).map(function (f) { return f.event + ' · ' + (f.lastError || ''); }).join(' | ')));
        const rb = el('button', 'px-4 py-3 rounded-xl text-sm font-extrabold border border-amber-500/50 bg-amber-500/15 text-amber-300 disabled:opacity-50', T('Qayta yuborish')); rb.type = 'button'; rb.dataset.action = 'retry-notifications';
        rb.addEventListener('click', async function () {
            // force: xabar aslida yetib borgan bo'lishi mumkin — foydalanuvchi ikki marta olishi mumkinligi haqida ogohlantiramiz
            if (!window.confirm(T("Diqqat: agar birinchi xabar aslida yetib borgan, lekin javob kelmagan bo'lsa, foydalanuvchi xabarni ikki marta olishi mumkin. Rostdan ham qayta yuborasizmi?"))) return;
            rb.disabled = true; try { const r = await authed('POST', '/admin/notifications/retry', { force: true }); showToast(T('Yuborildi') + ': ' + r.sent + ' / ' + r.retried, 3500); again(); } catch (err) { admErrToast(err); rb.disabled = false; } });
        fc.appendChild(rb); nodes.push(fc);
    }
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Yuklar -----
async function renderAdmShipments(user) {
    const f = admState.shipments;
    const d = await admLoad(user, '', '/admin/shipments' + whQuery({ status: f.status, page: f.page, limit: 15 }), null, function () { renderAdmShipments(user); });
    if (!d) return;
    const again = function () { renderAdmShipments(user); };
    const nodes = [admHead('Yuk tashish', again)];
    nodes.push(admFilterBar([admSelect([['', 'Barcha holatlar']].concat(Object.keys(SHIPMENT_STATUS).map(function (k) { return [k, SHIPMENT_STATUS[k].label]; })), f.status, function (v) { f.status = v; f.page = 1; again(); })]));
    nodes.push(admTable([
        ['Yuk', function (s) { return admName(s.cargoName, s.category + ' · ' + kg(s.weightKg) + (s.source === 'WAREHOUSE' ? ' · Omborxona' : '')); }],
        ["Yo'nalish", function (s) { return s.origin.region + ' → ' + s.destination.region; }],
        ['Fermer → Market', function (s) { return s.farmName + ' → ' + s.companyName; }],
        ['Haydovchi', function (s) { return s.driver ? admName(s.driver.fullName, s.driver.plateNumber) : '—'; }],
        ['Summa', function (s) { return s.price ? bdChips(s.price, 'ADMIN', function () { openShipmentPrice(s, 'ADMIN'); }) : '—'; }],
        ["To'lov", function (s) { return s.paymentStatus ? whPill(PAYMENT_STATUS[s.paymentStatus].short, PAYMENT_STATUS[s.paymentStatus].cls) : '—'; }],
        ['Holat', function (s) { return whPill(SHIPMENT_STATUS[s.status].label, SHIPMENT_STATUS[s.status].cls); }],
        ['Yangilangan', function (s) { return admDate(s.lastLocationAt || s.deliveredAt || s.createdAt); }]
    ], d.items, "Yuklar topilmadi."));
    nodes.push(admPager(d, function (p) { f.page = p; again(); }));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- To'lovlar -----
function admPaymentAction(p, kind) {
    const release = kind === 'release';
    openWhForm({
        title: release ? "Pulni fermerga o'tkazish" : 'Pulni qaytarish / bekor qilish', sub: p.order.productName + ' · ' + money(p.amount), icon: release ? 'fa-hand-holding-dollar' : 'fa-rotate-left', submit: 'Tasdiqlash',
        fields: [{ name: 'reason', label: 'Izoh (tranzaksiya tarixiga yoziladi)', type: 'textarea', maxLength: 300 },
            { name: 'ok', type: 'checkbox', label: "Bu amalni qaytarib bo'lmasligini tushunaman.", value: false }],
        onSubmit: function (v) {
            if (!v.ok) throw { messages: ['Amalni tasdiqlash uchun katakchani belgilang.'] };
            return authed('POST', '/payments/' + kind, { bookingId: p.bookingId, reason: v.reason });
        },
        done: release ? "Mablag' fermerga o'tkazildi." : 'Buyurtma bekor qilindi / mablag\' qaytarildi.'
    });
}
async function renderAdmPayments(user) {
    const list = await admLoad(user, '', '/payments', null, function () { renderAdmPayments(user); });
    if (!list) return;
    const again = function () { renderAdmPayments(user); };
    const sum = function (st) { return list.filter(function (p) { return p.status === st; }).reduce(function (s, p) { return s + Number(p.amount); }, 0); };
    const nodes = [admHead("To'lov tranzaksiyalari", again, [excelButton('/reports/admin.xlsx', XLSX_NAME('admin', new Date().toISOString().slice(0, 10)))])];
    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
    stats.appendChild(statCard('fa-hourglass-half', "To'lov kutilmoqda", money(sum('PENDING')), 'text-amber-400'));
    stats.appendChild(statCard('fa-shield-halved', "Kafolat hisobida", money(sum('HELD')), 'text-blue-400'));
    stats.appendChild(statCard('fa-circle-check', "To'langan", money(sum('RELEASED')), 'text-emerald-400'));
    stats.appendChild(statCard('fa-rotate-left', 'Qaytarilgan', money(sum('REFUNDED')), 'text-rose-400'));
    nodes.push(stats);
    const items = admState.payments === 'ALL' ? list : list.filter(function (p) { return p.status === admState.payments; });
    nodes.push(admFilterBar([admSelect([['ALL', 'Barcha holatlar']].concat(Object.keys(PAYMENT_STATUS).map(function (k) { return [k, PAYMENT_STATUS[k].short]; })), admState.payments, function (v) { admState.payments = v; again(); })]));
    nodes.push(admTable([
        ['Buyurtma', function (p) { return admName(p.order.productName, kg(p.order.quantityKg) + ' × ' + money(p.order.pricePerKg) + (p.source === 'WAREHOUSE' ? ' · Omborxona' : '')); }],
        ['Fermer → Market', function (p) { return (p.farmer ? p.farmer.name : '—') + ' → ' + (p.market ? p.market.name : '—'); }],
        ['Summa', function (p) { return bdChips(p.breakdown, 'ADMIN', function () { openPaymentDetail(p, 'ADMIN'); }); }],
        ['Holat', function (p) { return whPill(PAYMENT_STATUS[p.status].short, PAYMENT_STATUS[p.status].cls, PAYMENT_STATUS[p.status].icon); }],
        ['Yuk', function (p) { return p.shipmentStatus ? (SHIPMENT_STATUS[p.shipmentStatus] || { label: ((typeof LOCAL_STATUS !== 'undefined' && LOCAL_STATUS[p.shipmentStatus]) || {}).short || p.shipmentStatus }).label : '—'; }],
        ['Yangilangan', function (p) { return admDate(p.updatedAt); }],
        ['Amallar', function (p) {
            const b = [admBtn('fa-receipt', 'Chek', function () { openPaymentDetail(p, 'ADMIN'); })];
            if (p.actions.canRelease) b.push(admBtn('fa-hand-holding-dollar', "Fermerga o'tkazish", function () { admPaymentAction(p, 'release'); }, 'ok'));
            if (p.actions.canRefund) b.push(admBtn('fa-rotate-left', p.status === 'PENDING' ? 'Bekor qilish' : 'Qaytarish', function () { admPaymentAction(p, 'refund'); }, 'danger'));
            return b.length ? admActions(b) : '—';
        }]
    ], items, "To'lovlar topilmadi."));
    if (list.length >= 200) nodes.push(el('p', 'text-xs text-slate-500 text-center', "Eng so'nggi 200 ta tranzaksiya ko'rsatildi."));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Sharhlar (moderatsiya) -----
async function renderAdmReviews(user) {
    const f = admState.reviews;
    const d = await admLoad(user, '', '/admin/reviews' + whQuery({ state: f.state, page: f.page, limit: 15 }), null, function () { renderAdmReviews(user); });
    if (!d) return;
    const again = function () { renderAdmReviews(user); };
    const nodes = [admHead('Sharhlar', again)];
    nodes.push(el('p', 'text-sm text-slate-400', "Yashirilgan sharh asosiy sahifada ko'rinmaydi. Spam yoki nomaqbul sharhlarni yashiring yoki o'chiring."));
    nodes.push(admFilterBar([admSelect([['', 'Barcha sharhlar'], ['approved', 'Ochiq'], ['hidden', 'Yashirilgan']], f.state, function (v) { f.state = v; f.page = 1; again(); })]));
    nodes.push(admTable([
        ['Muallif', function (r) { return admName(r.author.fullName, ADM_ROLE_LABEL[r.role] + ' · ' + r.author.phone); }],
        ['Baho', function (r) { return starRow(r.rating); }],
        ['Izoh', function (r) { const x = el('div', 'max-w-xs sm:max-w-md whitespace-normal break-words text-slate-300'); x.textContent = r.comment; return x; }],
        ['Holat', function (r) { return r.isApproved ? whPill('Ochiq', 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30') : whPill('Yashirin', 'bg-slate-500/20 text-slate-300 border-slate-500/30'); }],
        ['Sana', function (r) { return admDate(r.createdAt); }],
        ['Amallar', function (r) {
            return admActions([
                admBtn(r.isApproved ? 'fa-eye-slash' : 'fa-eye', r.isApproved ? 'Yashirish' : "Ko'rsatish", async function () {
                    try { await authed('PATCH', '/admin/reviews/' + r.id, { isApproved: !r.isApproved }); again(); refreshLiveReviews(true); } catch (err) { admErrToast(err); }
                }, r.isApproved ? undefined : 'ok'),
                admBtn('fa-trash', "O'chirish", async function () {
                    if (!window.confirm(T("Sharhni butunlay o'chirasizmi?"))) return;
                    try { await authed('DELETE', '/admin/reviews/' + r.id); showToast("Sharh o'chirildi."); again(); refreshLiveReviews(true); } catch (err) { admErrToast(err); }
                }, 'danger')]);
        }]
    ], d.items, 'Sharhlar topilmadi.'));
    nodes.push(admPager(d, function (pg) { f.page = pg; again(); }));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Sayt sozlamalari -----
async function renderAdmSettings(user) {
    const s = await admLoad(user, '', '/admin/settings', null, function () { renderAdmSettings(user); });
    if (!s) return;
    const nodes = [admHead('Sayt sozlamalari', function () { renderAdmSettings(user); })];
    nodes.push(el('p', 'text-sm text-slate-400', "Bu yerdagi o'zgarishlar saytning yuqori paneli va pastki qismida (footer) darhol ko'rinadi."));
    const form = el('form', 'glass rounded-3xl border border-white/10 p-6 space-y-5');
    form.noValidate = true;
    const alertBox = el('div', 'hidden'); alertBox.setAttribute('role', 'alert');
    form.appendChild(alertBox);
    const inputs = {};
    const addField = function (parent, name, label, value, o) {
        o = o || {};
        const wrap = el('div', o.cls || '');
        const lab = el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', label);
        const inp = o.textarea ? el('textarea', 'auth-input') : el('input', 'auth-input');
        if (o.textarea) inp.rows = 3;
        inp.id = lab.htmlFor = 'set-' + name;
        inp.value = value || '';
        if (o.placeholder) inp.placeholder = o.placeholder;
        inp.maxLength = o.max || 200;
        wrap.appendChild(lab); wrap.appendChild(inp);
        if (o.hint) wrap.appendChild(el('p', 'text-[11px] text-slate-500 mt-1.5', o.hint));
        parent.appendChild(wrap);
        inputs[name] = inp;
    };
    const group = function (title) { const g = el('div', 'space-y-4'); g.appendChild(el('h3', 'font-extrabold text-white', title)); const grid = el('div', 'grid grid-cols-1 sm:grid-cols-2 gap-4'); g.appendChild(grid); form.appendChild(g); return grid; };

    let grid = group('Aloqa');
    addField(grid, 'siteName', 'Sayt nomi', s.siteName, { max: 60 });
    addField(grid, 'supportEmail', 'Email', s.supportEmail, { placeholder: 'info@agrargo.uz', max: 120 });
    addField(grid, 'callCenterPhones', 'Call-center telefonlari', (s.callCenterPhones || []).join('\n'), { textarea: true, cls: 'sm:col-span-2', hint: 'Har bir raqam yangi qatordan (1 tadan 5 tagacha). Birinchisi sayt tepasida ko\'rsatiladi.', max: 300 });
    grid = group('Ijtimoiy tarmoqlar');
    addField(grid, 'telegramHandle', 'Telegram nomi', s.telegramHandle, { placeholder: '@agrargobot', max: 33 });
    addField(grid, 'telegramUrl', 'Telegram havolasi', s.telegramUrl, { placeholder: 'https://t.me/agrargobot' });
    addField(grid, 'instagramUrl', 'Instagram havolasi', s.instagramUrl, { placeholder: 'https://instagram.com/...' });
    addField(grid, 'facebookUrl', 'Facebook havolasi', s.facebookUrl, { placeholder: 'https://facebook.com/...' });
    addField(grid, 'youtubeUrl', 'YouTube havolasi', s.youtubeUrl, { placeholder: 'https://youtube.com/@...', cls: 'sm:col-span-2' });
    grid.parentNode.appendChild(el('p', 'text-[11px] text-slate-500', "Havolalar faqat https:// bilan boshlanishi kerak. Bo'sh qoldirilsa, belgi saytda ko'rinmaydi."));
    grid = group('Ish vaqti (har bir til uchun)');
    ['uz', 'ru', 'en'].forEach(function (l) { addField(grid, 'hours_' + l, l.toUpperCase(), (s.workingHours || {})[l], { max: 120 }); });
    grid = group('Manzil (har bir til uchun)');
    ['uz', 'ru', 'en'].forEach(function (l) { addField(grid, 'addr_' + l, l.toUpperCase(), (s.address || {})[l], { max: 120 }); });
    grid = group('Omborxona joylashuvi (yuk tashish boshlanadigan nuqta)');
    const regWrap = el('div');
    regWrap.appendChild(el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', 'Viloyat'));
    const regSel = el('select', 'auth-input');
    regSel.id = 'set-warehouseRegion';
    REGIONS.forEach(function (r) { regSel.appendChild(new Option(r, r)); });
    regSel.value = REGIONS.indexOf(s.warehouseRegion) !== -1 ? s.warehouseRegion : REGIONS[0];
    regWrap.appendChild(regSel);
    grid.appendChild(regWrap);
    inputs.warehouseRegion = regSel;
    addField(grid, 'warehouseDistrict', 'Tuman / shahar', s.warehouseDistrict, { max: 80 });
    addField(grid, 'warehouseAddress', "Aniq manzil", s.warehouseAddress, { cls: 'sm:col-span-2', max: 150, hint: "Haydovchi omborxona yukini shu manzildan oladi. Yangi buyurtmalar uchun amal qiladi." });

    const submit = el('button', 'auth-submit w-full sm:w-auto sm:px-10 bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-60 text-slate-950 font-extrabold py-3.5 rounded-2xl transition shadow-xl shadow-emerald-500/30 flex items-center justify-center gap-2.5');
    submit.type = 'submit'; submit.appendChild(el('i', 'fa-solid fa-floppy-disk')); submit.appendChild(el('span', '', 'Saqlash'));
    form.appendChild(submit);
    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAuthAlert(alertBox);
        const v = function (k) { return inputs[k].value.trim(); };
        const nullable = function (k) { return v(k) === '' ? null : v(k); };
        const phones = inputs.callCenterPhones.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        const body = {
            siteName: v('siteName'), callCenterPhones: phones, supportEmail: nullable('supportEmail'), telegramHandle: nullable('telegramHandle'),
            telegramUrl: nullable('telegramUrl'), instagramUrl: nullable('instagramUrl'), facebookUrl: nullable('facebookUrl'), youtubeUrl: nullable('youtubeUrl'),
            workingHours: { uz: v('hours_uz'), ru: v('hours_ru'), en: v('hours_en') }, address: { uz: v('addr_uz'), ru: v('addr_ru'), en: v('addr_en') },
            warehouseRegion: v('warehouseRegion'), warehouseDistrict: v('warehouseDistrict'), warehouseAddress: nullable('warehouseAddress')
        };
        setLoading(form, true);
        try {
            const row = await authed('PUT', '/admin/settings', body);
            applySiteSettings(row);
            showAuthAlert("Saqlandi. O'zgarishlar saytda darhol ko'rinadi.", 'success', alertBox);
            showToast('Sayt sozlamalari yangilandi.');
        } catch (err) {
            if (err.status !== 401) showAuthAlert(err.messages, 'error', alertBox);
        } finally { setLoading(form, false); }
    });
    nodes.push(form);
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// ----- Audit jurnali -----
async function renderAdmAudit(user) {
    const f = admState.audit;
    const d = await admLoad(user, '', '/admin/audit' + whQuery({ entity: f.entity, page: f.page, limit: 25 }), null, function () { renderAdmAudit(user); });
    if (!d) return;
    const again = function () { renderAdmAudit(user); };
    const nodes = [admHead('Audit jurnali', again)];
    nodes.push(admFilterBar([admSelect([['', 'Hammasi'], ['user', 'Foydalanuvchilar'], ['product', "E'lonlar"], ['settings', 'Sozlamalar'], ['warehouse', 'Omborxona'], ['payments', "To'lovlar"]], f.entity, function (v) { f.entity = v; f.page = 1; again(); })]));
    nodes.push(admTable([
        ['Vaqt', function (a) { return admDate(a.createdAt); }],
        ['Kim', function (a) { return admName(a.actorName, ADM_ROLE_LABEL[a.actorRole] || a.actorRole); }],
        ['Amal', function (a) { const c = el('code', 'text-xs text-emerald-300 break-all'); c.textContent = a.action; return c; }],
        ["Ob'ekt", function (a) { return a.entity + (a.entityId ? ' · ' + a.entityId.slice(0, 8) : ''); }],
        ['Tafsilot', function (a) { if (!a.details) return '—'; const c = el('code', 'text-[11px] text-slate-400 break-all'); c.textContent = JSON.stringify(a.details); return c; }]
    ], d.items, "Jurnal bo'sh."));
    nodes.push(admPager(d, function (p) { f.page = p; again(); }));
    dashContent.replaceChildren.apply(dashContent, nodes);
}
