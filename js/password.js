/* ===== Parol: ko'rsatish, siyosat, tiklash =====
 * js/app.js'dan ajratilgan (2-bosqich). app.js'dan keyin yuklanadi; global nomlar o'zgarmagan. */
// ===== PAROL: ko'rsatish/berkitish (ko'z), siyosat, tiklash =====
const EYE_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

// Har bir parol maydoniga ko'z tugmasi qo'shadi (SVG: ikonka shrifti yuklanmasa ham ko'rinadi)
function attachPasswordToggle(input) {
    if (input.dataset.pwToggle) return;
    input.dataset.pwToggle = '1';
    const wrap = document.createElement('div');
    wrap.className = 'relative';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    input.style.paddingRight = '3rem';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-slate-400 hover:text-emerald-400 transition';
    btn.setAttribute('aria-label', "Parolni ko'rsatish");
    btn.setAttribute('aria-pressed', 'false');
    btn.tabIndex = 0;
    btn.innerHTML = EYE_SVG;
    btn.addEventListener('click', function () {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.innerHTML = show ? EYE_OFF_SVG : EYE_SVG;
        btn.setAttribute('aria-label', show ? 'Parolni berkitish' : "Parolni ko'rsatish");
        btn.setAttribute('aria-pressed', show ? 'true' : 'false');
        input.focus();
    });
    wrap.appendChild(btn);
}

// Modal yopilganda ochiq qolgan parollar yana berkitiladi
function hideAllPasswords() {
    document.querySelectorAll('input[data-pw-toggle]').forEach(function (input) {
        if (input.type === 'text') {
            input.type = 'password';
            const btn = input.parentNode.querySelector('button');
            if (btn) { btn.innerHTML = EYE_SVG; btn.setAttribute('aria-label', "Parolni ko'rsatish"); btn.setAttribute('aria-pressed', 'false'); }
        }
    });
}

// Parol siyosati serverniki bilan bir xil (server baribir tekshiradi): kamida 8 belgi, harf va raqam, 72 baytdan oshmasin
const COMMON_PASSWORDS = ['password1', 'password12', 'password123', 'password1234', 'qwerty123', 'qwerty1234', 'qwerty12345',
    'abcd1234', 'abc12345', 'a1234567', 'a12345678', 'q1w2e3r4', 'iloveyou1', 'welcome1', 'admin123', 'admin1234', 'agrargo1', 'agrargo123'];

function passwordProblems(pw) {
    const problems = [];
    if (Array.from(pw).length < 8) problems.push("Parol kamida 8 ta belgidan iborat bo'lishi kerak");
    if (new TextEncoder().encode(pw).length > 72) problems.push("Parol juda uzun (ko'pi bilan 72 bayt)");
    if (!/\p{L}/u.test(pw)) problems.push("Parolda kamida bitta harf bo'lishi kerak");
    if (!/\d/.test(pw)) problems.push("Parolda kamida bitta raqam bo'lishi kerak");
    if (COMMON_PASSWORDS.indexOf(pw.toLowerCase()) !== -1) problems.push("Bu parol juda oddiy va ko'p ishlatiladi. Boshqasini tanlang");
    if (Array.from(pw).length >= 8 && new Set(Array.from(pw)).size < 4) problems.push('Parolda juda kam xil belgi bor');
    return problems;
}

// Yozayotganda yangilanadigan talablar ro'yxati
function buildPasswordRules(input, list) {
    const rules = [
        ['Kamida 8 ta belgi', function (v) { return Array.from(v).length >= 8; }],
        ['Kamida bitta harf', function (v) { return /\p{L}/u.test(v); }],
        ['Kamida bitta raqam', function (v) { return /\d/.test(v); }]
    ];
    const items = rules.map(function (r) {
        const li = el('li', 'flex items-center gap-2 text-xs text-slate-500 transition');
        const mark = el('span', 'w-4 h-4 rounded-full border border-white/20 flex items-center justify-center text-[10px]', '');
        li.appendChild(mark);
        li.appendChild(el('span', '', r[0]));
        list.appendChild(li);
        return { li: li, mark: mark, test: r[1] };
    });
    const update = function () {
        items.forEach(function (it) {
            const ok = it.test(input.value);
            it.li.className = 'flex items-center gap-2 text-xs transition ' + (ok ? 'text-emerald-400' : 'text-slate-500');
            it.mark.textContent = ok ? '✓' : '';
            it.mark.className = 'w-4 h-4 rounded-full border flex items-center justify-center text-[10px] font-black ' + (ok ? 'border-emerald-400 bg-emerald-500/20' : 'border-white/20');
        });
    };
    input.addEventListener('input', update);
    update();
}

