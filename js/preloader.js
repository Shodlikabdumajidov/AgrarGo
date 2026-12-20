/* ===== Yuklanish ekrani: «AgrarGo» (aylanuvchi G) + retro segmentli progress bar =====
 * Animatsiya faqat CSS transform/opacity (GPU); JS faqat 12 ta blokni ketma-ket yoqadi (setInterval, rAF/canvas yo'q) va ekranni yopadi.
 * Qotmaydi: blokli progress vaqt bo'yicha 10/12 gacha boradi, sayt yuklangach (load) 12/12 va silliq fade-out.
 * Kafolat: 6 soniyadan keyin load kutilmasdan yopiladi; ro'yxatdan chiqarib bo'lmaydigan holatda ham root olib tashlanadi.
 */
(function () {
    'use strict';
    var root = document.getElementById('preloader'); if (!root) return;
    var blocks = root.querySelectorAll('.pl-bar i'), N = blocks.length, shown = 0, closing = false, loaded = document.readyState === 'complete', t0 = Date.now();
    var MIN_MS = 700, MAX_MS = 3000, tick = 0;
    function paint(n) { for (; shown < n && shown < N; shown++) blocks[shown].classList.add('on'); }
    function finish() {
        if (closing) return; closing = true; clearInterval(tick); paint(N); root.classList.add('pl-hide');
        setTimeout(function () { if (root.parentNode) root.parentNode.removeChild(root); }, 600);
    }
    function maybeClose() { if (!loaded || closing) return; var wait = Math.max(0, MIN_MS - (Date.now() - t0)); setTimeout(finish, wait); }
    tick = setInterval(function () {
        var el = Date.now() - t0;
        if (loaded) paint(Math.min(N, shown + 3)); // yuklangach tez to'ladi
        else paint(Math.min(N - 2, Math.floor(el / 380))); // 10/12 gacha vaqt bo'yicha
    }, 90);
    if (!loaded) document.addEventListener('DOMContentLoaded', function () { loaded = true; maybeClose(); }); // barcha defer skriptlar bajarilgach yopiladi; rasm/video kutilmaydi
    setTimeout(finish, MAX_MS);
    if (loaded) maybeClose();
})();
