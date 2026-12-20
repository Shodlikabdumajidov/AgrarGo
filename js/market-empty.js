/* ===== Bozor: e'lonlar yo'q bo'lgandagi «bo'sh holat» =====
 * Birinchi foydalanuvchi bo'sh sahifa ko'rmasin: aniq yo'l-yo'riq (1 daqiqada e'lon / Telegram bot) va
 * ochiq «NAMUNA» deb belgilangan ko'rgazma kartochkalari (bron qilib bo'lmaydi, soxta e'lon emas).
 * app.js'dan KEYIN yuklanadi: onPostAdClick, el, T, formatNumber global. */
(function () {
    const DEMO = [
        { name: 'Samarqand olmasi (Golden)', category: 'Mevalar', price: 8000, kg: 2000, region: 'Samarqand', net: 1000, grade: '1-nav' },
        { name: 'Pomidor (Qizil, issiqxona)', category: 'Sabzavot', price: 4500, kg: 800, region: 'Toshkent viloyati', net: 500, grade: '1-nav' },
        { name: 'Qashqadaryo uzumi (Husayni)', category: 'Mevalar', price: 12000, kg: 600, region: 'Qashqadaryo', net: 300, grade: '1-nav' }
    ];
    function demoCard(d) {
        const c = el('article', 'ag-demo-card');
        c.appendChild(el('span', 'ag-demo-ribbon', T('NAMUNA')));
        c.appendChild(el('h3', 'ag-demo-name', T(d.name)));
        c.appendChild(el('p', 'ag-demo-meta', T(d.category) + ' · ' + T(d.region)));
        const pr = el('div', 'ag-demo-price'); pr.appendChild(el('b', '', formatNumber(d.price))); pr.appendChild(el('span', '', T("so'm / kg"))); c.appendChild(pr);
        const st = el('div', 'mt-stamp mt-stamp-ok'); st.appendChild(el('span', 'mt-stamp-seal', '✓')); st.appendChild(el('span', 'mt-stamp-tx', 'GOST 17812-72 · ' + T('Netto {0} kg', d.net))); st.appendChild(el('span', 'mt-stamp-qr', '▦ QR'));
        c.appendChild(st);
        const b = el('button', 'ag-demo-btn', T("Shunga o'xshash e'lon joylash")); b.type = 'button';
        b.addEventListener('click', function () { onPostAdClick(); });
        c.appendChild(b);
        return c;
    }
    window.MarketEmpty = {
        render: function (grid) {
            grid.replaceChildren();
            const wrap = el('div', 'ag-empty col-span-full');
            wrap.appendChild(el('h3', 'ag-empty-h', T("Bozor endigina ochilmoqda — birinchilardan bo'ling")));
            wrap.appendChild(el('p', 'ag-empty-p', T("Fermer e'lon joylaydi, do'kon va bozorlar to'g'ridan-to'g'ri xarid qiladi. Pul kafolatli to'lov orqali himoyalanadi, yuk esa tarozi va QR-pasport bilan kuzatiladi.")));
            const cta = el('div', 'ag-empty-cta');
            const a = el('button', 'ag-cta-main', '⚡ ' + T("1 daqiqada birinchi e'lonni joylang")); a.type = 'button'; a.addEventListener('click', function () { onPostAdClick(); });
            const t = el('a', 'ag-cta-alt', '✈ ' + T('Telegram botni ulash')); t.href = 'https://t.me/agrargobot'; t.target = '_blank'; t.rel = 'noopener noreferrer';
            cta.appendChild(a); cta.appendChild(t); wrap.appendChild(cta);
            wrap.appendChild(el('p', 'ag-empty-note', T("Quyida e'lon qanday ko'rinishi namunasi (haqiqiy e'lon emas):")));
            const row = el('div', 'ag-demo-row'); DEMO.forEach(function (d) { row.appendChild(demoCard(d)); }); wrap.appendChild(row);
            grid.appendChild(wrap);
        }
    };
})();