document.querySelectorAll('input[type="password"]').forEach(attachPasswordToggle);
buildPasswordRules(document.getElementById('np-password'), document.getElementById('np-rules'));

// ----- Parolni tiklash (SMS) -----
const forgotForm = document.getElementById('forgot-form');
const verifyForm = document.getElementById('verify-form');
const newpassForm = document.getElementById('newpass-form');
const RESET_FORMS = { forgot: forgotForm, verify: verifyForm, newpass: newpassForm };
const RESET_TEXT = {
    forgot: ['Parolni tiklash', 'Telefon raqamingizga SMS orqali tasdiqlash kodi yuboramiz.'],
    verify: ['Kodni tasdiqlang', ''],
    newpass: ["Yangi parol o'rnating", 'Kod tasdiqlandi. Endi yangi parol tanlang.']
};
// purpose: 'RESET' (parolni tiklash) yoki 'REGISTER' (ro'yxatdan o'tishda telefonni tasdiqlash; pending — kutilayotgan ro'yxatdan o'tish)
const resetFlow = { phone: '', token: '', resendAt: 0, timer: null, purpose: 'RESET', pending: null, length: 4, busy: false };
let resetStep = null;

const maskPhone = function (p) { return p.replace(/^(\+998)(\d{2})\d{3}(\d{2})(\d{2})$/, '$1 $2 *** $3 $4'); };

// Formalar orasida silliq slayd o'tish (Framer Motion o'rnida CSS keyframes): back=true — chapdan kiradi
function paneIn(node, back) {
    if (!node) return;
    node.classList.remove('auth-pane-in', 'back');
    void node.offsetWidth; // animatsiyani qayta boshlash
    node.classList.add('auth-pane-in');
    if (back) node.classList.add('back');
}

// ----- OTP katakchalari: js/otp.js + css/otp.css (asosiy sayt va /tg-app uchun umumiy) -----
const otpRow = document.getElementById('otp-box-row');
const otpOverlay = document.getElementById('otp-overlay');
const otp = window.AgrarOtp.mount(otpRow, {
    length: 6,
    label: function (k) { return T('{0}-raqam', k + 1); },
    stamp: T('Tasdiqlandi'),
    onChange: function (code) { verifyForm.code.value = code; },
    onComplete: function () { verifyForm.requestSubmit(); }
});
const otpBoxes = function () { return otp.boxes(); };
function otpBuild(n) { otp.build(n); }
function otpSync() { return otp.value(); }
// 'loading' — aylanuvchi halqa qatlami; 'success' — qatlamsiz: yashil to'lqin va shtamp katakchalarning o'zida
function otpState(state) { otpOverlay.dataset.state = state === 'loading' ? 'loading' : 'idle'; if (state === 'success') { otp.setStamp(T('Tasdiqlandi')); otp.pass(); } }
function otpClear(focus) { otp.clear(focus); verifyForm.code.value = ''; otpOverlay.dataset.state = 'idle'; }

function clearResetFlow() {
    clearInterval(resetFlow.timer);
    resetFlow.timer = null;
    resetFlow.phone = ''; resetFlow.token = ''; resetFlow.resendAt = 0; resetFlow.pending = null; resetFlow.purpose = 'RESET'; resetFlow.busy = false;
    resetStep = null;
    // Tiklash bo'limlari faqat "Parolni unutdingizmi?" bosilganda ko'rinadi: chiqishda hammasi yashiriladi
    [forgotForm, verifyForm, newpassForm].forEach(function (f) { f.reset(); f.classList.add('hidden'); f.classList.remove('auth-pane-in', 'back'); });
    otpClear(false);
    document.getElementById('dev-code-note').classList.add('hidden');
}

