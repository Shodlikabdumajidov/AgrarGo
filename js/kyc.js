/* ===== Shaxsni tasdiqlash (KYC / Face ID) =====
 * js/app.js'dan ajratilgan (app.js'dan KEYIN yuklanadi). Barcha global nomlar o'zgarmagan: app.js scope'idagi el, T, dashContent, currentUser va h.k. runtime'da ishlatiladi. */
// ===== Shaxsni tasdiqlash (KYC / Face ID simulyatsiyasi) =====
const KYC_STEPS = [
    ['ID_CARD', 'fa-id-card', 'ID karta / Pasport', "Shaxsni tasdiqlovchi hujjatning old tomoni (aniq, yorug'da)."],
    ['DRIVER_LICENSE', 'fa-id-badge', 'Haydovchilik guvohnomasi', "Guvohnomaning old tomoni."],
    ['TECH_PASSPORT', 'fa-file-lines', 'Tex-pasport', "Transport vositasi texnik pasporti."],
    ['FACE', 'fa-face-smile', 'Face ID', "Kamerada yuzingizni skanerlang."]
];
/** Rolga qarab talab qilinadigan qadamlar: haydovchi 4 ta, fermer/market 2 ta (ID + Face ID) */
function kycStepsFor(role) { return role === 'DRIVER' ? KYC_STEPS : KYC_STEPS.filter(function (s) { return s[0] === 'ID_CARD' || s[0] === 'FACE'; }); }
let kycState = null, kycLocal = {};
async function kycUpload(type, file) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return showToast('Faqat JPG, PNG yoki WEBP rasm yuklang.', 4200, 'error');
    if (file.size > 5 * 1024 * 1024) return showToast('Rasm hajmi 5 MB dan oshmasligi kerak.', 4200, 'error');
    const token = storageGet(TOKEN_KEY);
    if (!token) return handleSessionExpired(reopenDash);
    const fd = new FormData();
    fd.append('file', file, file.name || (type + '.jpg'));
    let res;
    try { res = await fetch(API_URL + '/kyc/documents/' + type, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd }); }
    catch (e) { return showToast("Serverga ulanib bo'lmadi. Internet aloqasini tekshiring.", 4600, 'error'); }
    if (res.status === 401) return handleSessionExpired(reopenDash);
    let data = null; try { data = await res.json(); } catch (e) {}
    if (!res.ok) return showToast(res.status === 413 ? 'Rasm hajmi 5 MB dan oshmasligi kerak.' : (data && data.message ? [].concat(data.message)[0] : "Yuklab bo'lmadi."), 4600, 'error');
    kycLocal[type] = URL.createObjectURL(file);
    const wasVerified = kycState && kycState.isVerified;
    kycState = data;
    if (data.isVerified && !wasVerified) {
        showSuccessCheck('Shaxs tasdiqlandi!', currentUser().role === 'DRIVER' ? "«Tasdiqlangan Haydovchi» badji ochildi" : "«Tasdiqlangan» belgisi ochildi", 'subscription');
        try { const u = await authed('GET', '/profile'); saveUser(u); } catch (e) {}
    } else if (data.status === 'PENDING') showToast("Hujjatlar topshirildi. Administrator tekshiradi.", 4200, 'success');
    else showToast('Hujjat yuklandi', 2400, 'success');
    if (dashTab === 'verify') renderDashVerify(currentUser());
}

