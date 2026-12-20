/* ===== Ulashish (Telegram-first growth): e'lonni Telegram/boshqa ilovalarga yuborish va havola orqali ochish =====
 * O'zbekistonda savdo Telegram guruhlarida bo'ladi: fermer e'loni tayyor matn + havola bilan bir bosishda ulashiladi.
 * Havola: https://agrargo.uz/?mq=<mahsulot nomi>#market — ochilganda bozor qidiruvi shu nom bilan to'ldiriladi.
 * app.js'dan KEYIN yuklanadi (marketState, loadMarket, el, T, formatNumber, showToast shu yerda global). */
(function () {
    function shareUrl(p) { return location.origin + '/?mq=' + encodeURIComponent(p.name) + '#market'; }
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
    // Havola orqali kelgan mehmon: bozor qidiruvi to'ldiriladi va bo'limga o'tiladi
    try {
        const mq = new URLSearchParams(location.search).get('mq');
        if (mq) {
            const inp = document.getElementById('market-search');
            if (inp) { inp.value = mq.slice(0, 80); marketState.q = inp.value.trim(); marketState.page = 1; loadMarket(); }
        }
    } catch (e) {}
})();