function showResetStep(step, back) {
    resetStep = step;
    const reg = resetFlow.purpose === 'REGISTER';
    const sms = resetFlow.purpose === 'LOGIN';
    loginForm.classList.add('hidden');
    Object.keys(REGISTER_FORM_IDS).forEach(function (r) { document.getElementById(REGISTER_FORM_IDS[r]).classList.add('hidden'); });
    document.getElementById('auth-tabs').classList.add('hidden');
    document.getElementById('role-pills').classList.add('hidden');
    Object.keys(RESET_FORMS).forEach(function (k) { RESET_FORMS[k].classList.toggle('hidden', k !== step); });
    document.getElementById('auth-role-badge').innerText = sms ? 'SMS kod bilan kirish' : reg ? 'Telefonni tasdiqlash' : 'Parolni tiklash';
    document.getElementById('auth-role-icon').className = 'fa-solid ' + (sms ? 'fa-message' : reg ? 'fa-shield-halved' : 'fa-key');
    document.getElementById('auth-title').innerText = sms && step === 'forgot' ? 'SMS kod bilan kirish' : step === 'verify' && reg ? 'Telefonni tasdiqlang' : RESET_TEXT[step][0];
    document.getElementById('auth-subtitle').innerText = step === 'verify' ? '' : sms && step === 'forgot' ? 'Telefon raqamingizni kiriting: parolsiz kirish uchun kod yuboramiz.' : RESET_TEXT[step][1];
    document.getElementById('otp-hint').innerText = step === 'verify' ? (resetFlow.channel === 'telegram' ? T('{0} raqami uchun Telegram botdan olgan {1} xonali kodni kiriting.', maskPhone(resetFlow.phone), resetFlow.length) : T('{0} raqamiga yuborilgan {1} xonali kodni kiriting.', maskPhone(resetFlow.phone), resetFlow.length)) : '';
    if (step !== 'verify') clearInterval(resetFlow.timer);
    hideAuthAlert();
    paneIn(RESET_FORMS[step], back);
    const focusId = { forgot: 'forgot-phone', verify: null, newpass: 'np-password' }[step];
    setTimeout(function () { const n = focusId ? document.getElementById(focusId) : otpBoxes()[0]; if (n) n.focus(); }, 80);
}

/** Parolsiz kirish: telefon -> kod -> tizimga kirish (parol so'ralmaydi) */
function openSmsLogin() {
    const typed = loginForm.phone.value;
    clearResetFlow();
    resetFlow.purpose = 'LOGIN';
    forgotForm.phone.value = typed;
    showResetStep('forgot');
}

function openForgot() {
    const typed = loginForm.phone.value;
    clearResetFlow();
    forgotForm.phone.value = typed; // kirish oynasida terilgan raqam ko'chiriladi
    showResetStep('forgot');
}

function tickResend() {
    const btn = document.getElementById('resend-btn');
    const left = Math.max(0, Math.ceil((resetFlow.resendAt - Date.now()) / 1000));
    btn.disabled = left > 0;
    btn.innerText = left > 0 ? T('Qayta yuborish: {0} s', left) : T('Kodni qayta yuborish');
    if (left === 0) { clearInterval(resetFlow.timer); resetFlow.timer = null; }
}
function startResendTimer() {
    clearInterval(resetFlow.timer);
    tickResend();
    resetFlow.timer = setInterval(tickResend, 1000);
}

