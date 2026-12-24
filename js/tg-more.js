/* ===== Telegram Mini App: «Xizmatlar» — saytdagi qolgan bo'limlar (Profil ichida) =====
 * Bozor narxlari, Yangiliklar + AI tahlil, Qo'llanma, To'lovlar/Daromad, Keshbek, Obuna, Badjlar/Reyting, Agro-Store, Mahalliy bozor (katalog, savat, buyurtmalar).
 * tg-app.js window.TGApp orqali api/navigatsiya/yordamchilarni beradi. Matnlar sayt bilan bir xil o'zbekcha kalitlar (i18n: T). */
(function () {
    'use strict';
    var A = null; // TGApp
    var T = function (k) { var a = Array.prototype.slice.call(arguments, 1); return window.T ? window.T.apply(null, [k].concat(a)) : String(k).replace(/\{(\d+)\}/g, function (_, n) { return a[+n] === undefined ? '' : a[+n]; }); };
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
    function lang() { return (window.I18N && window.I18N.lang) || 'uz'; }
    function fmt(n) { return Number(n || 0).toLocaleString('ru-RU'); }
    function dt(iso) { try { return new Date(iso).toLocaleDateString(lang() === 'uz' ? 'ru-RU' : lang(), { day: '2-digit', month: '2-digit', year: 'numeric' }); } catch (e) { return ''; } }
    function view() { return document.getElementById('tg-view'); }
    function pick(o, base) { return (o && (o[base + (lang() === 'ru' ? 'Ru' : lang() === 'en' ? 'En' : 'Uz')] || o[base + 'Uz'])) || ''; }
    function msg(e) { return (e && e.messages && e.messages[0]) || (e && e.message) || T('Xatolik yuz berdi'); }
    function card(cls) { return el('div', 'tg-card' + (cls ? ' ' + cls : '')); }
    function load(box, fn) { box.replaceChildren(el('div', 'tg-skel'), el('div', 'tg-skel')); return fn().catch(function (e) { box.replaceChildren(A.failed(function () { load(box, fn); })); throw e; }); }

    // ---------- Navigatsiya: har bir ekran o'z "orqaga"iga ega ----------
    var SCREENS = {};
    function show(id, arg) {
        var s = SCREENS[id]; if (!s) return;
        A.S.backStack.length = 0;
        A.pushBack(function () { if (s.parent) show(s.parent); else A.go('me'); });
        var v = view(); v.replaceChildren(); window.scrollTo(0, 0);
        var h = el('div', 'tg-h'); h.appendChild(el('h2', '', T(s.title))); v.appendChild(h);
        s.render(v, arg);
    }
    function role() { return A.S.user && A.S.user.role; }
    var BUYER = function () { return role() === 'CONSUMER' || role() === 'MARKET'; };

    // ---------- Bozor narxlari ----------
    SCREENS.prices = { title: 'Bozor narxlari', render: function (v) {
        var q = el('input', 'tg-input'); q.type = 'search'; q.placeholder = T('Mahsulot yoki bozor nomi...'); q.setAttribute('aria-label', T('Qidirish')); v.appendChild(q);
        var list = el('div', 'mo-list'); v.appendChild(list); var rows = [];
        function paint() {
            var s = q.value.trim().toLowerCase(), r = rows.filter(function (x) { return !s || (x.productName + ' ' + x.marketName).toLowerCase().indexOf(s) !== -1; });
            if (!r.length) return list.replaceChildren(A.empty(T('Narxlar hali kiritilmagan')));
            list.replaceChildren.apply(list, r.map(function (p) {
                var c = card('mo-row'), l = el('div', 'mo-grow'); l.appendChild(el('b', '', p.productName)); l.appendChild(el('small', '', p.marketName)); c.appendChild(l);
                var rt = el('div', 'mo-end'); rt.appendChild(el('b', '', T("Bugun: {0} so'm", fmt(p.priceToday)))); rt.appendChild(el('small', '', T("Kecha: {0} so'm", fmt(p.priceYesterday))));
                var pc = Number(p.changePercent) || 0; rt.appendChild(el('em', pc > 0 ? 'mo-up' : pc < 0 ? 'mo-dn' : '', (pc > 0 ? '▲ ' : pc < 0 ? '▼ ' : '• ') + Math.abs(pc).toFixed(1) + '%')); c.appendChild(rt); return c;
            }));
        }
        load(list, function () { return A.api('GET', '/market-prices').then(function (r) { rows = r; paint(); }); }); q.oninput = paint;
    } };

    // ---------- Yangiliklar + AI tahlil ----------
    SCREENS.news = { title: 'Yangiliklar va AI Tahlil', render: function (v) {
        var chips = el('div', 'mo-chips'), list = el('div', 'mo-list'), more = el('button', 'tg-btn tg-btn-block', T("Ko'proq ko'rsatish")); more.type = 'button';
        v.appendChild(chips); v.appendChild(list); v.appendChild(more);
        var st = { region: '', limit: 10 };
        async function go() {
            list.replaceChildren(el('div', 'tg-skel'), el('div', 'tg-skel'));
            try {
                var d = await A.api('GET', '/news?limit=' + st.limit + (st.region ? '&region=' + encodeURIComponent(st.region) : ''));
                if (!chips.childNodes.length) ['', ].concat(d.regions || []).forEach(function (r) { var b = el('button', 'tg-fc', r ? r : T('Barchasi')); b.type = 'button'; b.setAttribute('aria-pressed', String(r === st.region)); b.onclick = function () { st.region = r; st.limit = 10; Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', String(x === b)); }); go(); }; chips.appendChild(b); });
                more.hidden = d.items.length < st.limit || st.limit >= 50;
                if (!d.items.length) return list.replaceChildren(A.empty(T("Hozircha yangiliklar yo'q")));
                list.replaceChildren.apply(list, d.items.map(function (n) {
                    var c = card('mo-news'); c.appendChild(el('h4', '', pick(n, 'title')));
                    var meta = el('div', 'mo-meta'); meta.appendChild(A.chip(n.category || 'NEWS', 'green')); if (n.region) meta.appendChild(el('span', '', n.region)); meta.appendChild(el('span', '', dt(n.publishedAt))); c.appendChild(meta);
                    c.appendChild(el('p', 'tg-muted', pick(n, 'summary')));
                    var ai = n.aiInsight; var txt = ai && (ai[lang()] || ai.uz); if (txt) { var b = el('div', 'mo-ai'); b.appendChild(el('b', '', T('✨ AI Agro-Tahlil va Maslahat'))); b.appendChild(el('p', '', txt)); c.appendChild(b); }
                    if (n.sourceUrl && /^https:\/\//.test(n.sourceUrl)) { var a = el('a', 'mo-src', (n.sourceName || T('Manba')) + ' ↗'); a.href = n.sourceUrl; a.target = '_blank'; a.rel = 'noopener noreferrer'; c.appendChild(a); }
                    return c;
                }));
            } catch (e) { list.replaceChildren(A.failed(go)); }
        }
        more.onclick = function () { st.limit += 10; go(); }; go();
    } };

    // ---------- Qo'llanma ----------
    SCREENS.guide = { title: "Qo'llanma", render: function (v) {
        var box = el('div'); v.appendChild(box);
        load(box, function () { return A.api('GET', '/guide?lang=' + lang(), undefined, { anon: true }).then(function (g) {
            var roles = g.roles || [], cur = roles.some(function (r) { return r.role === role(); }) ? role() : (roles[0] && roles[0].role);
            var chips = el('div', 'mo-chips'), body = el('div', 'mo-list');
            function paint() {
                Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.r === cur)); });
                var r = roles.filter(function (x) { return x.role === cur; })[0]; if (!r) return body.replaceChildren();
                var out = [el('p', 'tg-muted', r.intro)];
                (r.topics || []).forEach(function (t, ti) {
                    var it = el('div', 'mo-acc' + (ti === 0 ? ' is-open' : '')), b = el('button', 'mo-acc-b'); b.type = 'button'; b.appendChild(el('span', '', t.title)); b.appendChild(el('i', '', '⌄'));
                    var inner = el('div', 'mo-acc-p'); var ol = el('ol', 'mo-steps'); (t.steps || []).forEach(function (s) { var li = el('li'); li.appendChild(el('b', '', s.title)); li.appendChild(el('p', '', s.text)); ol.appendChild(li); }); inner.appendChild(ol);
                    b.onclick = function () { it.classList.toggle('is-open'); }; it.appendChild(b); it.appendChild(inner); out.push(it);
                });
                body.replaceChildren.apply(body, out);
            }
            roles.forEach(function (r) { var b = el('button', 'tg-fc', r.title); b.type = 'button'; b.dataset.r = r.role; b.onclick = function () { cur = r.role; paint(); }; chips.appendChild(b); });
            box.replaceChildren(chips, body); paint();
        }); });
    } };

    // ---------- To'lovlar / Daromad ----------
    var PAY = { HELD: ["Kafolat hisobida", 'gold'], RELEASED: ["To'langan", 'green'], REFUNDED: ['Qaytarilgan', 'red'], PENDING: ['Kutilmoqda', 'gold'], PAYMENT_REVIEW: ["To'lov ko'rib chiqilmoqda", 'gold'], PAYMENT_REJECTED: ["To'lov tasdiqlanmadi", 'red'], FAILED: ['Xatolik', 'red'] };
    SCREENS.money = { title: "Moliya va To'lovlar", render: function (v) {
        var box = el('div', 'mo-list'); v.appendChild(box);
        load(box, async function () {
            if (role() === 'DRIVER') {
                var s = (await A.api('GET', '/shipments/mine')).filter(function (x) { return x.status === 'DELIVERED'; });
                var sum = s.reduce(function (a, x) { return a + (x.agreedDeliveryFee || (x.price && x.price.deliveryFee) || 0); }, 0);
                var t = card('mo-sum'); t.appendChild(el('small', '', T('Ishlab topilgan'))); t.appendChild(el('b', '', A.money(sum))); t.appendChild(el('small', '', T('Jami') + ': ' + s.length));
                var rows = s.map(function (x) { var c = card('mo-row'), l = el('div', 'mo-grow'); l.appendChild(el('b', '', (x.cargoName || x.productName || T('Yuk')) + '')); l.appendChild(el('small', '', ((x.origin && x.origin.region) || '') + ' → ' + ((x.destination && x.destination.region) || '') + ' · ' + dt(x.deliveredAt || x.updatedAt || x.createdAt))); c.appendChild(l); c.appendChild(el('b', 'mo-end', A.money(x.agreedDeliveryFee || (x.price && x.price.deliveryFee) || 0))); return c; });
                box.replaceChildren.apply(box, [t].concat(rows.length ? rows : [A.empty(T("Hali to'lovlar yo'q"))])); return;
            }
            var p = await A.api('GET', '/payments');
            var amt = function (x) { return Number(role() === 'FARMER' && x.farmerShare !== undefined ? x.farmerShare : x.totalPrice !== undefined ? x.totalPrice : x.amount || 0); };
            var rel = p.filter(function (x) { return x.status === 'RELEASED'; }).reduce(function (a, x) { return a + amt(x); }, 0), held = p.filter(function (x) { return x.status === 'HELD'; }).reduce(function (a, x) { return a + amt(x); }, 0);
            var t = card('mo-sum'); t.appendChild(el('small', '', role() === 'FARMER' ? T('Hisobga tushgan') : T("To'langan"))); t.appendChild(el('b', '', A.money(rel))); t.appendChild(el('small', '', T("Kafolat hisobida") + ': ' + A.money(held))); 
            var rows = p.map(function (x) { var c = card('mo-row'), l = el('div', 'mo-grow'); l.appendChild(el('b', '', (x.productName || (x.booking && x.booking.productName) || T("To'lov")) + '')); l.appendChild(el('small', '', dt(x.createdAt))); c.appendChild(l); var e = el('div', 'mo-end'); e.appendChild(el('b', '', A.money(amt(x)))); var m = PAY[x.status] || [x.status, '']; e.appendChild(A.chip(T(m[0]), m[1])); c.appendChild(e); return c; });
            box.replaceChildren.apply(box, [t].concat(rows.length ? rows : [A.empty(T("Hali to'lovlar yo'q"))]));
        });
    } };

    // ---------- Keshbek ----------
    SCREENS.cashback = { title: 'Mening keshbeklarim', render: function (v) {
        var box = el('div', 'mo-list'); v.appendChild(box);
        load(box, function () { return A.api('GET', '/cashback?limit=30').then(function (d) {
            var t = card('mo-sum'); t.appendChild(el('small', '', T('Keshbek balansi'))); t.appendChild(el('b', '', A.money(d.balance)));
            t.appendChild(el('small', '', T('Jami') + ': +' + fmt(d.totals && d.totals.earned) + ' / −' + fmt(d.totals && d.totals.spent)));
            var rows = (d.items || []).map(function (x) { var c = card('mo-row'), l = el('div', 'mo-grow'); l.appendChild(el('b', '', T(x.kind === 'SPENT' || x.type === 'SPENT' ? 'Sarflandi' : x.kind === 'REFUNDED' || x.type === 'REFUNDED' ? 'Qaytarildi' : 'Keshbek'))); l.appendChild(el('small', '', dt(x.createdAt))); c.appendChild(l); var a = Number(x.amount) || 0; c.appendChild(el('b', 'mo-end ' + (a < 0 ? 'mo-dn' : 'mo-up'), (a > 0 ? '+' : '') + fmt(a))); return c; });
            box.replaceChildren.apply(box, [t].concat(rows.length ? rows : [A.empty(T("Hali keshbek yo'q"))]));
        }); });
    } };

    // ---------- Obuna ----------
    SCREENS.sub = { title: 'Obuna', render: function (v) {
        var box = el('div', 'mo-list'); v.appendChild(box);
        load(box, function () { return Promise.all([A.api('GET', '/subscription'), A.api('GET', '/subscription/history').catch(function () { return []; })]).then(function (r) {
            var s = r[0], hist = r[1], months = (s.months && s.months.length ? s.months : [1, 3, 6, 12]), cur = months[0];
            var t = card('mo-sum'); t.appendChild(el('small', '', T('Holat'))); t.appendChild(el('b', '', s.state === 'TRIAL' ? T('Sinov davri') : s.hasAccess ? T('Faol') : T('Muddati tugagan')));
            t.appendChild(el('small', '', s.accessEndsAt ? T('{0} gacha faol', dt(s.accessEndsAt)) + (s.daysLeft != null ? ' · ' + s.daysLeft + ' ' + T('kun') : '') : ''));
            var chips = el('div', 'mo-chips'), total = el('b', 'mo-total'), pay = el('button', 'tg-btn tg-btn-primary tg-btn-block'); pay.type = 'button';
            function paint() { Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(+b.dataset.m === cur)); }); total.textContent = A.money((s.priceUzs || 0) * cur); pay.textContent = T("To'lash") + ': ' + A.money((s.priceUzs || 0) * cur); }
            months.forEach(function (m) { var b = el('button', 'tg-fc', m + ' ' + T('oy')); b.type = 'button'; b.dataset.m = String(m); b.onclick = function () { cur = m; paint(); }; chips.appendChild(b); });
            pay.onclick = async function () { pay.disabled = true; try { await A.api('POST', '/subscription/pay', { months: cur }); A.haptic('success'); A.toast(T('Obuna uzaytirildi!')); show('sub'); } catch (e) { A.toast(msg(e)); pay.disabled = false; } };
            var out = [t]; if (['FARMER', 'DRIVER', 'MARKET'].indexOf(role()) !== -1) { var pc = card(); pc.appendChild(el('h4', '', T('Obunani uzaytirish'))); pc.appendChild(el('p', 'tg-muted', A.money(s.priceUzs) + ' / ' + T('oy'))); pc.appendChild(chips); pc.appendChild(pay); out.push(pc); paint(); }
            (hist || []).forEach(function (h) { var c = card('mo-row'), l = el('div', 'mo-grow'); l.appendChild(el('b', '', (h.months || '') + ' ' + T('oy'))); l.appendChild(el('small', '', dt(h.createdAt || h.paidAt))); c.appendChild(l); c.appendChild(el('b', 'mo-end', A.money(h.amountUzs || h.amount))); out.push(c); });
            box.replaceChildren.apply(box, out);
        }); });
    } };

    // ---------- Badjlar va reyting ----------
    var BADGE_META = {
        verified_pro: ['Tasdiqlangan Haydovchi (Tekshirilgan)', "ID karta, guvohnoma, tex-pasport va Face ID'dan muvaffaqiyatli o'ting."],
        speedy: ['Eng Tezkor (Speedy Delivery)', "10 ta yukni o'z vaqtida yoki tezroq yetkazing."],
        safe_hauler: ['Eng Xavfsiz (Safe Hauler)', "25 ta qatnovda yukka biror marta zarar yetkazmang."],
        rookie: ['Boshlovchi Haydovchi (Rookie Driver)', "Birinchi muvaffaqiyatli reysni yakunlang."],
        master_driver: ['Usta Haydovchi (Master Driver)', "25 ta muvaffaqiyatli reys bajaring."],
        legendary_pro: ['Afsonaviy Haydovchi (Legendary Pro)', "100 ta reys va 4.9+ reytingga erishing."],
        night_rider: ['Kecha Qahramoni (Night Rider)', "Tunda (22:00–06:00) 5 ta uzoq (200+ km) reysga chiqing."],
        reefer_expert: ['Muzqaymoq Ustasi (Reefer Expert)', "Sovutgichli (Reefer) tirkama bilan 10 ta sifatli yetkazib bering."],
        eco_return: ['Qaytmas Eko-Haydovchi (Eco-Return)', "Bo'sh qaytmasdan, qaytishda 10 marta yuk topib tashing."],
        top_rated: ['Yil Haydovchisi (Top Rated)', "50 ta 5 yulduzli baho oling."],
        long_distance: ["Uzoq Yo'l Ustasi (Long Distance)", "Jami 3000+ km masofani bosib o'ting."],
        eld_master: ['Intizomli Operator (ELD Master)', "ELD jurnalini 14 kun uzluksiz to'liq yuriting."],
        friendly: ["Do'stona Muloqot (Friendly Driver)", "Mijozlardan 15 ta «Juda xushmuomala» tegi oling."],
        emergency: ['Favqulodda Yordamchi (Emergency Transporter)', "Shoshilinch bronlarni 5 marta muvaffaqiyatli bajaring."],
        vip_champion: ['AgrarGo Faxri (VIP Champion)', "Hujjatlar tasdiqlangan, 1 yillik faol obuna va 50+ reys."],
        quality_guarantee: ['Sifat Kafolati', "10 va undan ko'p baho, o'rtacha 4.7+."],
        big_harvest: ["Katta Hosil do'sti", "Jami 50 000 kg (50 tonna) yukni yetkazing."],
        honest_farmer: ['Halol Fermer', "Tasdiqlangan, 10 ta bitim, bronlarni rad etish ulushi 10% dan kam."],
        fast_loader: ['Tezkor Yuklovchi', "10 ta bronni 2 soat ichida tasdiqlang."],
        escrow_master: ["Kafolatlangan To'lovchi (Kafolat ustasi)", "10 ta to'lov Kafolat hisobiga o'tgan va birortasi qaytarilmagan."],
        bulk_buyer: ['Ulgurji Xaridor', "Jami 20 000 kg yukni qabul qiling."],
        reliable_partner: ['Ishonchli Hamkor', "10 ta bitim va 4.5+ reyting (kamida 5 ta baho)."]
    };
    var BADGE_ICON = { verified_pro: '🆔', speedy: '⚡', safe_hauler: '🛡', rookie: '🥉', master_driver: '🥈', legendary_pro: '🥇', night_rider: '🌙', reefer_expert: '❄️', eco_return: '🔄', top_rated: '🌟', long_distance: '🛣', eld_master: '📋', friendly: '🤝', emergency: '🚀', vip_champion: '🏛', quality_guarantee: '🌾', big_harvest: '🚜', honest_farmer: '🏅', fast_loader: '⚡', escrow_master: '💰', bulk_buyer: '🛒', reliable_partner: '🤝' };
    SCREENS.badges = { title: 'Ishonch badjlari', render: function (v) {
        var box = el('div', 'mo-list'); v.appendChild(box);
        load(box, function () { return Promise.all([A.api('GET', '/trust/me'), A.api('GET', '/leaderboard'), A.api('GET', '/leaderboard/me').catch(function () { return null; })]).then(function (r) {
            var t = r[0], lb = r[1], me = r[2], out = [];
            var s = card('mo-sum'); s.appendChild(el('small', '', T('badjlar'))); s.appendChild(el('b', '', t.unlocked + ' / ' + t.total)); if (t.rating) s.appendChild(el('small', '', '⭐ ' + (t.rating.avg || 0) + ' (' + (t.rating.count || 0) + ') · ' + T('Bitimlar') + ': ' + (t.deals || 0))); out.push(s);
            if (typeof t.depositPaidCount === 'number' && t.depositPaidCount >= 0 && A.state && A.state.user && A.state.user.role === 'MARKET') { var dpm = el('p', 'tg-muted', '✔ ' + T("Bo'nak to'lagan: {0} marta", t.depositPaidCount)); dpm.setAttribute('data-deposit-paid', String(t.depositPaidCount)); s.appendChild(dpm); }
            var g = el('div', 'mo-bdg'); (t.badges || []).forEach(function (b) {
                var m = BADGE_META[b.id] || [b.id, ''], c = el('article', 'mo-b' + (b.unlocked ? ' on' : '')); c.appendChild(el('div', 'mo-b-i', BADGE_ICON[b.id] || b.icon || '🏅')); c.appendChild(el('b', '', T(m[0]))); c.appendChild(el('small', '', T(m[1])));
                var bar = el('div', 'mo-bar'), f = el('i'); f.style.width = Math.round((b.unlocked ? 1 : b.progress || 0) * 100) + '%'; bar.appendChild(f); c.appendChild(bar);
                c.appendChild(el('em', '', b.unlocked ? T('Ochildi ✓') : fmt(Math.min(b.current, b.target)) + ' / ' + fmt(b.target))); g.appendChild(c);
            }); out.push(g);
            var lc = card(); lc.appendChild(el('h4', '', T('Oylik reyting')));
            if (me && me.rank) lc.appendChild(el('p', 'tg-muted', '#' + me.rank + ' · ' + me.value + ' ' + (me.unit === 'km' ? 'km' : T('tonna'))));
            lc.appendChild(el('p', 'tg-muted', T('{0} kun qoldi', lb.daysLeft)));
            [['drivers', 'Haydovchi'], ['farmers', 'Fermer'], ['markets', 'Market']].forEach(function (k) { var arr = (lb[k[0]] || []).slice(0, 3); if (!arr.length) return; lc.appendChild(el('b', 'mo-lbh', T(k[1]))); arr.forEach(function (x, i) { var r = el('div', 'mo-lb'); r.appendChild(el('span', '', ['🥇', '🥈', '🥉'][i])); r.appendChild(el('span', 'mo-grow', x.name || x.fullName || '—')); r.appendChild(el('b', '', fmt(x.value))); lc.appendChild(r); }); });
            out.push(lc); box.replaceChildren.apply(box, out);
        }); });
    } };

    // ---------- Agro-Store ----------
    SCREENS.agro = { title: "Agro-Store (Dori & O'g'itlar)", render: function (v) {
        var mode = 'crop', chips = el('div', 'mo-chips'), list = el('div', 'mo-list'); v.appendChild(chips); v.appendChild(list);
        [['crop', "O'simlik"], ['livestock', 'Chorva']].forEach(function (m) { var b = el('button', 'tg-fc', T(m[1])); b.type = 'button'; b.dataset.m = m[0]; b.onclick = function () { mode = m[0]; go(); }; chips.appendChild(b); });
        function go() {
            Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.m === mode)); });
            load(list, function () { return A.api('GET', '/agro-store?mode=' + mode).then(function (d) {
                var out = []; if (d.orderingEnabled === false) out.push(el('p', 'mo-note', 'ℹ️ ' + T("Agro-Store tez orada ochiladi: hozircha katalog ma'lumot uchun.")));
                (d.products || []).forEach(function (p) {
                    var c = card('mo-news'); c.appendChild(el('h4', '', (p.name && (p.name[lang()] || p.name.uz)) || '')); var meta = el('div', 'mo-meta'); meta.appendChild(A.chip(p.category || '', 'green')); meta.appendChild(el('b', '', fmt(p.price) + " " + T("so'm") + ' / ' + (p.unit || 'kg'))); c.appendChild(meta);
                    if (p.description) c.appendChild(el('p', 'tg-muted', p.description[lang()] || p.description.uz)); if (p.usage) c.appendChild(el('p', 'mo-use', '💡 ' + (p.usage[lang()] || p.usage.uz))); out.push(c);
                });
                list.replaceChildren.apply(list, out.length ? out : [A.empty(T("Hozircha mahsulot yo'q"))]);
            }); });
        } go();
    } };

    // ---------- Mahalliy bozor: katalog, savat, buyurtmalar ----------
    var CART_KEY = 'tg_local_cart';
    function cartGet() { try { return JSON.parse(sessionStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } }
    function cartSet(c) { try { sessionStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) { /* */ } }
    SCREENS.local = { title: 'Mahalliy bozor', render: function (v) {
        var bar = el('div', 'mo-bar2'); var q = el('input', 'tg-input'); q.type = 'search'; q.placeholder = T('Mahsulot nomi...'); q.setAttribute('aria-label', T('Qidirish')); bar.appendChild(q);
        if (BUYER()) { var cb = el('button', 'tg-btn', '🛒 ' + T('Savatcha') + (cartGet().length ? ' (' + cartGet().length + ')' : '')); cb.type = 'button'; cb.onclick = function () { show('cart'); }; var ob = el('button', 'tg-btn', '📦 ' + T('Buyurtmalarim')); ob.type = 'button'; ob.onclick = function () { show('orders'); }; var row = el('div', 'mo-two'); row.appendChild(cb); row.appendChild(ob); v.appendChild(row); }
        v.appendChild(bar); var list = el('div', 'mo-list'); v.appendChild(list); var timer = null;
        function go() { load(list, function () { return A.api('GET', '/local/market' + (q.value.trim() ? '?q=' + encodeURIComponent(q.value.trim()) : ''), undefined, { anon: true }).then(function (items) {
            if (!items.length) return list.replaceChildren(A.empty(T("Hozircha mahalliy bozorda mahsulot yo'q")));
            list.replaceChildren.apply(list, items.map(function (it) {
                var c = card('mo-news'); c.appendChild(el('h4', '', it.name)); c.appendChild(el('p', 'tg-muted', it.category + ' · ' + it.farmName));
                var m = el('div', 'mo-meta'); m.appendChild(el('b', '', T("{0} so'm / kg", fmt(it.pricePerKg)))); m.appendChild(el('span', '', T('{0} dan', it.minOrderKg + ' kg') + ' · ' + T('Mavjud: {0}', fmt(it.availableKg) + ' kg'))); c.appendChild(m);
                c.appendChild(el('small', 'mo-hub', '🏬 ' + it.hub.name + ' · ' + it.hub.region));
                if (BUYER()) { var qty = el('input', 'tg-input mo-qty'); qty.type = 'number'; qty.min = it.minOrderKg; qty.max = it.availableKg; qty.step = '1'; qty.value = it.minOrderKg; qty.setAttribute('aria-label', 'kg');
                    var add = el('button', 'tg-btn tg-btn-primary', '🛒 ' + T('Savatga')); add.type = 'button'; add.onclick = function () { var k = Number(qty.value); if (!(k >= it.minOrderKg) || k > it.availableKg) return A.toast(T('Miqdorni tekshiring')); var cart = cartGet().filter(function (x) { return x.productId !== it.id; }); cart.push({ productId: it.id, name: it.name, quantityKg: k, pricePerKg: it.pricePerKg }); cartSet(cart); A.haptic('success'); A.toast(T('Savatga qo\'shildi')); };
                    var r = el('div', 'mo-two'); r.appendChild(qty); r.appendChild(add); c.appendChild(r); }
                return c;
            }));
        }); }); }
        q.oninput = function () { clearTimeout(timer); timer = setTimeout(go, 300); }; go();
    } };
    SCREENS.cart = { title: 'Savatcha', parent: 'local', render: function (v) {
        var cart = cartGet(), box = el('div', 'mo-list'); v.appendChild(box);
        if (!cart.length) return box.appendChild(A.empty(T("Savatchangiz bo'sh")));
        load(box, function () { return A.api('POST', '/local/cart/quote', { items: cart.map(function (l) { return { productId: l.productId, quantityKg: l.quantityKg }; }) }).then(function (qt) {
            var by = {}; qt.lines.forEach(function (x) { by[x.productId] = x; }); var out = [], bad = false;
            cart.forEach(function (l) { var x = by[l.productId], c = card('mo-row'), lc = el('div', 'mo-grow'); lc.appendChild(el('b', '', l.name)); lc.appendChild(el('small', '', l.quantityKg + ' kg × ' + fmt(l.pricePerKg))); if (!x || !x.ok) { bad = true; lc.appendChild(el('small', 'mo-dn', (x && x.error) || T('Mahsulot topilmadi'))); } c.appendChild(lc);
                var e = el('div', 'mo-end'); if (x && x.ok) e.appendChild(el('b', '', A.money(x.totalPrice))); var rm = el('button', 'mo-x', '✕'); rm.type = 'button'; rm.setAttribute('aria-label', T("O'chirish")); rm.onclick = function () { cartSet(cartGet().filter(function (y) { return y.productId !== l.productId; })); show('cart'); }; e.appendChild(rm); c.appendChild(e); out.push(c); });
            var sum = card('mo-sum'); sum.appendChild(el('small', '', T('Jami'))); sum.appendChild(el('b', '', A.money(qt.totalPrice))); out.push(sum);
            var f = card(), dist = el('input', 'tg-input'), addr = el('input', 'tg-input'), ph = el('input', 'tg-input'); dist.placeholder = T('Tuman yoki mahalla'); addr.placeholder = T("Manzil (ko'cha, uy)"); ph.placeholder = '+998 90 123 45 67'; ph.type = 'tel'; if (A.S.user && A.S.user.phone) ph.value = A.S.user.phone;
            var pay = el('button', 'tg-btn tg-btn-primary tg-btn-block', T("To'lash va buyurtma berish") + ': ' + A.money(qt.totalPrice)); pay.type = 'button'; pay.disabled = bad;
            [dist, addr, ph].forEach(function (i) { f.appendChild(i); }); f.appendChild(pay); out.push(f);
            var key = 'tg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
            pay.onclick = async function () {
                var phone = ph.value.replace(/[\s()-]/g, ''); if (dist.value.trim().length < 2) return A.toast(T('Tuman yoki mahallani kiriting.')); if (addr.value.trim().length < 5) return A.toast(T("Manzilni to'liq kiriting.")); if (!/^\+998\d{9}$/.test(phone)) return A.toast(T("Telefon raqamni +998XXXXXXXXX ko'rinishida kiriting."));
                pay.disabled = true;
                try { await A.api('POST', '/local/orders/checkout-bulk', { items: cart.map(function (l) { return { productId: l.productId, quantityKg: l.quantityKg }; }), district: dist.value.trim(), address: addr.value.trim(), phone: phone, idempotencyKey: key }); cartSet([]); A.haptic('success'); A.toast(T('Buyurtma qabul qilindi')); show('orders'); }
                catch (e) { A.toast(msg(e)); pay.disabled = false; }
            };
            box.replaceChildren.apply(box, out);
        }); });
    } };
    var LST = { PAID: ['Kutilmoqda', 'gold'], PACKING: ['Yig\'ilmoqda', 'gold'], PACKED: ['Tayyor', 'green'], DELIVERING: ["Yo'lda", 'green'], DELIVERED: ['Yetkazildi', 'green'], COMPLETED: ['Yakunlandi', 'green'], CANCELLED: ['Bekor qilindi', 'red'] };
    SCREENS.orders = { title: 'Buyurtmalarim', parent: 'local', render: function (v) {
        var box = el('div', 'mo-list'); v.appendChild(box);
        load(box, function () { return A.api('GET', '/local/orders/mine').then(function (list) {
            if (!list.length) return box.replaceChildren(A.empty(T('Hali buyurtma bermagansiz')));
            box.replaceChildren.apply(box, list.map(function (o) {
                var c = card('mo-news'), top = el('div', 'mo-meta'); top.appendChild(el('h4', 'mo-grow', o.productName)); var m = LST[o.status] || [o.status, '']; top.appendChild(A.chip(T(m[0]), m[1])); c.appendChild(top);
                c.appendChild(el('p', 'tg-muted', o.quantityKg + ' kg · ' + fmt(o.pricePerKg) + ' · ' + dt(o.createdAt))); c.appendChild(el('small', 'mo-hub', '🏬 ' + o.hub.name + ' → 📍 ' + o.deliveryAddress));
                if (o.deliveryCode) { var cd = el('div', 'mo-code'); cd.appendChild(el('small', '', T('Topshirish kodi'))); cd.appendChild(el('b', '', o.deliveryCode)); c.appendChild(cd); }
                if (o.courier) c.appendChild(el('small', '', '🛵 ' + o.courier.name + ' · ' + o.courier.phone)); c.appendChild(el('b', '', A.money(o.totalPrice)));
                var act = el('div', 'mo-two');
                if (o.canConfirm) { var b = el('button', 'tg-btn tg-btn-primary', T('Qabul qildim')); b.type = 'button'; b.onclick = async function () { b.disabled = true; try { await A.api('POST', '/local/orders/' + o.id + '/confirm'); A.toast(T('Buyurtma yakunlandi. Rahmat!')); show('orders'); } catch (e) { A.toast(msg(e)); b.disabled = false; } }; act.appendChild(b); }
                if (o.canCancel) { var x = el('button', 'tg-btn', T('Bekor qilish')); x.type = 'button'; x.onclick = async function () { if (!window.confirm(T("Buyurtmani bekor qilasizmi? To'lov to'liq qaytariladi."))) return; x.disabled = true; try { await A.api('POST', '/local/orders/' + o.id + '/cancel', {}); A.toast(T("Bekor qilindi, mablag' qaytarildi.")); show('orders'); } catch (e) { A.toast(msg(e)); x.disabled = false; } }; act.appendChild(x); }
                if (act.children.length) c.appendChild(act); return c;
            }));
        }); });
    } };

    // ---------- Profil ichidagi "Xizmatlar" kartasi ----------
    function hubCard() {
        var c = card(); c.appendChild(el('h3', '', T('Xizmatlar')));
        var g = el('div', 'mo-grid'), r = role(), trio = ['FARMER', 'DRIVER', 'MARKET'].indexOf(r) !== -1;
        var items = [['prices', '📈', 'Bozor narxlari'], ['news', '📰', 'Yangiliklar va AI Tahlil'], ['local', '🧺', 'Mahalliy bozor'], ['agro', '🧪', "Agro-Store (Dori & O'g'itlar)"], ['money', '💰', "Moliya va To'lovlar"], ['cashback', '🪙', 'Mening keshbeklarim']];
        if (trio) { items.push(['sub', '⭐', 'Obuna']); items.push(['badges', '🏅', 'Ishonch badjlari']); } items.push(['guide', '📖', "Qo'llanma"]);
        if (r === 'ADMIN' || r === 'DISPATCHER' || r === 'AGRO_SUPPLIER') items = items.filter(function (x) { return ['prices', 'news', 'guide', 'agro'].indexOf(x[0]) !== -1; });
        items.forEach(function (it) { var b = el('button', 'mo-tile'); b.type = 'button'; b.appendChild(el('span', 'mo-tile-i', it[1])); b.appendChild(el('span', '', T(it[2]))); b.onclick = function () { show(it[0]); }; g.appendChild(b); });
        c.appendChild(g); return c;
    }
    window.TGMore = { init: function (app) { A = app; }, hubCard: hubCard, show: show };
})();