async function renderDashVerify(user) {
    const rid = ++dashRenderId;
    if (!kycState) dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', "Tasdiqlash ma'lumotlari yuklanmoqda..."));
    try { kycState = await authed('GET', '/kyc'); }
    catch (err) {
        if (err.status === 401 || rid !== dashRenderId) return;
        return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashVerify(user); }));
    }
    if (rid !== dashRenderId) return;
    const k = kycState;
    const steps = kycStepsFor(user.role), total = steps.length;
    const done = steps.filter(function (s) { return k.docs[s[0]]; }).length;
    const nodes = [sectionTitle('Shaxsni tasdiqlash', user.role === 'DRIVER' ? "ID karta, guvohnoma, tex-pasport va Face ID orqali tasdiqlangan haydovchi bo'ling." : "ID karta va Face ID yuboring: administrator tekshirib, e'lon va profilingizda «Tasdiqlangan» belgisini beradi.")];
    const tone = k.status === 'VERIFIED' ? ['border-emerald-500/50 bg-emerald-500/10 text-emerald-200', 'fa-circle-check', 'Shaxsingiz tasdiqlangan'] : k.status === 'PENDING' ? ['border-sky-500/40 bg-sky-500/10 text-sky-200', 'fa-hourglass-half', "Hujjatlar tekshirilmoqda"] : k.status === 'REJECTED' ? ['border-rose-500/50 bg-rose-500/10 text-rose-200', 'fa-circle-xmark', 'Tasdiqlash rad etildi'] : ['border-white/15 bg-white/5 text-slate-200', 'fa-shield-halved', 'Hali tasdiqlanmagan'];
    const banner = el('div', ['rounded-2xl border px-5 py-4 flex flex-wrap items-center gap-3', tone[0]].join(' '));
    banner.appendChild(el('i', ['fa-solid text-2xl', tone[1]].join(' ')));
    const bt = el('div', 'flex-1 min-w-0');
    bt.appendChild(el('div', 'font-extrabold', tone[2]));
    if (k.status === 'REJECTED' && k.rejectReason) bt.appendChild(el('div', 'text-sm', T('Sabab: {0}', k.rejectReason)));
    else if (k.status === 'VERIFIED' && k.verifiedAt) bt.appendChild(el('div', 'text-sm', T('Tasdiqlangan sana: {0}', formatDate(k.verifiedAt))));
    else bt.appendChild(el('div', 'text-sm', T('{0}/{1} qadam bajarildi', done, total)));
    banner.appendChild(bt);
    nodes.push(banner);
    nodes.push(el('p', 'text-sm font-semibold text-slate-300', T("Hujjatlar pulingiz xavfsizligi va aldamchilikning oldini olish uchun kerak. Ular faqat savdo qilish yoki tasdiqlanish kerak bo'lganda so'raladi.")));
    const bar = el('div', 'sub-bar');
    bar.style.maxWidth = 'none';
    const fill = el('i'); fill.style.width = Math.round(done / total * 100) + '%';
    bar.appendChild(fill);
    nodes.push(bar);

    const grid = el('div', 'grid sm:grid-cols-2 gap-4');
    steps.forEach(function (s, idx) {
        const has = !!k.docs[s[0]];
        const c = el('div', ['kyc-step', has ? 'done' : ''].join(' '));
        const top = el('div', 'flex items-center gap-3');
        const ic = el('span', ['w-11 h-11 rounded-2xl flex items-center justify-center text-lg', has ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-slate-300'].join(' '));
        ic.appendChild(el('i', ['fa-solid', has ? 'fa-check' : s[1]].join(' ')));
        top.appendChild(ic);
        const tt = el('div', 'min-w-0');
        tt.appendChild(el('div', 'text-[10px] font-bold uppercase tracking-wider text-emerald-400', T('{0}-qadam', idx + 1)));
        tt.appendChild(el('div', 'font-extrabold text-white', s[2]));
        top.appendChild(tt);
        c.appendChild(top);
        c.appendChild(el('p', 'text-sm text-slate-400', s[3]));
        if (kycLocal[s[0]]) { const im = el('img', 'kyc-thumb'); im.src = kycLocal[s[0]]; im.alt = ''; c.appendChild(im); }
        if (has) c.appendChild(el('div', 'text-xs font-semibold text-emerald-300', T('Yuklandi: {0}', formatDate(k.docs[s[0]]))));
        if (s[0] === 'FACE') {
            c.appendChild(actionBtn('fa-camera', has ? 'Qayta skanerlash' : 'Face ID skanerlash', !has, function () { openFaceModal(); }));
        } else {
            const input = el('input', 'sr-only');
            input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp'; input.id = 'kyc-f-' + s[0];
            input.addEventListener('change', function () { kycUpload(s[0], input.files[0]); });
            const lab = el('label', ['flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-extrabold cursor-pointer transition active:scale-95', has ? 'border border-white/15 text-slate-200 hover:border-emerald-500/50' : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'].join(' '));
            lab.htmlFor = input.id;
            lab.appendChild(el('i', 'fa-solid fa-cloud-arrow-up'));
            lab.appendChild(el('span', '', has ? 'Qayta yuklash' : 'Rasm yuklash'));
            c.appendChild(input);
            c.appendChild(lab);
        }
        grid.appendChild(c);
    });
    nodes.push(grid);
    nodes.push(el('p', 'text-xs text-slate-500', "Hujjat rasmlari shifrlanmagan ommaviy papkada emas, alohida yopiq saqlanadi va faqat siz hamda administrator ko'ra oladi."));
    dashContent.replaceChildren.apply(dashContent, nodes);
}

// Face ID: kamera + skanerlash animatsiyasi (simulyatsiya), oxirida kadr serverga yuboriladi
const faceModal = document.getElementById('face-modal');
const face = { stream: null, busy: false };
function faceStop() {
    if (face.stream) { face.stream.getTracks().forEach(function (t) { t.stop(); }); face.stream = null; }
    const v = document.getElementById('face-video');
    v.srcObject = null; v.classList.add('hidden');
}
function openFaceModal() {
    const st = document.getElementById('face-stage');
    st.className = 'face-stage';
    st.style.removeProperty('--p');
    document.getElementById('face-hint').textContent = T('Kamerani yoqing va yuzingizni doira ichida ushlab turing.');
    document.getElementById('face-start').querySelector('span').textContent = T('Kamerani yoqish');
    document.getElementById('face-start').disabled = false;
    document.getElementById('face-fallback').classList.toggle('hidden', !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia));
    document.getElementById('face-demo').classList.toggle('hidden', !(kycState && kycState.simulated));
    face.busy = false;
    faceModal.classList.add('open');
    syncScrollLock();
}
function closeFaceModal() {
    faceStop();
    faceModal.classList.remove('open');
    syncScrollLock();
}
async function faceScan() {
    const hint = document.getElementById('face-hint'), st = document.getElementById('face-stage'), btn = document.getElementById('face-start');
    const video = document.getElementById('face-video');
    if (face.busy) return;
    if (!face.stream) {
        try {
            face.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } }, audio: false });
        } catch (e) {
            hint.textContent = T("Kameraga ruxsat berilmadi. Selfi rasm yuklashingiz mumkin.");
            document.getElementById('face-fallback').classList.remove('hidden');
            return;
        }
        video.srcObject = face.stream;
        video.classList.remove('hidden');
        try { await video.play(); } catch (e) {}
        btn.querySelector('span').textContent = T('Skanerlashni boshlash');
        hint.textContent = T('Yuzingizni doira ichiga joylashtiring.');
        return;
    }
    face.busy = true;
    btn.disabled = true;
    st.classList.add('scan');
    const steps = [T("To'g'ri qarab turing..."), T('Sekin chapga buriling...'), T("Endi o'ngga buriling..."), T('Yaxshi! Tahlil qilinmoqda...')];
    const total = 4200, t0 = performance.now();
    await new Promise(function (resolve) {
        const tick = function (now) {
            const p = Math.min(1, (now - t0) / total);
            st.style.setProperty('--p', Math.round(p * 100) + '%');
            hint.textContent = steps[Math.min(steps.length - 1, Math.floor(p * steps.length))];
            if (p < 1) requestAnimationFrame(tick); else resolve();
        };
        requestAnimationFrame(tick);
    });
    const cv = document.createElement('canvas');
    cv.width = video.videoWidth || 480; cv.height = video.videoHeight || 480;
    cv.getContext('2d').drawImage(video, 0, 0, cv.width, cv.height);
    const blob = await new Promise(function (r) { cv.toBlob(r, 'image/jpeg', 0.85); });
    st.classList.remove('scan'); st.classList.add('ok');
    hint.textContent = T('Yuz aniqlandi ✓');
    sfx.play('success');
    await new Promise(function (r) { setTimeout(r, 900); });
    closeFaceModal();
    if (blob) await kycUpload('FACE', new File([blob], 'face.jpg', { type: 'image/jpeg' }));
}
document.getElementById('face-start').addEventListener('click', faceScan);
document.getElementById('face-file').addEventListener('change', async function (e) {
    const f = e.target.files[0];
    if (!f) return;
    closeFaceModal();
    await kycUpload('FACE', f);
    e.target.value = '';
});