// Kod so'raydi (birinchi marta yoki qayta). RESET: raqam ro'yxatdan o'tgan-o'tmaganidan qat'i nazar server bir xil javob beradi.
// Simulyatsiya rejimida server kodni (devCode) qaytaradi: u toast va qatlamda ko'rsatiladi.
async function requestOtp(phone, purpose) {
    const data = purpose === 'LOGIN' ? await authRequest('/auth/otp/login/send', { phone: phone }) : await authRequest('/auth/send-otp', { phone: phone, purpose: purpose });
    resetFlow.phone = phone; resetFlow.purpose = purpose;
    resetFlow.length = data.otpLength || 6;
    resetFlow.channel = data.delivery ? 'telegram' === data.delivery || 'telegram_link' === data.delivery ? 'telegram' : '' : data.channel === 'telegram' ? 'telegram' : '';
    // Telegram bot orqali bepul OTP: ulanmagan bo'lsa «Telegram botdan kod olish» tugmasi (?start=otp_<token>)
    const tg = document.getElementById('otp-tg'), tgBtn = document.getElementById('otp-tg-btn'), tgNote = document.getElementById('otp-tg-note');
    tg.classList.toggle('hidden', !resetFlow.channel);
    tgBtn.classList.toggle('hidden', !data.botUrl);
    if (data.botUrl) tgBtn.href = data.botUrl;
    tgNote.innerText = data.delivery === 'telegram_link' ? T("Botda «Start» bosing, so'ng «Raqamni yuborish» tugmasi bilan raqamingizni tasdiqlang: kod shu chatga keladi.")
        : data.delivery === 'telegram' ? T('Kod Telegram botga yuborildi. Telegramni oching va kodni shu yerga kiriting.')
        : resetFlow.channel ? T("Kod Telegram botga yuboriladi (akkauntingiz botga ulangan bo'lishi kerak).") : '';
    resetFlow.resendAt = Date.now() + (data.resendAfterSeconds || 60) * 1000;
    const note = document.getElementById('dev-code-note');
    note.classList.toggle('hidden', !data.devCode);
    if (data.devCode) {
        document.getElementById('dev-code').innerText = data.devCode;
        showToast(T('Simulyatsiya: SMS kodi {0}', data.devCode), 9000, 'info');
    }
    if (otpBoxes().length !== resetFlow.length) otpBuild(resetFlow.length);
    otpClear(false);
    return data;
}

forgotForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideAuthAlert();
    const phone = normalizePhone(forgotForm.phone.value);
    if (!/^\+998\d{9}$/.test(phone)) return showAuthAlert(PHONE_ERR);
    setLoading(forgotForm, true);
    try {
        const data = await requestOtp(phone, resetFlow.purpose === 'LOGIN' ? 'LOGIN' : 'RESET');
        showResetStep('verify');
        startResendTimer();
        showAuthAlert(data.message, 'info');
    } catch (err) {
        showAuthAlert(err.messages);
    } finally {
        setLoading(forgotForm, false);
    }
});

const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

verifyForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (resetFlow.busy) return;
    hideAuthAlert();
    const code = otpSync();
    if (code.length !== resetFlow.length) { otp.fail({ clear: false }); return showAuthAlert(T("Kodni to'liq kiriting ({0} ta raqam).", resetFlow.length)); }
    resetFlow.busy = true;
    const t0 = Date.now();
    otpState('loading'); // aylanuvchi neon halqa
    try {
        const data = resetFlow.purpose === 'LOGIN' ? await authRequest('/auth/otp/login', { phone: resetFlow.phone, code: code }) : await authRequest('/auth/verify-otp', { phone: resetFlow.phone, code: code, purpose: resetFlow.purpose });
        await sleep(Math.max(0, 900 - (Date.now() - t0))); // animatsiya ko'rinishi uchun
        otpState('success'); // yashil nurlanuvchi ✓
        sfx.play('success');
        await sleep(1500); // to'lqin + shtamp ko'rinishi uchun
        if (resetFlow.purpose === 'LOGIN') {
            clearResetFlow();
            otpState('idle');
            onAuthSuccess(data, 'Xush kelibsiz!');
        } else if (resetFlow.purpose === 'REGISTER') {
            const pend = resetFlow.pending;
            if (!pend) throw { messages: ["Ro'yxatdan o'tish ma'lumotlari topilmadi. Qaytadan urinib ko'ring."] };
            const reg = await authRequest(pend.cfg.path, Object.assign({}, pend.payload, { otpToken: data.otpToken, acceptOffer: true }));
            clearResetFlow();
            otpState('idle');
            onAuthSuccess(reg, "Muvaffaqiyatli ro'yxatdan o'tdingiz!");
        } else {
            resetFlow.token = data.resetToken;
            otpState('idle');
            showResetStep('newpass');
        }
    } catch (err) {
        otpState('idle');
        otp.fail(); // domino qulaydi, so'ng katakchalar tozalanib fokus birinchisiga qaytadi
        showAuthAlert(err.messages);
        // Ro'yxatdan o'tish bosqichida xato (band raqam, STIR...): formaga qaytariladi
        if (resetFlow.purpose === 'REGISTER' && err.status && err.status !== 400) {
            const m = err.messages; setTimeout(function () { switchAuthTab('register'); showAuthAlert(m); }, 900);
        }
    } finally {
        resetFlow.busy = false;
    }
});

