/* ===== Ulashish (Telegram-first growth): e'lonni Telegram/boshqa ilovalarga yuborish va havola orqali ochish =====
 * O'zbekistonda savdo Telegram guruhlarida bo'ladi: fermer e'loni tayyor matn + havola bilan bir bosishda ulashiladi.
 * Havola: https://agrargo.uz/?lot=<e'lon ID>#market — ochilganda aynan shu e'lon bozor tepasida ajratib ko'rsatiladi (GET /marketplace/lot/:id).
 * Eski ?mq=<nom> havolalari ham ishlaydi (qidiruv to'ldiriladi).
 * app.js'dan KEYIN yuklanadi (marketState, loadMarket, el, T, formatNumber, showToast shu yerda global). */
(function () {
    function shareUrl(p) { return location.origin + '/?lot=' + encodeURIComponent(p.id) + '#market'; }
    function shareText(p) {
        const loc = p.farmer && p.farmer.region ? ' · ' + p.farmer.region : '';
        return p.name + ' — ' + formatNumber(p.pricePerKg) + " so'm/kg" + loc + ' (AgrarGo)';
    }
    async function share(p) {
        const url = shareUrl(p), text = shareText(p);
        try { if (navigator.share) { await navigator.share({ title: p.name, text: text, url: url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
        window.open('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text), '_blank', 'noopener');
    }
    window.AgShare = {
        /** Kartaning rasm burchagidagi kichik dumaloq ulashish ikonkasi */
        icon: function (p) {
            const b = el('button', 'ag-share-ic'); b.type = 'button';
            b.appendChild(el('i', 'fa-solid fa-share-nodes'));
            b.setAttribute('aria-label', T("E'lonni ulashish") + ': ' + p.name); b.title = T('Ulashish');
            b.addEventListener('click', function (e) { e.stopPropagation(); share(p); });
            return b;
        },
        button: function (p) {
            const b = el('button', 'ag-share-btn w-full border border-white/10 text-slate-300 hover:bg-white/5 active:scale-95 font-bold py-2 rounded-2xl transition duration-200 flex items-center justify-center gap-2 text-sm');
            b.type = 'button';
            b.appendChild(el('i', 'fa-brands fa-telegram'));
            b.appendChild(el('span', '', T('Ulashish')));
            b.setAttribute('aria-label', T('E\'lonni ulashish') + ': ' + p.name);
            b.addEventListener('click', function () { share(p); });
            return b;
        }
    };
    // ?lot=<id>: ulashilgan e'lon bozor tepasida alohida «pin» kartochka bo'lib chiqadi
    async function openLot(id) {
        const grid = document.getElementById('market-grid'); if (!grid) return;
        const old = document.getElementById('lot-pin'); if (old) old.remove();
        const box = el('div', 'ag-lot-pin'); box.id = 'lot-pin';
        const head = el('div', 'ag-lot-head');
        head.appendChild(el('span', 'ag-lot-tag', '🔗 ' + T('Sizga ulashilgan e\'lon')));
        const x = el('button', 'ag-lot-x', T('Barcha e\'lonlar')); x.type = 'button';
        x.addEventListener('click', function () { box.remove(); try { history.replaceState(null, '', location.pathname + '#market'); } catch (e) {} });
        head.appendChild(x); box.appendChild(head);
        try {
            const p = await apiRequest('GET', '/marketplace/lot/' + encodeURIComponent(id));
            box.appendChild(buildMarketCard(p));
        } catch (err) {
            box.appendChild(el('p', 'ag-lot-miss', T("Bu e'lon topilmadi yoki sotilib bo'lgan. Quyida boshqa e'lonlarni ko'ring.")));
        }
        grid.parentNode.insertBefore(box, grid);
        try { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }
    try {
        const qs = new URLSearchParams(location.search);
        const lot = qs.get('lot'), mq = qs.get('mq');
        if (lot && /^[A-Za-z0-9_-]{8,64}$/.test(lot)) openLot(lot);
        else if (mq) {
            const inp = document.getElementById('market-search');
            if (inp) { inp.value = mq.slice(0, 80); marketState.q = inp.value.trim(); marketState.page = 1; loadMarket(); }
        }
    } catch (e) {}
})();