document.getElementById('resend-btn').addEventListener('click', async function () {
    hideAuthAlert();
    const btn = this;
    btn.disabled = true;
    try {
        const data = await requestOtp(resetFlow.phone, resetFlow.purpose);
        startResendTimer();
        showAuthAlert(data.message, 'info');
        const f = otpBoxes()[0]; if (f) f.focus();
    } catch (err) {
        showAuthAlert(err.messages);
        // Kutish muddati tugamagan bo'lsa (429): tugma qisqa vaqtdan keyin qayta yoqiladi
        resetFlow.resendAt = Date.now() + 5000;
        startResendTimer();
    }
});

document.getElementById('otp-change').addEventListener('click', function () {
    if (resetFlow.purpose === 'REGISTER') switchAuthTab('register', true);
    else showResetStep('forgot', true);
});

newpassForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideAuthAlert();
    const pw = newpassForm.password.value;
    const problems = passwordProblems(pw);
    if (problems.length) return showAuthAlert(problems);
    if (pw !== newpassForm.confirm.value) return showAuthAlert('Parollar bir xil emas.');
    setLoading(newpassForm, true);
    try {
        await authRequest('/auth/reset-password', { resetToken: resetFlow.token, newPassword: pw });
        const phone = resetFlow.phone;
        clearResetFlow();
        hideAllPasswords();
        openAuthModal('login');
        loginForm.phone.value = phone.slice(4); // +998 dan keyingi 9 raqam
        loginForm.password.value = '';
        showAuthAlert('Parol yangilandi. Yangi parol bilan tizimga kiring.', 'success');
        loginForm.password.focus();
    } catch (err) {
        showAuthAlert(err.messages);
        // Tiklash sessiyasi tugagan bo'lsa jarayon qaytadan boshlanadi
        if (err.status === 400 && /sessiya/i.test(err.messages[0] || '')) {
            setTimeout(function () { resetFlow.token = ''; showResetStep('forgot'); showAuthAlert(err.messages); }, 1800);
        }
    } finally {
        setLoading(newpassForm, false);
    }
});

const PHONE_ERR = "Telefon raqamni to'liq kiriting (9 ta raqam).";
const PASSWORD_ERR = "Parol kamida 8 ta belgidan iborat bo'lishi kerak.";

// Har bir rol uchun: forma elementidan payload yig'adi va mijoz tomonida tekshiradi
const REGISTER_CONFIG = {
    CONSUMER: {
        path: '/auth/consumer/register',
        collect: function (f) {
            const payload = { fullName: f.fullName.value.trim(), phone: normalizePhone(f.phone.value) };
            const district = f.district.value.trim(), address = f.address.value.trim();
            if (f.region.value) payload.region = f.region.value;
            if (district) payload.district = district;
            if (address) payload.address = address;
            if (f.password.value) payload.password = f.password.value;
            const errors = [];
            if (payload.fullName.length < 2) errors.push('Ism va familiyani kiriting.');
            if (!/^\+998\d{9}$/.test(payload.phone)) errors.push(PHONE_ERR);
            if (district && district.length < 2) errors.push("Tuman yoki shahar nomi kamida 2 ta belgi bo'lsin yoki bo'sh qoldiring.");
            if (payload.password) { const pwProblem = passwordProblems(payload.password)[0]; if (pwProblem) errors.push(pwProblem); }
            return { payload: payload, errors: errors };
        }
    },
    FARMER: {
        path: '/auth/farmer/register',
        // Soddalashtirilgan: faqat ism va telefon majburiy; qolganlari ixtiyoriy (keyin "Mening sahifam"da to'ldiriladi)
        collect: function (f) {
            const payload = { fullName: f.fullName.value.trim(), phone: normalizePhone(f.phone.value) };
            const farmName = f.farmName.value.trim(), district = f.district.value.trim(), stir = f.stir.value.trim();
            if (farmName) payload.farmName = farmName;
            if (f.region.value) payload.region = f.region.value;
            if (district) payload.district = district;
            if (stir) payload.stir = stir; // STIR ixtiyoriy
            if (f.password.value) payload.password = f.password.value;
            const errors = [];
            if (payload.fullName.length < 2) errors.push('Ism va familiyani kiriting.');
            if (!/^\+998\d{9}$/.test(payload.phone)) errors.push(PHONE_ERR);
            if (farmName && farmName.length < 2) errors.push("Xo'jalik nomi kamida 2 ta belgi bo'lsin yoki bo'sh qoldiring.");
            if (stir && !/^\d{9}$/.test(stir)) errors.push("STIR 9 ta raqamdan iborat bo'lishi kerak.");
            if (payload.password) { const pwProblem = passwordProblems(payload.password)[0]; if (pwProblem) errors.push(pwProblem); }
            return { payload: payload, errors: errors };
        }
    },
    DRIVER: {
        path: '/auth/driver/register',
        // Soddalashtirilgan: faqat ism va telefon majburiy; mashina ma'lumotlari keyin "Profil"da to'ldiriladi
        collect: function (f) {
            const payload = { fullName: f.fullName.value.trim(), phone: normalizePhone(f.phone.value) };
            const errors = [];
            if (payload.fullName.length < 2) errors.push('Ism va familiyani kiriting.');
            if (!/^\+998\d{9}$/.test(payload.phone)) errors.push(PHONE_ERR);
            if (f.vehicleType.value) payload.vehicleType = f.vehicleType.value;
            const plate = f.plateNumber.value.trim();
            if (plate) { payload.plateNumber = maskPlate(plate); if (!PLATE_RE.test(payload.plateNumber)) errors.push("Davlat raqamini to'g'ri kiriting: faqat KATTA lotin harflari va raqamlar (01A777AA yoki 70777AAA) yoki bo'sh qoldiring."); }
            if (f.capacityKg.value) { payload.capacityKg = Number(f.capacityKg.value); if (!(payload.capacityKg > 0)) errors.push("Yuk sig'imi 0 dan katta bo'lsin yoki bo'sh qoldiring."); }
            if (f.region.value) payload.region = f.region.value;
            const license = f.licenseNumber.value.trim();
            if (license) payload.licenseNumber = license;
            if (f.password.value) { payload.password = f.password.value; const pwProblem = passwordProblems(payload.password)[0]; if (pwProblem) errors.push(pwProblem); }
            return { payload: payload, errors: errors };
        }
    },
    MARKET: {
        path: '/auth/market/register',
        collect: function (f) {
            const payload = { fullName: f.fullName.value.trim(), phone: normalizePhone(f.phone.value) };
            const companyName = f.companyName.value.trim(), district = f.district.value.trim(), address = f.address.value.trim(), stir = f.stir.value.trim();
            if (companyName) payload.companyName = companyName;
            if (f.region.value) payload.region = f.region.value;
            if (district) payload.district = district;
            if (address) payload.address = address;
            if (stir) payload.stir = stir;
            if (f.password.value) payload.password = f.password.value;
            const errors = [];
            if (payload.fullName.length < 2) errors.push("Mas'ul shaxs ismini kiriting.");
            if (!/^\+998\d{9}$/.test(payload.phone)) errors.push(PHONE_ERR);
            if (companyName && companyName.length < 2) errors.push("Kompaniya nomi kamida 2 ta belgi bo'lsin yoki bo'sh qoldiring.");
            if (stir && !/^\d{9}$/.test(stir)) errors.push("STIR 9 ta raqamdan iborat bo'lishi kerak.");
            if (payload.password) { const pwProblem = passwordProblems(payload.password)[0]; if (pwProblem) errors.push(pwProblem); }
            return { payload: payload, errors: errors };
        }
    }
};

Object.keys(REGISTER_CONFIG).forEach(function (role) {
    const form = document.getElementById(REGISTER_FORM_IDS[role]);
    const cfg = REGISTER_CONFIG[role];
    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        hideAuthAlert();
        const result = cfg.collect(form);
        if (result.errors.length) return showAuthAlert(result.errors);
        setLoading(form, true);
        try {
            // 1-qadam: telefon raqamga SMS kod yuboriladi, 2-qadam: kod tasdiqlangach ro'yxatdan o'tish yakunlanadi
            await requestOtp(result.payload.phone, 'REGISTER');
            resetFlow.pending = { cfg: cfg, payload: result.payload };
            showResetStep('verify');
            startResendTimer();
        } catch (err) {
            showAuthAlert(err.messages);
        } finally {
            setLoading(form, false);
        }
    });
});
