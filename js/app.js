        AOS.init({
            duration: 800,
            once: false,
            mirror: true,
            offset: 80
        });

        // Sidebar logic
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');

        function toggleSidebar() {
            sidebar.classList.toggle('open');
            overlay.classList.toggle('open');
        }

        // Custom Dropdown logic with animation
        const dropdownMenu = document.getElementById('custom-dropdown-menu');
        const dropdownIcon = document.getElementById('dropdown-icon');

        function toggleDropdown(event) {
            event.stopPropagation();
            dropdownMenu.classList.toggle('open');
            dropdownIcon.classList.toggle('rotate-90');
        }

        // Tanlangan kategoriya matni ko'rinmaydi (faqat > belgisi); holat tugmada nuqta va title orqali bildiriladi
        function setCatLabel(value) {
            const v = value || 'Barchasi';
            document.getElementById('selected-text').innerText = v;
            const b = document.getElementById('dropdown-btn');
            b.classList.toggle('has-cat', v !== 'Barchasi');
            b.title = v === 'Barchasi' ? 'Kategoriya' : v;
        }

        function selectOption(value) {
            setCatLabel(value);
            if (typeof setMarketCategory === 'function') setMarketCategory(value === 'Barchasi' ? '' : value);
            dropdownMenu.classList.remove('open');
            dropdownIcon.classList.remove('rotate-90');
        }

        // Close dropdown when clicking outside
        window.addEventListener('click', function() {
            if (dropdownMenu.classList.contains('open')) {
                dropdownMenu.classList.remove('open');
                dropdownIcon.classList.remove('rotate-90');
            }
        });

        // ===== AUTH (Login / Register) =====
        // Faqat lokal ishlab chiqishda (localhost) window.AGRARGO_API bilan almashtiriladi; productionda har doim quyidagi manzil
        const API_URL = (['localhost', '127.0.0.1'].indexOf(location.hostname) !== -1 && window.AGRARGO_API) || 'https://agrargo-backend.onrender.com'; // production'da backend manziliga almashtiring
        if (window.FarmerEase) window.FarmerEase.configure({ apiBase: API_URL, t: window.T, source: 'site', getToken: function () { return storageGet(TOKEN_KEY); } });
        if (window.DealFlow) window.DealFlow.configure({ apiBase: API_URL, t: window.T, getToken: function () { return storageGet('agrargo_token'); } });
        if (window.Batches) { window.Batches.configure({ apiBase: API_URL, t: window.T, getToken: function () { return storageGet('agrargo_token'); }, needLogin: function () { openAuthModal('register', 'FARMER'); } }); window.Batches.mount(document.getElementById('ff-batches')); }
        const TOKEN_KEY = 'agrargo_token';
        const USER_KEY = 'agrargo_user';

        const authModal = document.getElementById('auth-modal');
        const authAlert = document.getElementById('auth-alert');
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');

        function storageGet(key) {
            try { return localStorage.getItem(key); } catch (e) { return null; }
        }
        function storageSet(key, value) {
            try { localStorage.setItem(key, value); } catch (e) {}
        }
        function storageRemove(key) {
            try { localStorage.removeItem(key); } catch (e) {}
        }

        let afterLoginAction = null; // kirgandan keyin bajariladigan amal

        // Sahifa skrolli: biror modal/panel/kabinet ochiq bo'lsa qulflanadi
        function syncScrollLock() {
            const open = ['catalog-view', 'auth-modal', 'product-modal', 'booking-modal', 'payment-modal', 'manual-pay-modal', 'op-modal', 'wh-modal', 'price-modal', 'dp-modal', 'ltl-modal', 'ct-modal', 'of-modal', 'lo-modal', 'book-root', 'rate-modal', 'face-modal', 'bd-modal', 'dashboard-view', 'role-page', 'not-found'].some(function (id) {
                const node = document.getElementById(id);
                return node && node.classList.contains('open');
            });
            document.body.classList.toggle('overflow-hidden', open);
        }

        const REGIONS = ['Toshkent shahri', 'Toshkent viloyati', 'Andijon', 'Buxoro', "Farg'ona", 'Jizzax', 'Namangan', 'Navoiy',
            'Qashqadaryo', "Qoraqalpog'iston", 'Samarqand', 'Sirdaryo', 'Surxondaryo', 'Xorazm'];

        const ROLE_META = {
            FARMER: { label: 'Fermer', badge: 'AgrarGo Farm', icon: 'fa-seedling',
                regTitle: "Fermer sifatida ro'yxatdan o'tish", regSub: "Bepul ro'yxatdan o'ting va mahsulotingizni vositachisiz soting." },
            DRIVER: { label: 'Haydovchi', badge: 'AgrarGo Driver', icon: 'fa-truck-fast',
                regTitle: "Haydovchi sifatida ro'yxatdan o'tish", regSub: "Transport ma'lumotlaringizni kiriting va yuk buyurtmalarini oling." },
            DISPATCHER: { label: 'Dispetcher', badge: 'AgrarGo Ombor', icon: 'fa-warehouse', regTitle: '', regSub: '' },
            ADMIN: { label: 'Admin', badge: 'AgrarGo Admin', icon: 'fa-user-shield', regTitle: '', regSub: '' },
            MARKET: { label: 'Market', badge: 'AgrarGo Market', icon: 'fa-store',
                regTitle: "Market sifatida ro'yxatdan o'tish", regSub: "Kompaniyangiz nomidan fermerlardan bevosita xarid qiling." },
            AGRO_SUPPLIER: { label: 'Agro-Store sotuvchisi', badge: 'AgrarGo Agro-Store', icon: 'fa-flask-vial', regTitle: '', regSub: '' },
            CONSUMER: { label: 'Xaridor', badge: 'AgrarGo Local', icon: 'fa-basket-shopping',
                regTitle: "Xaridor sifatida ro'yxatdan o'tish", regSub: "Yangi hosilni 10 kg dan buyurtma qiling: shahringizdagi Hub ombordan kuryer olib keladi." }
        };
        const REGISTER_FORM_IDS = { FARMER: 'register-form', DRIVER: 'register-driver-form', MARKET: 'register-market-form', CONSUMER: 'register-consumer-form' };
        let authRole = 'FARMER';  // ro'yxatdan o'tish formasi uchun tanlangan rol
        let loginRole = null;     // sidebar orqali tanlangan bo'lsa, kirish shu rol bilan cheklanadi

        // Viloyat ro'yxatlari (yangi formalar uchun) bir joydan to'ldiriladi
        document.querySelectorAll('select[data-regions]').forEach(function (sel) {
            REGIONS.forEach(function (r) { sel.appendChild(new Option(r, r)); });
        });

        function openAuthModal(tab, role) {
            loginRole = role || null;
            if (role) authRole = role;
            switchAuthTab(tab || 'login');
            authModal.classList.add('open');
            syncScrollLock();
        }

        function setAuthRole(role) {
            authRole = role;
            switchAuthTab('register');
        }

        function closeAuthModal() {
            authModal.classList.remove('open');
            if (typeof clearResetFlow === 'function') { clearResetFlow(); hideAllPasswords(); } // kod va token xotirada qolmasin
            syncScrollLock();
        }

        function switchAuthTab(tab, back) {
            const isLogin = tab === 'login';
            const fromReset = !!resetStep;
            const meta = ROLE_META[authRole];
            if (resetStep) {
                // Parolni tiklash oqimidan chiqish: tablar qaytadi, holat tozalanadi
                clearResetFlow();
                document.getElementById('auth-tabs').classList.remove('hidden');
            }
            loginForm.classList.toggle('hidden', !isLogin);
            Object.keys(REGISTER_FORM_IDS).forEach(function (r) {
                document.getElementById(REGISTER_FORM_IDS[r]).classList.toggle('hidden', isLogin || r !== authRole);
            });
            document.getElementById('tab-login').classList.toggle('active', isLogin);
            document.getElementById('tab-register').classList.toggle('active', !isLogin);
            document.getElementById('role-pills').classList.toggle('hidden', isLogin);
            document.querySelectorAll('.role-pill').forEach(function (b) { b.classList.toggle('active', b.dataset.role === authRole); });

            const showRole = !isLogin || loginRole;
            document.getElementById('auth-role-badge').innerText = showRole ? meta.badge : 'AgrarGo';
            document.getElementById('auth-role-icon').className = 'fa-solid ' + (showRole ? meta.icon : 'fa-user');
            document.getElementById('auth-title').innerText = isLogin
                ? (loginRole ? meta.label + ' sifatida kirish' : 'Kirish')
                : meta.regTitle;
            document.getElementById('auth-subtitle').innerText = isLogin
                ? 'Telefon raqamingiz va parolingiz bilan kiring.'
                : meta.regSub;
            paneIn(isLogin ? loginForm : document.getElementById(REGISTER_FORM_IDS[authRole]), back || (isLogin && fromReset));
            hideAuthAlert();
        }

        function showAuthAlert(messages, type, target) {
            const box = target || authAlert;
            const list = Array.isArray(messages) ? messages : [messages];
            const isError = type !== 'success' && type !== 'info';
            box.className = 'mb-5 rounded-2xl px-4 py-3 text-sm font-medium border ' + (type === 'info'
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                : isError
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300');
            box.innerHTML = list.map(function (m) {
                const div = document.createElement('div');
                div.className = 'flex items-start gap-2';
                const icon = document.createElement('i');
                icon.className = 'fa-solid mt-0.5 ' + (type === 'info' ? 'fa-circle-info' : isError ? 'fa-circle-exclamation' : 'fa-circle-check');
                const span = document.createElement('span');
                span.textContent = m; // textContent: server xabari HTML sifatida talqin qilinmaydi
                div.appendChild(icon);
                div.appendChild(span);
                return div.outerHTML;
            }).join('');
        }

        function hideAuthAlert(target) {
            const box = target || authAlert;
            box.className = 'hidden';
            box.innerHTML = '';
        }

        // "90 123 45 67" / "+998901234567" / "998901234567" -> "+998901234567"
        function normalizePhone(raw) {
            let digits = String(raw).replace(/\D/g, '');
            if (digits.startsWith('998')) digits = digits.slice(3);
            return '+998' + digits;
        }

        function setLoading(form, loading) {
            const btn = form.querySelector('.auth-submit');
            const label = btn.querySelector('span');
            btn.disabled = loading;
            if (loading) {
                btn.dataset.label = label.innerText;
                label.innerText = 'Yuborilmoqda...';
            } else if (btn.dataset.label) {
                label.innerText = btn.dataset.label;
            }
        }

        // Foydalanish shartlari aksepti (js/legal.js) shu so'rov funksiyasidan foydalanadi
        window.__legalApi = function (method, path, body) { return apiRequest(method, path, body, storageGet(TOKEN_KEY)); };

        function authRequest(path, payload, token) {
            return apiRequest('POST', path, payload, token);
        }

        async function apiRequest(method, path, payload, token, opts) {
            let res;
            try {
                const headers = {};
                if (payload !== undefined) headers['Content-Type'] = 'application/json';
                if (token) headers['Authorization'] = 'Bearer ' + token;
                res = await fetch(API_URL + path, {
                    method: method,
                    headers: headers,
                    body: payload !== undefined ? JSON.stringify(payload) : undefined
                });
            } catch (e) {
                // Oflayn navbat: tanlangan amallar IndexedDB'ga saqlanadi va aloqa tiklangach yuboriladi
                if (token && !(opts && opts.noQueue)) { const queued = await oqEnqueue(method, path, payload); if (queued) return queued; }
                console.error('[API xato]', method, path, '-> tarmoq xatosi (server ishlamayapti yoki CORS)', e);
                throw { status: 0, messages: ["Serverga ulanib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring."] };
            }
            let data = null;
            try { data = await res.json(); } catch (e) {}
            if (!res.ok) {
                const raw = data && data.message ? data.message : null;
                let messages;
                if (res.status === 400) messages = Array.isArray(raw) ? raw : [raw || "Ma'lumotlar noto'g'ri kiritilgan."];
                else if (res.status === 401) messages = [raw || "Telefon raqam yoki parol noto'g'ri."];
                else if (res.status === 403) messages = ["Bu amal faqat fermerlar uchun."];
                else if (res.status === 429) messages = [raw || "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring."];
                else if (res.status === 404) messages = ["E'lon topilmadi. U allaqachon o'chirilgan bo'lishi mumkin."];
                else if (res.status === 409) messages = [raw || "Bu telefon raqam allaqachon ro'yxatdan o'tgan."];
                else if (typeof raw === 'string' && res.status < 500) messages = [raw];
                else messages = ['Serverda xatolik yuz berdi (kod ' + res.status + "). Keyinroq qayta urinib ko'ring."];
                // Dasturchi uchun: server aniq nima qaytargani konsolda (parol yashiriladi)
                try {
                    const sent = payload && typeof payload === 'object' ? Object.assign({}, payload) : payload;
                    ['password', 'currentPassword', 'newPassword'].forEach(function (k) { if (sent && k in sent) sent[k] = '***'; });
                    console.error('[API xato]', method, path, '->', res.status, { yuborildi: sent, javob: data });
                } catch (e) {}
                if (res.status === 402 && data && data.code === 'SUBSCRIPTION_REQUIRED') setTimeout(handleSubscriptionRequired, 0);
                throw { status: res.status, messages: messages, raw: typeof raw === 'string' ? raw : null, code: data && data.code, productId: data && data.productId, botLink: data && data.botLink };
            }
            return data;
        }

        function saveSession(data) {
            storageSet(TOKEN_KEY, data.accessToken);
            rememberRole(data.user.role);
            saveUser(data.user);
        }

        function saveUser(user) {
            storageSet(USER_KEY, JSON.stringify(user));
            updateAuthButton();
        }

        function getStoredUser() {
            try { return JSON.parse(storageGet(USER_KEY)); } catch (e) { return null; }
        }

        function currentUser() {
            return storageGet(TOKEN_KEY) ? getStoredUser() : null;
        }

        // Qaysi rollarda ro'yxatdan o'tilgani eslab qolinadi: sidebar'dan rol tanlanganda kirish yoki ro'yxatdan o'tish oynasini aniqlaydi
        function rememberRole(role) {
            let roles = [];
            try { roles = JSON.parse(storageGet('agrargo_roles')) || []; } catch (e) {}
            if (roles.indexOf(role) === -1) roles.push(role);
            storageSet('agrargo_roles', JSON.stringify(roles));
        }

        function isRoleKnown(role) {
            try { return (JSON.parse(storageGet('agrargo_roles')) || []).indexOf(role) !== -1; } catch (e) { return false; }
        }

        function avatarNode(user, extraCls) {
            if (user.avatarUrl) {
                const img = el('img', 'w-full h-full object-cover ' + (extraCls || ''));
                img.src = API_URL + user.avatarUrl;
                img.alt = user.fullName;
                return img;
            }
            const initials = user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
            return el('span', extraCls || '', initials || '?');
        }

        /** Header kabinet tugmasi: rolning bosh harfi (Fermer — F, Market — M, Haydovchi — H; RU/EN da tilga mos) */
        function authInitialNode(user) {
            const roleLabel = ROLE_META[user.role] ? T(ROLE_META[user.role].label) : user.fullName;
            return el('span', 'auth-initial', (Array.from(String(roleLabel).trim())[0] || '?').toUpperCase());
        }
        function updateAuthButton() {
            const user = currentUser();
            document.dispatchEvent(new CustomEvent('auth:change', { detail: { role: user ? user.role : null } }));
            const avatarBox = document.getElementById('auth-nav-avatar');
            document.getElementById('auth-nav-label').innerText = user ? user.fullName : 'Kirish';
            document.getElementById('auth-nav-caret').classList.toggle('hidden', !user);
            const navBtn = document.getElementById('auth-nav-btn');
            navBtn.classList.toggle('is-compact', !!user); // kirgan foydalanuvchi: 40x40 ixcham tugma, ichida rolning bosh harfi
            if (user) {
                avatarBox.replaceChildren(authInitialNode(user));
                document.getElementById('account-avatar').replaceChildren(avatarNode(user));
                document.getElementById('account-name').innerText = user.fullName;
                document.getElementById('account-sub').innerText = ROLE_META[user.role] ? ROLE_META[user.role].label + ' · ' + user.phone : user.phone;
                document.getElementById('account-products-item').classList.toggle('hidden', user.role !== 'FARMER');
            } else {
                avatarBox.replaceChildren(el('i', 'fa-solid fa-user text-sm'));
                closeAccountMenu();
            }
            if (typeof renderDashHeader === 'function') renderDashHeader();
            try { bnSync(); } catch (e) { /* pastki panel hali yaratilmagan */ }
            const al = document.getElementById('auth-nav-btn');
            al.setAttribute('aria-label', user ? user.fullName : 'Kirish');
            al.title = user ? user.fullName : 'Kirish';
        }

        // Sahifa ochilganda sessiya yangilanadi (rasm, rol ma'lumotlari); token yaroqsiz bo'lsa jimgina tozalanadi
        async function refreshSession() {
            const token = storageGet(TOKEN_KEY);
            if (!token) return;
            try {
                saveUser(await apiRequest('GET', '/profile', undefined, token));
            } catch (err) {
                if (err.status === 401) { storageRemove(TOKEN_KEY); storageRemove(USER_KEY); updateAuthButton(); }
            }
        }

        // ===== Account dropdown =====
        const accountMenu = document.getElementById('account-menu');

        function closeAccountMenu() {
            accountMenu.classList.remove('open');
            document.getElementById('auth-nav-caret').classList.remove('rotate-180');
        }

        function onAuthButtonClick(event) {
            event.stopPropagation();
            if (storageGet(TOKEN_KEY)) {
                const open = accountMenu.classList.toggle('open');
                document.getElementById('auth-nav-caret').classList.toggle('rotate-180', open);
            } else {
                openAuthModal('login');
            }
        }

        function logout() {
            stopTracker('');
            storageRemove(TOKEN_KEY);
            storageRemove(USER_KEY);
            closeAccountMenu();
            closeMyProducts();
            closeDashboard();
            updateAuthButton();
            showToast('Tizimdan chiqdingiz.');
        }

        window.addEventListener('click', closeAccountMenu);

        let toastTimer = null;
        // ===== Tovush effektlari (Web Audio API): qisqa, yoqimli signallar; sozlamalardan o'chiriladi =====
        const SFX_KEY = 'agrargo_sound';
        const sfx = {
            ctx: null,
            on: storageGet(SFX_KEY) !== 'off',
            ensure: function () {
                if (!this.ctx) {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    if (!AC) return null;
                    try { this.ctx = new AC(); } catch (e) { return null; }
                }
                if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
                return this.ctx;
            },
            tone: function (freq, at, dur, o) {
                const c = this.ctx, opt = o || {};
                const osc = c.createOscillator(), g = c.createGain();
                osc.type = opt.type || 'sine';
                osc.frequency.setValueAtTime(freq, at);
                if (opt.to) osc.frequency.exponentialRampToValueAtTime(opt.to, at + dur);
                const vol = opt.vol || 0.14;
                g.gain.setValueAtTime(0.0001, at);
                g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
                g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
                osc.connect(g); g.connect(c.destination);
                osc.start(at); osc.stop(at + dur + 0.03);
            },
            play: function (name) {
                if (!this.on) return;
                const c = this.ensure();
                if (!c) return;
                const t = c.currentTime + 0.02, s = this;
                const seq = function (notes, step, dur, o) { notes.forEach(function (f, i) { s.tone(f, t + i * step, dur, o); }); };
                if (name === 'success') seq([523.25, 659.25, 783.99], 0.085, 0.22);
                else if (name === 'booking') seq([587.33, 880], 0.1, 0.26, { type: 'triangle', vol: 0.16 });
                else if (name === 'price') { s.tone(987.77, t, 0.14, { type: 'square', vol: 0.05 }); s.tone(1318.5, t + 0.09, 0.3, { type: 'square', vol: 0.05 }); }
                else if (name === 'subscription') { seq([523.25, 659.25, 783.99, 1046.5], 0.08, 0.34, { vol: 0.12 }); s.tone(1568, t + 0.3, 0.5, { vol: 0.05 }); }
                else if (name === 'victory') { seq([523.25, 659.25, 783.99, 1046.5], 0.1, 0.3, { type: 'triangle', vol: 0.15 }); s.tone(1318.5, t + 0.45, 0.6, { vol: 0.1 }); s.tone(1568, t + 0.55, 0.7, { vol: 0.07 }); }
                else if (name === 'warn') seq([440, 440], 0.16, 0.12, { type: 'triangle', vol: 0.12 });
                else if (name === 'error') s.tone(220, t, 0.28, { type: 'sawtooth', to: 150, vol: 0.07 });
                else if (name === 'sync') seq([659.25, 880, 1174.66], 0.07, 0.18, { type: 'triangle', vol: 0.12 });
                else s.tone(1200, t, 0.07, { vol: 0.08 });
            },
            set: function (on) {
                this.on = !!on;
                storageSet(SFX_KEY, on ? 'on' : 'off');
                document.querySelectorAll('[data-sfx-toggle]').forEach(function (b) { syncSoundToggle(b); });
                if (on) this.play('tick');
            }
        };
        function syncSoundToggle(b) {
            b.setAttribute('aria-pressed', String(sfx.on));
            b.title = sfx.on ? "Tovushni o'chirish" : 'Tovushni yoqish';
            b.setAttribute('aria-label', b.title);
            const i = b.querySelector('i');
            if (i) i.className = ['fa-solid', sfx.on ? 'fa-volume-high' : 'fa-volume-xmark'].join(' ');
        }

        // ===== Toast bildirishnomalar: glassmorphism, burchakda, o'zi yo'qoladi =====
        // type: 'success' (yashil) | 'error' (qizil) | 'warning' (sariq) | 'info'. Berilmasa matndan aniqlanadi.
        const TOAST_ICON = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation', info: 'fa-circle-info' };
        function toastType(msg) {
            const m = String(msg).toLowerCase();
            if (/xato|bo'lmadi|noto'g'ri|ulanib bo'lmadi|rad etildi|bloklan|ruxsat yo'q|topilmadi|muvaffaqiyatsiz|tugadi|yaroqsiz|oshmasligi|faqat .* yuklang/.test(m)) return 'error';
            if (/ehtiyot|diqqat|oflayn|internet uzildi|kutilmoqda|ogohlantir|tavsiya/.test(m)) return 'warning';
            if (/saqlandi|yangilandi|tasdiqlandi|joylandi|qo'shildi|o'chirildi|olib tashlandi|nusxalandi|muvaffaqiyatli|yuborildi|yuklab olindi|sinxronlash|bajarildi|uzaytirildi|tayyor/.test(m)) return 'success';
            return 'info';
        }
        function showToast(message, duration, type) {
            const stack = document.getElementById('toast-stack');
            if (!stack) return;
            const kind = type || toastType(message);
            const t = el('div', ['toast-item', kind].join(' '));
            t.setAttribute('role', kind === 'error' ? 'alert' : 'status');
            const ic = el('span', 'toast-ic');
            ic.appendChild(el('i', ['fa-solid', TOAST_ICON[kind]].join(' ')));
            t.appendChild(ic);
            t.appendChild(el('span', 'toast-msg', message));
            const x = el('button', 'toast-x');
            x.type = 'button'; x.setAttribute('aria-label', 'Yopish');
            x.appendChild(el('i', 'fa-solid fa-xmark'));
            t.appendChild(x);
            const life = duration || (kind === 'error' ? 5200 : 3400);
            const bar = el('i', 'toast-bar');
            bar.style.animationDuration = life + 'ms';
            t.appendChild(bar);
            let timer = null;
            const close = function () {
                clearTimeout(timer);
                t.classList.add('out');
                setTimeout(function () { t.remove(); }, 320);
            };
            const arm = function () { clearTimeout(timer); t.classList.remove('paused'); timer = setTimeout(close, life); };
            t.addEventListener('pointerenter', function () { clearTimeout(timer); t.classList.add('paused'); });
            t.addEventListener('pointerleave', arm);
            x.addEventListener('click', close);
            stack.appendChild(t);
            while (stack.children.length > 4) stack.firstChild.remove();
            arm();
            if (kind === 'error') sfx.play('error');
            else if (kind === 'warning') sfx.play('warn');
        }

        function onAuthSuccess(data, message) {
            saveSession(data);
            showAuthAlert(message, 'success');
            setTimeout(function () {
                closeAuthModal();
                loginForm.reset();
                Object.keys(REGISTER_FORM_IDS).forEach(function (r) { document.getElementById(REGISTER_FORM_IDS[r]).reset(); });
                hideAuthAlert();
                if (window.Legal) window.Legal.ensureAccepted(data.user, 'LOGIN');
                if (afterLoginAction) {
                    const action = afterLoginAction;
                    afterLoginAction = null;
                    action();
                }
            }, 1200);
        }

        loginForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            hideAuthAlert();
            const phone = normalizePhone(loginForm.phone.value);
            const password = loginForm.password.value;
            const errors = [];
            if (!/^\+998\d{9}$/.test(phone)) errors.push("Telefon raqamni to'liq kiriting (9 ta raqam).");
            if (!password) errors.push('Parolni kiriting.');
            if (errors.length) return showAuthAlert(errors);

            setLoading(loginForm, true);
            try {
                const data = await authRequest('/auth/login', loginRole ? { phone: phone, password: password, role: loginRole } : { phone: phone, password: password });
                onAuthSuccess(data, 'Xush kelibsiz, ' + data.user.fullName + '!');
            } catch (err) {
                showAuthAlert(err.messages);
            } finally {
                setLoading(loginForm, false);
            }
        });

        // ===== E'LON JOYLASH / TAHRIRLASH =====
        const productModal = document.getElementById('product-modal');
        const productAlert = document.getElementById('product-alert');
        const productForm = document.getElementById('product-form');
        // Birlik tanlanganda: yashik/qop uchun «1 birlik necha kg» maydoni va narx yorlig'i almashadi
        function syncUnitUi(userChange) {
            const u = document.getElementById('prod-unit').value, box = window.FarmerEase && window.FarmerEase.SaleUnit.isBox(u);
            const wrap = document.getElementById('prod-unitkg-wrap'), lab = document.getElementById('prod-price-label');
            wrap.classList.toggle('hidden', !box);
            lab.textContent = box ? T("Narxi (1 {0}, so'm)", T(u)) : T("Narxi (1 kg, so'm)");
            document.getElementById('prod-unitkg-label').textContent = box ? T('1 {0} necha kg?', T(u)) : '';
            document.getElementById('prod-unit-note').classList.toggle('hidden', !!box);
            if (box && userChange) document.getElementById('prod-unitkg').value = window.FarmerEase.SaleUnit.defaultKg(u);
        }
        let editingProduct = null; // null = yangi e'lon, aks holda tahrirlanayotgan e'lon

        function onPostAdClick() {
            if (storageGet(TOKEN_KEY)) {
                openProductModal();
            } else {
                afterLoginAction = function () { openProductModal(); };
                openAuthModal('login');
                showAuthAlert("E'lon joylash uchun avval tizimga kiring.", 'info');
            }
        }

        // E'lon rasmlari: mavjudlari (serverda) va yangi tanlanganlari (saqlashda yuklanadi); jami 1-5 ta
        const PROD_MAX_PHOTOS = 5, PROD_PHOTO_BYTES = 4 * 1024 * 1024;
        const prodPhotos = { existing: [], pending: [] };
        function renderProdPhotoPreviews() {
            const box = document.getElementById('prod-photo-previews');
            const mk = function (src, onRemove, label) {
                const w = el('div', 'relative aspect-square rounded-xl overflow-hidden border border-white/15');
                const im = el('img', 'w-full h-full object-cover'); im.src = src; im.alt = label; w.appendChild(im);
                const x = el('button', 'absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white text-xs flex items-center justify-center'); x.type = 'button'; x.setAttribute('aria-label', T("Rasmni olib tashlash")); x.appendChild(el('i', 'fa-solid fa-xmark'));
                x.addEventListener('click', onRemove); w.appendChild(x);
                return w;
            };
            const nodes = [];
            prodPhotos.existing.forEach(function (u, i) { nodes.push(mk(productPhotoUrl(u), function () { prodPhotos.existing.splice(i, 1); prodPhotos.removed.push(i); renderProdPhotoPreviews(); }, 'photo')); });
            prodPhotos.pending.forEach(function (f, i) { const w = mk(URL.createObjectURL(f), function () { prodPhotos.pending.splice(i, 1); renderProdPhotoPreviews(); }, f.name); nodes.push(w); });
            box.replaceChildren.apply(box, nodes);
        }
        prodPhotos.removed = [];
        document.getElementById('prod-photos').addEventListener('change', function (e) {
            const errors = [];
            Array.prototype.forEach.call(e.target.files, function (f) {
                if (prodPhotos.existing.length + prodPhotos.pending.length >= PROD_MAX_PHOTOS) { if (!errors.length) errors.push("Ko'pi bilan " + PROD_MAX_PHOTOS + " ta rasm yuklash mumkin."); return; }
                if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { errors.push(f.name + ': faqat JPG, PNG yoki WEBP.'); return; }
                if (f.size > PROD_PHOTO_BYTES) { errors.push(f.name + ': 4 MB dan oshmasligi kerak.'); return; }
                prodPhotos.pending.push(f);
            });
            e.target.value = '';
            if (errors.length) showAuthAlert(errors, 'error', productAlert); else hideAuthAlert(productAlert);
            renderProdPhotoPreviews();
        });
        async function uploadProductPhoto(id, file, token) {
            const fd = new FormData(); fd.append('file', file);
            const res = await fetch(API_URL + '/products/' + id + '/photos', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd });
            if (!res.ok) { const j = await res.json().catch(function () { return {}; }); throw { status: res.status, messages: [].concat(j.message || 'Rasm yuklanmadi') }; }
            return res.json();
        }

        let raAgentPanel = null; // Hududiy Agent kaliti (e'lon formasi)
        let metroBlock = null; // Metrologiya pasporti bloki (e'lon formasi)
        let phBlock = null; // Pre-Harvest bloki (e'lon formasi)
        let trBlock = null; // Tara ijarasi bloki (e'lon formasi)
        function openProductModal(product, prefill) {
            editingProduct = product || null;
            const pr = product || prefill || null; // prefill: «Oldingi e'lonni takrorlash» (yangi e'lon, maydonlar oldingisidan)
            prodPhotos.existing = product && product.photos ? product.photos.slice() : [];
            prodPhotos.pending = []; prodPhotos.removed = [];
            hideAuthAlert(productAlert);
            productForm.reset();
            const f = productForm;
            if (pr) {
                f.elements['name'].value = pr.name;
                f.category.value = pr.category;
                // Ro'yxatda yo'q kategoriya (eski ma'lumot) bo'lsa "Boshqa" tanlanadi
                if (f.category.value !== pr.category) f.category.value = 'Boshqa';
                // Katta hajm (butun tonna) tonnada ko'rsatiladi
                const q = Number(pr.quantityKg);
                if (q >= 1000 && q % 1000 === 0) { f.unit.value = 'tonna'; f.quantityKg.value = q / 1000; } else { f.unit.value = 'kg'; f.quantityKg.value = q; }
                f.pricePerKg.value = Number(pr.pricePerKg);
                const sd = window.FarmerEase && window.FarmerEase.SaleUnit.describe(pr);
                if (sd) { f.unit.value = sd.key; document.getElementById('prod-unitkg').value = Number(pr.unitWeightKg); f.quantityKg.value = Math.round(Number(pr.quantityKg) / Number(pr.unitWeightKg) * 100) / 100; f.pricePerKg.value = Number(pr.unitPrice); }
                f.harvestDate.value = pr.harvestDate ? pr.harvestDate.slice(0, 10) : '';
                f.deliveryPayer.value = pr.deliveryPayer || 'BUYER';
                f.packagingKind.value = pr.packagingKind || ''; f.priceBagPerKg.value = pr.priceBagPerKg ? Number(pr.priceBagPerKg) : ''; f.priceCratePerKg.value = pr.priceCratePerKg ? Number(pr.priceCratePerKg) : ''; f.priceStdCratePerKg.value = pr.priceStdCratePerKg ? Number(pr.priceStdCratePerKg) : '';
            }
            renderProdPhotoPreviews(); syncUnitUi(false);
            // Manzil: fermer profilidagi manzil oldindan to'ldiriladi (o'zgartirilsa profilga saqlanadi)
            f.address.value = ''; f.address.dataset.orig = '';
            authed('GET', '/profile').then(function (u) {
                const ad = (u && u.farmer && u.farmer.address) || '';
                if (!f.address.value) f.address.value = ad;
                f.address.dataset.orig = ad;
                // Ro'yxatdan o'tishda hudud so'ralmagan bo'lsa (soddalashtirilgan ro'yxat), birinchi e'londa to'ldiriladi
                const geo = document.getElementById('prod-geo'), need = !!(u && u.farmer && !(u.farmer.region && u.farmer.district));
                if (geo) { geo.classList.toggle('hidden', !need); geo.dataset.need = need ? '1' : ''; document.getElementById('prod-region').value = (u && u.farmer && u.farmer.region) || ''; document.getElementById('prod-district').value = (u && u.farmer && u.farmer.district) || ''; }
            }).catch(function () {});
            // Hududiy Agent: faqat yangi e'londa, tasdiqlangan agentga "Dehqon nomidan joylash" kaliti ko'rinadi
            const raSlot = document.getElementById('ra-slot');
            if (raSlot) {
                raSlot.replaceChildren(); raAgentPanel = null;
                if (!product && window.RegionalAgent) {
                    window.RegionalAgent.listingPanel({ form: f, getAmount: function () { return { qty: Number(f.quantityKg.value) * (f.unit.value === 'tonna' ? 1000 : 1), price: Number(f.pricePerKg.value) }; } }).then(function (pnl) {
                        if (pnl && productModal.classList.contains('open') && !editingProduct) { raAgentPanel = pnl; raSlot.replaceChildren(pnl); }
                    });
                }
            }
            // Standartlashtirish va Metrologiya Pasporti (nav, qadoq, Brutto/Tara/Netto, tarozi sertifikati)
            const mtSlot = document.getElementById('metro-slot');
            if (mtSlot && window.Metrology) {
                if (!metroBlock) { metroBlock = window.Metrology.formBlock({ onNet: function (n) { if (n !== null) { f.quantityKg.value = n; f.unit.value = 'kg'; f.unit.dispatchEvent(new Event('change', { bubbles: true })); f.quantityKg.dispatchEvent(new Event('input', { bubbles: true })); } } }); mtSlot.replaceChildren(metroBlock); }
                metroBlock.setValue(product || {});
            }
            const demoBtn = document.getElementById('product-demo'); if (demoBtn) demoBtn.hidden = !!product; // faqat yangi e'londa
            // Pre-Harvest kaliti + "Tara ijaraga olish" tugmasi
            const phSlot = document.getElementById('ph-slot');
            if (phSlot && window.PreHarvest) {
                if (!phBlock) { phBlock = window.PreHarvest.formBlock(); phSlot.replaceChildren(phBlock.node); if (window.Tare) { trBlock = window.Tare.rentBlock(); phSlot.appendChild(trBlock.node); } }
                if (trBlock) trBlock.reset();
                phBlock.setValue(product || {});
            }
            document.getElementById('product-title').innerText = product ? "E'lonni tahrirlash" : "Yangi e'lon qo'shish";
            document.getElementById('product-subtitle').innerText = product
                ? "Ma'lumotlarni o'zgartirib, saqlang."
                : "Mahsulotingiz haqida ma'lumot kiriting.";
            document.getElementById('product-badge').innerText = product ? 'Tahrirlash' : "E'lon Joylash";
            document.getElementById('product-badge-icon').className = 'fa-solid ' + (product ? 'fa-pen' : 'fa-plus');
            const submitLabel = f.querySelector('.auth-submit span');
            submitLabel.innerText = product ? 'Saqlash' : "E'lonni joylash";
            delete f.querySelector('.auth-submit').dataset.label;
            productModal.classList.add('open');
            syncScrollLock();
        }

        function closeProductModal() {
            productModal.classList.remove('open');
            // Panel ochiq bo'lsa, sahifa skrolli baribir bloklanib turadi
            syncScrollLock();
        }

        // Token eskirgan/yaroqsiz: sessiyani tozalab, qayta kirishga yo'naltiramiz
        function handleSessionExpired(nextAction) {
            stopTracker('');
            storageRemove(TOKEN_KEY);
            storageRemove(USER_KEY);
            updateAuthButton();
            closeProductModal();
            closeMyProducts();
            closeDashboard();
            closeBookingModal();
            closePaymentModal();
            closeWhModal();
            afterLoginAction = nextAction || null; // kirgach shu amal qayta bajariladi
            openAuthModal('login');
            showAuthAlert('Sessiya tugagan. Iltimos, qayta kiring.', 'info');
        }

        document.getElementById('prod-unit').addEventListener('change', function () { syncUnitUi(true); });
        productForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            hideAuthAlert(productAlert);
            const f = productForm;
            const payload = {
                name: f.elements['name'].value.trim(),
                category: f.category.value,
                quantityKg: Number(f.quantityKg.value) * (f.unit.value === 'tonna' ? 1000 : 1),
                pricePerKg: Number(f.pricePerKg.value),
                deliveryPayer: f.deliveryPayer.value || 'BUYER'
            };
            // Qadoq turi va qadoq bo'yicha alohida narxlar (ixtiyoriy)
            if (f.packagingKind.value) payload.packagingKind = f.packagingKind.value;
            [['priceBagPerKg'], ['priceCratePerKg'], ['priceStdCratePerKg']].forEach(function (k) { const v = Number(f[k[0]].value); if (v > 0) payload[k[0]] = v; });
            // Yashik/qop: son × 1 birlik og'irligi = kg; 1 birlik narxi / og'irlik = so'm/kg (server kg bilan ishlaydi)
            const boxKey = f.unit.value;
            if (window.FarmerEase && window.FarmerEase.SaleUnit.isBox(boxKey)) {
                const uk = Number(document.getElementById('prod-unitkg').value);
                const bp = window.FarmerEase.SaleUnit.payload(boxKey, Number(f.quantityKg.value), uk, Number(f.pricePerKg.value));
                if (!(uk >= 1 && uk <= 2000)) { return showAuthAlert([T('1 {0} necha kg?', T(boxKey))], 'error', productAlert); }
                if (bp) Object.assign(payload, bp);
            }
            // Tahrirlashda sana tozalansa null yuboriladi (server sanani o'chiradi)
            if (f.harvestDate.value) payload.harvestDate = f.harvestDate.value;
            else if (editingProduct) payload.harvestDate = null;

            const errors = [];
            if (payload.name.length < 2) errors.push('Mahsulot nomini kiriting.');
            if (!(payload.quantityKg > 0)) errors.push("Vaznni kiriting (0 dan katta bo'lsin).");
            if (!(payload.pricePerKg > 0)) errors.push("Narxni kiriting (0 dan katta bo'lsin).");
            if (!payload.category) errors.push('Toifani tanlang.'); // toifa katalog filtri uchun majburiy
            const addr = f.address.value.trim();
            if (addr && addr.length < 3) errors.push("Manzilni to'liq kiriting.");
            const geoEl = document.getElementById('prod-geo'), geoNeed = !!(geoEl && geoEl.dataset.need === '1');
            const gRegion = document.getElementById('prod-region').value, gDistrict = document.getElementById('prod-district').value.trim();
            if (geoNeed && !gRegion) errors.push('Viloyatni tanlang.');
            if (geoNeed && gDistrict.length < 2) errors.push('Tumanni kiriting.');
            if (raAgentPanel && !editingProduct) {
                const raErr = raAgentPanel.validate(); if (raErr) errors.push(raErr);
                else if (raAgentPanel.managedFarmerId()) payload.managedFarmerId = raAgentPanel.managedFarmerId();
            }
            if (metroBlock) {
                const mtErr = metroBlock.validate();
                if (mtErr) errors.push(mtErr);
                else { Object.assign(payload, metroBlock.value()); if (metroBlock.netKg() !== null) { payload.quantityKg = metroBlock.netKg(); delete payload.saleUnit; delete payload.unitWeightKg; delete payload.unitPrice; } } // narx faqat Netto bo'yicha
            }
            if (phBlock) {
                const phErr = phBlock.validate();
                if (phErr) errors.push(phErr); else Object.assign(payload, phBlock.value());
            }
            if (trBlock) { const trErr = trBlock.validate(); if (trErr) errors.push(trErr); }
            if (errors.length) return showAuthAlert(errors, 'error', productAlert);

            const token = storageGet(TOKEN_KEY);
            const editing = editingProduct;
            const retry = function () { openProductModal(editing); };
            if (!token) return handleSessionExpired(retry);

            setLoading(productForm, true);
            try {
                if (geoNeed) { await apiRequest('PATCH', '/profile', { region: gRegion, district: gDistrict }, token); geoEl.dataset.need = ''; }
                const saved = editing ? await apiRequest('PUT', '/products/' + editing.id, payload, token) : await apiRequest('POST', '/products', payload, token);
                if (saved && saved.__queued) { closeProductModal(); return; } // oflayn saqlandi: xabar allaqachon ko'rsatilgan
                // Rasmlar: olib tashlanganlari o'chiriladi (katta indeksdan), yangilari ketma-ket yuklanadi
                if (editing && prodPhotos.removed.length) {
                    const orig = (editing.photos || []).slice(); const gone = orig.filter(function (u) { return prodPhotos.existing.indexOf(u) === -1; });
                    for (let gi = gone.length - 1; gi >= 0; gi--) await apiRequest('DELETE', '/products/' + editing.id + '/photos/' + orig.indexOf(gone[gi]), undefined, token);
                }
                // Manzil o'zgargan bo'lsa fermer profiliga saqlanadi (yuk olib ketish manzili)
                if (addr && addr !== f.address.dataset.orig) await apiRequest('PATCH', '/profile', { address: addr }, token).catch(function () {});
                if (!editing) editingProduct = saved; // rasm yuklash xato bo'lsa qayta urinish dublikat e'lon yaratmasin
                for (const file of prodPhotos.pending.slice()) { await uploadProductPhoto(saved.id, file, token); prodPhotos.pending.shift(); }
                if (trBlock && trBlock.enabled()) { try { await trBlock.submit(); showToast(T("Ijara so'rovi yuborildi. Tasdiqlangach depozit kafolat hisobida muzlatiladi."), 4500); trBlock.reset(); } catch (e) { showToast(e.message || T('Xatolik yuz berdi'), 5000); } }
                if (raAgentPanel) raAgentPanel.reset();
                showAuthAlert(editing ? "E'lon yangilandi!" : "E'lon muvaffaqiyatli joylandi!", 'success', productAlert);
                setTimeout(function () {
                    closeProductModal();
                    hideAuthAlert(productAlert);
                }, 1000);
                if (bookInst) refreshBook();
                if (dashboardView.classList.contains('open') && dashTab === 'products') setTimeout(function () { selectDashTab('products'); }, 1100); // E'lonlarim ro'yxati yangilansin
            } catch (err) {
                if (err.status === 401) {
                    // Tahrirlashda kiritilgan qiymatlar yo'qolmasligi uchun forma qayta ochilganda eski holatga qaytadi
                    return handleSessionExpired(retry);
                }
                showAuthAlert(err.messages, 'error', productAlert);
            } finally {
                setLoading(productForm, false);
            }
        });

        // ===== MENING E'LONLARIM: 3D kitob (js/book/agrar-book.js, index.html'da ulangan) =====
        let myProducts = [];

        function formatNumber(n) {
            return Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
        }

        function formatDate(iso) {
            if (!iso) return null;
            const d = new Date(iso);
            return String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + d.getUTCFullYear();
        }

        function el(tag, cls, text) {
            const node = document.createElement(tag);
            if (cls) node.className = cls;
            if (text !== undefined) node.textContent = text; // textContent: XSS'dan himoya
            return node;
        }

        // ===== «Mening e'lonlarim» 3D kitobi =====
        // Kitob index.html'dagi <script src="js/book/agrar-book.js"> orqali ulanadi va global AgrarBook obyektini beradi.
        // Eski (3D'siz) bundle keshda qolgan bo'lsa AgrarBook.version bo'lmaydi: u holda yangi nusxa bir marta majburan yuklanadi.
        const BOOK_VERSION = 3;
        const BOOK_SRC = 'js/book/agrar-book.js?v=' + BOOK_VERSION;
        let bookPromise = null, bookInst = null;
        const bookReady = function () { return !!(window.AgrarBook && typeof window.AgrarBook.mount === 'function' && window.AgrarBook.version >= BOOK_VERSION); };
        function loadBookLib() {
            if (bookReady()) return Promise.resolve(window.AgrarBook);
            if (bookPromise) return bookPromise;
            bookPromise = new Promise(function (resolve, reject) {
                const s = document.createElement('script');
                s.src = BOOK_SRC + '&_=' + Date.now(); // keshni chetlab o'tadi
                s.onload = function () { bookReady() ? resolve(window.AgrarBook) : reject(new Error('AgrarBook topilmadi yoki eski versiya')); };
                s.onerror = function () { reject(new Error('agrar-book.js yuklanmadi')); };
                document.head.appendChild(s);
            }).catch(function (e) { bookPromise = null; throw e; });
            return bookPromise;
        }
        // Kitobning API adapteri: xatolar { messages } bilan kitob formasiga qaytariladi, 401 da sessiya yangilanadi
        async function bookCall(method, path, payload) {
            const token = storageGet(TOKEN_KEY);
            if (!token) { closeBook(); handleSessionExpired(openMyProducts); throw { messages: [] }; }
            try {
                return await apiRequest(method, path, payload, token);
            } catch (err) {
                if (err.status === 401) { closeBook(); handleSessionExpired(openMyProducts); }
                throw err;
            }
        }
        async function refreshBook() {
            try { myProducts = await apiRequest('GET', '/products', undefined, storageGet(TOKEN_KEY)); } catch (e) { return; }
            if (bookInst) bookInst.update({ products: myProducts });
        }
        function closeBook() {
            if (bookInst) { bookInst.unmount(); bookInst = null; }
            const root = document.getElementById('book-root');
            if (root) root.remove();
            syncScrollLock();
        }
        async function openMyProducts() {
            closeAccountMenu();
            if (!storageGet(TOKEN_KEY)) return handleSessionExpired(openMyProducts);
            let lib;
            try { lib = await loadBookLib(); }
            catch (e) { console.error('[Kitob] yuklanmadi:', e); return showToast("Kitobni yuklab bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.", 4500, 'error'); }
            if (bookInst) return;
            let list;
            try { list = await bookCall('GET', '/products'); } catch (err) { if (err.status !== 401) showToast((err.messages && err.messages[0]) || "E'lonlarni yuklab bo'lmadi.", 4500, 'error'); return; }
            myProducts = list;
            const root = el('div');
            root.id = 'book-root';
            root.classList.add('open');
            document.body.appendChild(root);
            bookInst = lib.mount(root, {
                products: list,
                onClose: closeBook,
                onCreate: async function (payload) { const r = await bookCall('POST', '/products', payload); showToast("E'lon muvaffaqiyatli joylandi!", 3000, 'success'); await refreshBook(); return r; },
                onUpdate: async function (id, payload) { const r = await bookCall('PUT', '/products/' + id, payload); showToast("E'lon yangilandi!", 3000, 'success'); await refreshBook(); return r; },
                onArchive: async function (p) {
                    const next = p.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED';
                    try { await bookCall('PUT', '/products/' + p.id, { status: next }); showToast(next === 'ARCHIVED' ? "E'lon arxivlandi." : "E'lon qayta faollashtirildi."); }
                    catch (err) { if (err.messages && err.messages[0]) showToast(err.messages[0]); }
                    await refreshBook();
                },
                onDelete: async function (id) {
                    try { await bookCall('DELETE', '/products/' + id); showToast("E'lon o'chirildi."); }
                    catch (err) { if (err.messages && err.messages[0]) showToast(err.messages[0]); }
                    await refreshBook();
                }
            });
            console.info('[Kitob] renderer:', bookInst.renderer); // 'webgl' — 3D kitob; 'css' — faqat xato/WebGL yo'q bo'lsa
            syncScrollLock();
        }

        function closeMyProducts() { closeBook(); }


        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') return;
            if (fpPop) { closeFormulaPopover(); return; } // popover ochiq bo'lsa faqat u yopiladi
            if (tourState.active || notFoundView.classList.contains('open')) return; // tur va 404 o'z Escape'ini boshqaradi: kabinet yopilmasin
            if (document.getElementById('bd-modal').classList.contains('open')) closeBdModal();
            else if (document.getElementById('face-modal').classList.contains('open')) closeFaceModal();
            else if (document.getElementById('lo-modal').classList.contains('open')) closeLoModal();
            else if (document.getElementById('ct-modal').classList.contains('open')) closeCtModal();
            else if (document.getElementById('of-modal').classList.contains('open')) closeOfModal();
            else if (document.getElementById('ltl-modal').classList.contains('open')) closeLtlModal();
            else if (document.getElementById('rate-modal').classList.contains('open')) closeRateModal();
            else if (document.getElementById('price-modal').classList.contains('open')) closePriceModal();
            else if (document.getElementById('dp-modal').classList.contains('open')) closeDpModal();
            else if (whModal.classList.contains('open')) closeWhModal();
            else if (paymentModal.classList.contains('open')) closePaymentModal();
            else if (bookingModal.classList.contains('open')) closeBookingModal();
            else if (productModal.classList.contains('open')) closeProductModal();
            else if (authModal.classList.contains('open')) closeAuthModal();
            else if (bookInst) closeBook();
            else if (dashboardView.classList.contains('open')) closeDashboard();
            else if (catalogView.classList.contains('open')) closeCatalog();
            else closeAccountMenu();
        });

        // ===== MARKET (ochiq e'lonlar katalogi) =====
        const marketGrid = document.getElementById('market-grid');
        const marketState = { q: '', category: '', region: '', sort: 'newest', page: 1, minPrice: undefined, maxPrice: undefined, minQty: undefined, maxQty: undefined };
        const MARKET_LIMIT = 12;
        let marketRequestId = 0;

        const CATEGORY_ICONS = {
            'Sabzavot': 'fa-carrot', 'Meva': 'fa-apple-whole', 'Poliz': 'fa-leaf', 'Don': 'fa-wheat-awn', 'Boshqa': 'fa-box'
        };

        // Katalog (e'lonlar) bosh sahifadan alohida oyna: nav qidiruvi, filtrlar, pastki «Bozor» va kabinetlardagi «Katalog» shuni ochadi
        const catalogView = document.getElementById('catalog-view');
        function openCatalog(focusFilters) {
            if (focusFilters) { // "Filtrlar" tugmasi: panelni ochib qo'yadi (telefonda yig'ilgan bo'ladi)
                const f = document.getElementById('market-filters');
                f.classList.remove('filters-collapsed');
                document.getElementById('filters-toggle').setAttribute('aria-expanded', 'true');
            }
            if (typeof dashboardView !== 'undefined' && dashboardView.classList.contains('open')) closeDashboard();
            catalogView.classList.add('open');
            catalogView.setAttribute('aria-hidden', 'false');
            catalogView.scrollTo({ top: 0, behavior: 'auto' });
            syncScrollLock();
            try { bnSync(); } catch (e) {}
        }
        function closeCatalog() {
            catalogView.classList.remove('open');
            catalogView.setAttribute('aria-hidden', 'true');
            syncScrollLock();
            try { bnSync(); } catch (e) {}
        }
        function scrollToMarket(focusFilters) { openCatalog(focusFilters); }

        // stay=true: filtr panelidan bosilganda sahifa sakramaydi
        function setMarketCategory(category, stay) {
            marketState.category = category;
            marketState.page = 1;
            // Dropdown matni bilan sinxron (chip'dan olib tashlanganda ham)
            setCatLabel(category);
            loadMarket();
            if (!stay) scrollToMarket();
        }

        function runMarketSearch(scroll) {
            marketState.q = document.getElementById('market-search').value.trim();
            marketState.page = 1;
            loadMarket();
            if (scroll) scrollToMarket();
        }

        let marketSearchTimer = null;
        document.getElementById('market-search').addEventListener('input', function () {
            clearTimeout(marketSearchTimer);
            marketSearchTimer = setTimeout(function () { runMarketSearch(false); }, 350);
        });
        document.getElementById('market-search').addEventListener('keydown', function (e) {
            if (e.key === 'Enter') { clearTimeout(marketSearchTimer); runMarketSearch(true); }
        });
        document.getElementById('market-search-btn').addEventListener('click', function () {
            clearTimeout(marketSearchTimer);
            runMarketSearch(true);
        });
        document.getElementById('market-region').addEventListener('change', function (e) {
            marketState.region = e.target.value;
            marketState.page = 1;
            loadMarket();
        });
        document.getElementById('market-sort').addEventListener('change', function (e) {
            marketState.sort = e.target.value;
            marketState.page = 1;
            loadMarket();
        });

        function clearMarketFilters() {
            marketState.q = ''; marketState.category = ''; marketState.region = ''; marketState.page = 1;
            marketState.minPrice = marketState.maxPrice = marketState.minQty = marketState.maxQty = undefined;
            priceSlider.reset(); qtySlider.reset();
            document.getElementById('market-search').value = '';
            document.getElementById('market-region').value = '';
            setCatLabel('');
            loadMarket();
        }

        function renderMarketChips() {
            const box = document.getElementById('market-chips');
            box.replaceChildren();
            const chips = [];
            if (marketState.q) chips.push(['fa-magnifying-glass', '"' + marketState.q + '"', function () {
                marketState.q = ''; document.getElementById('market-search').value = ''; marketState.page = 1; loadMarket();
            }]);
            if (marketState.category) chips.push(['fa-tag', marketState.category, function () { setMarketCategory(''); }]);
            if (marketState.region) chips.push(['fa-location-dot', marketState.region, function () {
                marketState.region = ''; document.getElementById('market-region').value = ''; marketState.page = 1; loadMarket();
            }]);
            if (marketState.minPrice !== undefined || marketState.maxPrice !== undefined) chips.push(['fa-coins', T('Narx: {0} — {1}', formatNumber(marketState.minPrice === undefined ? (marketRanges.price ? marketRanges.price.min : 0) : marketState.minPrice), formatNumber(marketState.maxPrice === undefined ? (marketRanges.price ? marketRanges.price.max : 0) : marketState.maxPrice)), function () {
                marketState.minPrice = marketState.maxPrice = undefined; priceSlider.reset(); marketState.page = 1; loadMarket();
            }]);
            if (marketState.minQty !== undefined || marketState.maxQty !== undefined) chips.push(['fa-weight-hanging', T('Miqdor: {0} — {1} kg', formatNumber(marketState.minQty === undefined ? (marketRanges.quantity ? marketRanges.quantity.min : 0) : marketState.minQty), formatNumber(marketState.maxQty === undefined ? (marketRanges.quantity ? marketRanges.quantity.max : 0) : marketState.maxQty)), function () {
                marketState.minQty = marketState.maxQty = undefined; qtySlider.reset(); marketState.page = 1; loadMarket();
            }]);
            if (!chips.length) {
                box.appendChild(el('span', 'text-sm text-slate-400 font-semibold', 'Barcha faol e\'lonlar'));
                return;
            }
            chips.forEach(function (c) {
                const b = el('button', 'flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25 transition');
                b.type = 'button';
                b.title = "Filtrni olib tashlash";
                b.appendChild(el('i', 'fa-solid ' + c[0]));
                b.appendChild(el('span', 'max-w-[12rem] truncate', c[1]));
                b.appendChild(el('i', 'fa-solid fa-xmark text-[10px]'));
                b.addEventListener('click', c[2]);
                box.appendChild(b);
            });
            const clear = el('button', 'text-xs font-bold text-slate-400 hover:text-white underline underline-offset-2 ml-1', 'Hammasini tozalash');
            clear.type = 'button';
            clear.addEventListener('click', clearMarketFilters);
            box.appendChild(clear);
        }

        function renderMarketSkeleton() {
            marketGrid.replaceChildren();
            for (let i = 0; i < 8; i++) {
                const c = el('div', 'sk-card');
                c.setAttribute('aria-hidden', 'true');
                c.appendChild(sk('sk-round h-5 w-24'));
                c.appendChild(sk('h-7 w-3/4'));
                c.appendChild(sk('h-10 w-1/2'));
                c.appendChild(sk('h-16 w-full'));
                c.appendChild(sk('h-11 w-full'));
                marketGrid.appendChild(c);
            }
        }

        function renderMarketMessage(icon, title, text, actionLabel, action) {
            marketGrid.replaceChildren();
            document.getElementById('market-pagination').replaceChildren();
            const box = el('div', 'col-span-full text-center py-16 space-y-4');
            box.appendChild(icon.indexOf('fa-magnifying-glass') !== -1 ? emptyArt(actionLabel ? 'search' : 'listings') : el('i', 'fa-solid text-5xl text-emerald-400 ' + icon));
            box.appendChild(el('h3', 'text-xl font-bold text-white', title));
            box.appendChild(el('p', 'text-slate-400 text-sm max-w-md mx-auto', text));
            if (actionLabel) {
                const b = el('button', 'px-6 py-2.5 rounded-xl border border-emerald-500/40 text-emerald-400 text-sm font-bold hover:bg-emerald-500/10 transition', actionLabel);
                b.type = 'button';
                b.addEventListener('click', action);
                box.appendChild(b);
            }
            marketGrid.appendChild(box);
        }

        async function loadMarket() {
            if (typeof marketMode !== 'undefined' && marketMode === 'local') return loadLocalMarket();
            const reqId = ++marketRequestId; // eski (kechikkan) javoblar yangisini bosib ketmasin
            renderMarketChips();
            syncMarketFilterUi();
            renderMarketSkeleton();
            document.getElementById('market-pagination').replaceChildren();
            const params = new URLSearchParams({ sort: marketState.sort, page: marketState.page, limit: MARKET_LIMIT });
            if (marketState.q) params.set('q', marketState.q);
            if (marketState.category) params.set('category', marketState.category);
            if (marketState.region) params.set('region', marketState.region);
            ['minPrice', 'maxPrice', 'minQty', 'maxQty'].forEach(function (k) { if (marketState[k] !== undefined) params.set(k, String(marketState[k])); });
            try {
                const data = await apiRequest('GET', '/marketplace?' + params.toString());
                if (reqId !== marketRequestId) return;
                renderMarket(data);
            } catch (err) {
                if (reqId !== marketRequestId) return;
                document.getElementById('market-count').innerText = '';
                renderMarketMessage('fa-triangle-exclamation text-rose-400', "E'lonlarni yuklab bo'lmadi", err.messages[0], 'Qayta urinish', loadMarket);
            }
        }

        function renderMarket(data) {
            const meta = data.meta;
            applyMarketRanges(meta.ranges);
            document.getElementById('market-count').innerText = meta.total
                ? 'Topildi: ' + meta.total + " ta e'lon"
                : '';
            if (!data.items.length) {
                const filtered = marketActiveFilterCount() > 0;
                if (meta.total > 0 && marketState.page > meta.totalPages) { marketState.page = meta.totalPages; return loadMarket(); }
                if (!filtered && !marketState.q && window.MarketEmpty) { document.getElementById('market-pagination').replaceChildren(); return window.MarketEmpty.render(marketGrid); }
                return renderMarketMessage('fa-magnifying-glass', filtered ? 'Hech narsa topilmadi' : "Hozircha e'lonlar yo'q",
                    filtered ? "So'rovingiz bo'yicha faol e'lon yo'q. Filtrlarni o'zgartirib ko'ring." : "Fermerlar e'lon joylashi bilan bu yerda ko'rinadi.",
                    filtered ? 'Filtrlarni tozalash' : null, clearMarketFilters);
            }
            marketGrid.replaceChildren.apply(marketGrid, data.items.map(buildMarketCard));
            renderMarketPagination(meta);
        }

        // ===== QIZIL YULDUZCHA (penalty) reyting va DQQ ogohlantirishi =====
        const RISK_POINTS = 2, BAN_POINTS = 5;
        /** Hamkor yonidagi qizil yulduzcha belgisi (0 bo'lsa — hech narsa) */
        function penaltyBadge(points) {
            const n = Number(points) || 0;
            if (n <= 0) return null;
            const b = el('span', 'penalty-badge inline-flex items-center gap-1 ml-1.5 px-2 py-0.5 rounded-full border text-[11px] font-black align-middle');
            b.classList.add.apply(b.classList, (n >= RISK_POINTS ? 'border-rose-500/60 bg-rose-500/20 text-rose-200' : 'border-rose-500/30 bg-rose-500/10 text-rose-300').split(' '));
            b.dataset.penalty = String(n);
            b.title = T('Qizil yulduzcha: {0}/5', n);
            b.appendChild(el('i', 'fa-solid fa-star text-rose-500'));
            b.appendChild(el('span', '', String(n)));
            return b;
        }
        function withPenalty(node, points) { const b = penaltyBadge(points); if (b && node) node.appendChild(b); return node; }
        /** 2+ qizil yulduzli hamkor bilan bitim oldidan rasmiy DQQ ogohlantirishi; Promise<boolean> */
        function confirmRisk(points) {
            const n = Number(points) || 0;
            if (n < RISK_POINTS) return Promise.resolve(true);
            return new Promise(function (resolve) {
                const ov = el('div', 'fixed inset-0 z-[95] bg-black/80 flex items-center justify-center p-4');
                ov.id = 'risk-modal'; ov.style.zIndex = '95'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true');
                const card = el('div', 'w-full max-w-md rounded-3xl border border-rose-500/50 bg-slate-900 p-6 space-y-4 shadow-2xl shadow-rose-500/20');
                const head = el('div', 'flex items-center gap-3 text-rose-300');
                head.appendChild(el('i', 'fa-solid fa-triangle-exclamation text-2xl'));
                head.appendChild(el('div', 'font-extrabold uppercase tracking-wider text-sm', T('Red-flag: {0}/5 qizil daraja', n)));
                card.appendChild(head);
                card.appendChild(el('p', 'text-sm text-slate-200 leading-relaxed', T("DQQ OGOHLANTIRISHI: Ushbu hamkor shartnoma majburiyatlarini buzganligi va asossiz bekor qilishlar sababli platforma xavfsizlik tizimi tomonidan red-flag ({0}/5 qizil daraja) olgan. Ushbu hamkor bilan ishlash yuqori moliyaviy va logistik xavf tug'dirishi mumkin. Ishlashni tasdiqlaysizmi?", n)));
                const row = el('div', 'flex flex-col sm:flex-row gap-3');
                const done = function (v) { ov.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
                const no = el('button', 'flex-1 py-3 rounded-xl border border-white/20 text-slate-200 font-bold hover:bg-white/10'); no.type = 'button'; no.dataset.risk = 'no'; no.textContent = T("Yo'q, bekor qilish");
                const yes = el('button', 'flex-1 py-3 rounded-xl bg-rose-500 text-white font-extrabold hover:bg-rose-400'); yes.type = 'button'; yes.dataset.risk = 'yes'; yes.textContent = T('Ha, davom ettirish');
                no.addEventListener('click', function () { done(false); }); yes.addEventListener('click', function () { done(true); });
                const onKey = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); done(false); } };
                document.addEventListener('keydown', onKey, true);
                row.appendChild(no); row.appendChild(yes); card.appendChild(row); ov.appendChild(card);
                document.body.appendChild(ov); no.focus();
            });
        }

        // ===== E'lon rasmlari: galereya (surish / strelkalar) va katta ko'rinish =====
        function productPhotoUrl(u) { return /^\/uploads\//.test(u || '') ? API_URL + u : u; }
        function photoSlider(urls, alt, cls) {
            const box = el('div', ['dp-slider rounded-2xl overflow-hidden', cls || ''].join(' '));
            box.dataset.gallery = String(urls.length);
            const slides = el('div', 'dp-slides');
            urls.forEach(function (u, i) {
                const im = el('img', 'cursor-zoom-in'); im.src = productPhotoUrl(u); im.alt = alt; im.loading = 'lazy';
                im.addEventListener('click', function () { openLightbox(urls, i, alt); });
                slides.appendChild(im);
            });
            box.appendChild(slides);
            if (urls.length > 1) {
                const dots = el('div', 'dp-dots');
                urls.forEach(function (_, i) { dots.appendChild(el('i', i === 0 ? 'on' : '')); });
                box.appendChild(dots);
                [['fa-chevron-left', -1, 'left-2'], ['fa-chevron-right', 1, 'right-2']].forEach(function (n) {
                    const b = el('button', ['dp-nav', n[2]].join(' ')); b.type = 'button';
                    b.setAttribute('aria-label', n[1] < 0 ? T('Oldingi rasm') : T('Keyingi rasm'));
                    b.appendChild(el('i', ['fa-solid', n[0]].join(' ')));
                    b.addEventListener('click', function (e) { e.stopPropagation(); slides.scrollBy({ left: n[1] * slides.clientWidth, behavior: 'smooth' }); });
                    box.appendChild(b);
                });
                slides.addEventListener('scroll', function () {
                    const idx = Math.round(slides.scrollLeft / Math.max(1, slides.clientWidth));
                    Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle('on', i === idx); });
                }, { passive: true });
            }
            return box;
        }
        let lightboxEl = null;
        function openLightbox(urls, start, alt) {
            if (lightboxEl) lightboxEl.remove();
            let idx = start || 0;
            const ov = el('div', 'fixed inset-0 z-[90] bg-black/90 flex items-center justify-center p-4');
            ov.id = 'photo-lightbox'; ov.style.zIndex = '90'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
            const im = el('img', 'max-h-[85vh] max-w-full rounded-2xl object-contain'); im.alt = alt || '';
            const cnt = el('div', 'absolute bottom-5 left-1/2 -translate-x-1/2 text-sm font-bold text-white/80');
            const show = function () { im.src = productPhotoUrl(urls[idx]); cnt.textContent = (idx + 1) + ' / ' + urls.length; };
            const close = function () { ov.remove(); lightboxEl = null; document.removeEventListener('keydown', onKey, true); };
            const step = function (d) { idx = (idx + d + urls.length) % urls.length; show(); };
            // Capture + stopPropagation: Esc faqat galereyani yopsin (ostidagi kabinet/oyna yopilib ketmasin)
            const onKey = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); } else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); };
            const mk = function (icon, cls, fn, label) { const b = el('button', 'absolute text-white text-2xl p-3 rounded-full bg-white/10 hover:bg-white/20 ' + cls); b.type = 'button'; b.setAttribute('aria-label', label); b.appendChild(el('i', 'fa-solid ' + icon)); b.addEventListener('click', function (e) { e.stopPropagation(); fn(); }); return b; };
            ov.appendChild(im); ov.appendChild(cnt);
            ov.appendChild(mk('fa-xmark', 'top-4 right-4', close, T('Yopish')));
            if (urls.length > 1) { ov.appendChild(mk('fa-chevron-left', 'left-3 top-1/2 -translate-y-1/2', function () { step(-1); }, T('Oldingi rasm'))); ov.appendChild(mk('fa-chevron-right', 'right-3 top-1/2 -translate-y-1/2', function () { step(1); }, T('Keyingi rasm'))); }
            ov.addEventListener('click', function (e) { if (e.target === ov || e.target === im) close(); });
            document.addEventListener('keydown', onKey, true);
            document.body.appendChild(ov); lightboxEl = ov; show();
        }
        function payerLabel(p) { return p && p.deliveryPayer === 'FARMER' ? T("Yetkazish: fermer hisobidan") : T("Yetkazish: xaridor hisobidan"); }

        function buildMarketCard(p) {
            const card = el('article', 'mk-card glass hover-glow rounded-2xl border border-white/10 hover:border-emerald-500/50 flex flex-col');

            // Rasm bloki (4:5): ustida ishonch muhri (chapda) va ulashish ikonkasi (o'ngda)
            const media = el('div', 'mk-media');
            if (p.photos && p.photos.length) media.appendChild(photoSlider(p.photos, p.name));
            else if (window.FarmerEase) media.appendChild(window.FarmerEase.ProductArt.img(p));
            else media.appendChild(el('div', 'mk-ph', String(p.name || '?').charAt(0).toUpperCase()));
            card.appendChild(media);
            const top = el('div', 'mk-top flex items-center justify-between gap-2');
            const cat = el('span', 'inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider');
            cat.appendChild(el('i', 'fa-solid ' + (CATEGORY_ICONS[p.category] || 'fa-box')));
            cat.appendChild(el('span', '', p.category));
            top.appendChild(cat);
            if (p.farmer.isVerified) {
                const v = el('span', 'text-xs font-bold text-blue-400 flex items-center gap-1', 'Tasdiqlangan');
                v.insertBefore(el('i', 'fa-solid fa-circle-check'), v.firstChild);
                top.appendChild(v);
            }
            card.appendChild(top);

            card.appendChild(el('h3', 'mk-title text-white', p.name));
            card.appendChild(el('div', 'mk-loc text-slate-400', (p.farmer.isVerified ? '✓ ' : '') + [p.farmer.region, p.farmer.farmName].filter(Boolean).join(' · ')));

            const price = el('div', 'mk-price flex items-baseline gap-1');
            const su = window.FarmerEase ? window.FarmerEase.SaleUnit.describe(p) : null; // yashik/qop: fermer kiritgan birlikda
            price.appendChild(el('span', 'mk-price-n text-emerald-400', su ? formatNumber(p.unitPrice) : formatNumber(p.pricePerKg)));
            price.appendChild(el('span', 'mk-price-u text-slate-400', su ? T("so'm") + ' / ' + window.FarmerEase.SaleUnit.unitName(su.key) : "so'm/kg"));
            card.appendChild(price);
            if (su) card.appendChild(el('div', 'fe-unit-sub', su.qty + ' (' + su.kg + ') · ' + su.unitKg));
            if (window.Metrology) media.appendChild(window.Metrology.stamp(p, { overlay: true })); // GOST / netto / QR-pasport ishonch muhri

            const facts = el('div', 'mk-facts grid grid-cols-2 gap-2 text-center');
            [['Mavjud', su ? su.qty + ' (' + su.kg + ')' : formatNumber(p.quantityKg) + ' kg'],
             ['Jami', formatNumber(Number(p.quantityKg) * Number(p.pricePerKg)) + " so'm"]].forEach(function (f) {
                const cell = el('div', 'rounded-xl bg-slate-950/50 border border-white/5 px-2 py-2');
                cell.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-slate-500 font-bold', f[0]));
                cell.appendChild(el('div', 'text-xs font-bold text-slate-200 break-words', f[1]));
                facts.appendChild(cell);
            });
            card.appendChild(facts);

            const info = el('div', 'mk-info space-y-1.5 text-sm text-slate-300');
            const line = function (icon, text) {
                const row = el('div', 'flex items-start gap-2.5');
                row.appendChild(el('i', 'fa-solid ' + icon + ' text-emerald-400 mt-1 w-4 text-center text-xs'));
                row.appendChild(el('span', 'min-w-0 break-words', text));
                info.appendChild(row);
            };
            line('fa-tractor', p.farmer.farmName + ' · ' + p.farmer.fullName);
            if (p.farmer.penaltyPoints > 0) withPenalty(info.lastChild.lastChild, p.farmer.penaltyPoints);
            line('fa-location-dot', p.farmer.region + ', ' + p.farmer.district);
            if (p.agent && window.RegionalAgent) info.appendChild(window.RegionalAgent.badge(p.agent));
            if (window.Metrology) { const mtb = window.Metrology.badges(p); if (mtb) info.appendChild(mtb); } // Standart pasporti nishonlari + QR-pasport
            if (window.PreHarvest) { const phb = window.PreHarvest.badge(p); if (phb) info.appendChild(phb); } // Pre-Harvest: terim + avans nishoni
            line('fa-truck-fast', payerLabel(p));
            const harvest = formatDate(p.harvestDate);
            if (harvest) line('fa-calendar-day', "O'rim-yig'im: " + harvest);
            card.appendChild(info);

            const spacer = el('div', 'mk-spacer flex-1');
            card.appendChild(spacer);

            const lock = el('p', 'mk-lock text-[11px] text-slate-500 flex items-center gap-1.5');
            lock.appendChild(el('i', 'fa-solid fa-lock'));
            lock.appendChild(document.createTextNode("Fermer kontakti bron qilingandan keyin ochiladi"));
            card.appendChild(lock);

            const btn = el('button', 'mk-cta w-full bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-extrabold py-3 rounded-2xl transition duration-200 shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2.5');
            btn.type = 'button';
            btn.appendChild(el('i', 'fa-solid fa-handshake'));
            btn.appendChild(p.isPreHarvest && window.PreHarvest ? window.PreHarvest.bookLabel(p) : el('span', '', 'Bron qilish'));
            btn.addEventListener('click', function () { onBookClick(p); });
            card.appendChild(btn);
            const offerBtn = el('button', 'offer-btn mk-offer w-full border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 active:scale-95 font-bold py-2.5 rounded-2xl transition duration-200 flex items-center justify-center gap-2');
            offerBtn.type = 'button';
            offerBtn.appendChild(el('i', 'fa-solid fa-comments-dollar'));
            offerBtn.appendChild(el('span', '', "Narx so'rash / Taklif berish"));
            offerBtn.addEventListener('click', function () { onOfferClick(p); });
            card.appendChild(offerBtn);
            const prl = window.Batches && window.Batches.priceLines(p); if (prl) card.appendChild(prl); // qadoq bo'yicha narxlar (qop / yashik / standart yashik)
            if (window.AgShare) media.appendChild(window.AgShare.icon(p)); // Telegramga ulashish (js/share.js)
            return card;
        }

        function renderMarketPagination(meta) {
            const nav = document.getElementById('market-pagination');
            nav.replaceChildren();
            if (meta.totalPages <= 1) return;
            const go = function (page) {
                marketState.page = page;
                loadMarket();
                scrollToMarket();
            };
            const btn = function (label, page, opts) {
                opts = opts || {};
                const b = el('button', 'min-w-[2.5rem] h-10 px-3 rounded-xl border text-sm font-bold transition ' + (opts.active
                    ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                    : 'border-white/15 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-white/15 disabled:hover:text-slate-300'));
                b.type = 'button';
                b.textContent = label;
                if (opts.aria) b.setAttribute('aria-label', opts.aria);
                if (opts.active) b.setAttribute('aria-current', 'page');
                b.disabled = !!opts.disabled;
                if (!opts.disabled && !opts.active) b.addEventListener('click', function () { go(page); });
                return b;
            };
            nav.appendChild(btn('‹', meta.page - 1, { disabled: meta.page <= 1, aria: 'Oldingi sahifa' }));
            const pages = [];
            for (let i = 1; i <= meta.totalPages; i++) {
                if (i === 1 || i === meta.totalPages || Math.abs(i - meta.page) <= 1) pages.push(i);
                else if (pages[pages.length - 1] !== '...') pages.push('...');
            }
            pages.forEach(function (i) {
                if (i === '...') nav.appendChild(el('span', 'px-1 text-slate-500', '…'));
                else nav.appendChild(btn(String(i), i, { active: i === meta.page }));
            });
            nav.appendChild(btn('›', meta.page + 1, { disabled: meta.page >= meta.totalPages, aria: 'Keyingi sahifa' }));
        }

        // ===== ROL BO'YICHA NAVIGATSIYA (sidebar) =====
        function chooseRole(role) {
            if (sidebar.classList.contains('open')) toggleSidebar();
            const user = currentUser();
            const meta = ROLE_META[role];
            if (user) {
                if (user.role === role) return openDashboard();
                const mine = (ROLE_META[user.role] || { label: user.role }).label;
                showToast("Ushbu raqam allaqachon " + mine + " sifatida ro'yxatdan o'tgan. " + meta.label +
                    " sifatida foydalanish uchun tizimdan chiqib, boshqa raqam bilan ro'yxatdan o'ting.", 6500);
                return;
            }
            // Oldin shu rolda kirilgan bo'lsa — kirish oynasi, aks holda ro'yxatdan o'tish formasi
            const known = isRoleKnown(role);
            afterLoginAction = function () { openDashboard(); };
            openAuthModal(known ? 'login' : 'register', role);
            showAuthAlert(known
                ? meta.badge + " kabinetiga kirish uchun telefon raqam va parolingizni kiriting."
                : meta.badge + " uchun ma'lumotlarni to'ldirib, ro'yxatdan o'ting.", 'info');
        }

        // ===== KABINET (rolga mos boshqaruv sahifasi) =====
        const dashboardView = document.getElementById('dashboard-view');
        const dashContent = document.getElementById('dash-content');
        const dashScroll = document.getElementById('dash-scroll'); // Main: alohida scroll konteyneri (Sidebar'dan mustaqil)
        const DASH_TABS = {
            // Fermer: 5 ta asosiy bo'lim. Qolgan ekranlar (Hub, Omborxona, Yuk tashish, Keshbek, Obuna, Badjlar, Qo'llanma) DASH_GROUPS orqali ichki bo'limlar sifatida ochiladi
            FARMER: [['overview', 'fa-gauge', 'Bosh sahifa'], ['products', 'fa-seedling', "Mening e'lonlarim"], ['bookings', 'fa-truck-ramp-box', 'Zakazlar / Yuk tashish'],
                     ['agrostore', 'fa-flask-vial', "Agro-Store (Dori & O'g'itlar)"], ['news', 'fa-newspaper', 'Yangiliklar va AI Tahlil'], ['agent', 'fa-handshake', 'Hududiy Agent'], ['tare', 'fa-box-open', 'Tara Ijarasi'], ['payments', 'fa-wallet', "Moliya va To'lovlar"], ['profile', 'fa-id-card', 'Profil va Sozlamalar']],
            // Market: 4 ta asosiy bo'lim (Haydovchilar, Postlar va Omborxona olib tashlandi — market haydovchi qidirmaydi, sotib oladi va yetkazilishini kuzatadi)
            MARKET: [['overview', 'fa-store', 'Katalog / Bosh sahifa'], ['bookings', 'fa-clipboard-list', 'Mening buyurtmalarim'], ['tare', 'fa-box-open', 'Tara Ijarasi'], ['news', 'fa-newspaper', 'Yangiliklar va AI Tahlil'],
                     ['payments', 'fa-wallet', "Moliya va To'lovlar"], ['profile', 'fa-id-card', 'Profil va Sozlamalar']],
            // Haydovchi: 4 ta asosiy ekran (ELD, boshqa haydovchilar ro'yxati va Bozor narxlari olib tashlandi)
            DRIVER: [['loads', 'fa-boxes-packing', 'Mavjud yuklar'], ['myloads', 'fa-truck-fast', "Mening zakazlarim / Yo'lim"], ['agrodriver', 'fa-flask-vial', "Dori & O'g'itlar", 'soon'], ['dfinance', 'fa-wallet', 'Balans va Moliya'], ['news', 'fa-newspaper', 'Yangiliklar va AI Tahlil'], ['profile', 'fa-id-card', 'Profil']],
            // Agro-Store sotuvchisi (dorixona / o'g'it sotuvchi): postlar karuseli va verifikatsiya
            AGRO_SUPPLIER: [['asposts', 'fa-flask-vial', 'Postlarim'], ['tare', 'fa-box-open', 'Tara Ijarasi'], ['news', 'fa-newspaper', 'Yangiliklar va AI Tahlil'], ['asprofile', 'fa-shield-halved', 'Verifikatsiya va profil']],
            CONSUMER: [['lmarket', 'fa-basket-shopping', 'Mahalliy bozor'], ['lcart', 'fa-cart-shopping', 'Savatcha'], ['lorders', 'fa-box', 'Buyurtmalarim'], ['cashback', 'fa-coins', 'Mening keshbeklarim'], ['news', 'fa-newspaper', 'Yangiliklar va AI Tahlil'], ['guide', 'fa-book-open', "Qo'llanma"], ['profile', 'fa-id-card', 'Profil']],
            DISPATCHER: [['dispatch', 'fa-user-plus', 'Dispetcher paneli'], ['tare', 'fa-box-open', 'Tara Ijarasi'], ['agrosuppliers', 'fa-flask-vial', 'Agro-Store sotuvchilari'], ['pdisputes', 'fa-scale-balanced', 'Qisman qabul nizolari'], ['news', 'fa-newspaper', 'Yangiliklar va AI Tahlil'], ['admcomplaints', 'fa-flag', 'Shikoyatlar / Spam'], ['hubscan', 'fa-qrcode', 'QR Skaner (qabul qilish)'], ['hubpack', 'fa-box-archive', "Qadoqlanishi kerak bo'lganlar"], ['hubosd', 'fa-file-circle-exclamation', 'OS&D hisobotlari'], ['hubops', 'fa-warehouse', 'Hub: chakana savdo'], ['hubdocks', 'fa-door-open', 'Rampalar'], ['whboard', 'fa-table-columns', 'Zonalar'], ['whunits', 'fa-temperature-half', 'Kameralar'],
                     ['whorders', 'fa-clipboard-list', 'Buyurtmalar'], ['whinventory', 'fa-chart-pie', 'Inventarizatsiya'], ['guide', 'fa-book-open', "Qo'llanma"], ['drivers', 'fa-truck-field', 'Haydovchilar'], ['prices', 'fa-arrow-trend-up', 'Bozor narxlari'], ['profile', 'fa-id-card', 'Profil']]
        };
        const ADMIN_TABS_ALL = [['adm-dashboard', 'fa-chart-line', 'Boshqaruv paneli'], ['finance', 'fa-scale-balanced', 'Moliya paneli'], ['adm-hubs', 'fa-warehouse', "Hub omborlar"], ['hubscan', 'fa-qrcode', 'QR Skaner (qabul qilish)'], ['hubosd', 'fa-file-circle-exclamation', 'OS&D hisobotlari'], ['hubstock', 'fa-warehouse', 'Ombor qoldiqlari'], ['hubpack', 'fa-box-archive', "Qadoqlanishi kerak bo'lganlar"], ['hubops', 'fa-basket-shopping', 'Hub: chakana savdo'], ['hubdocks', 'fa-door-open', 'Rampalar'], ['adm-users', 'fa-users', 'Foydalanuvchilar'],
                     ['adm-products', 'fa-boxes-stacked', "E'lonlar"], ['adm-operator', 'fa-headset', "Fermer nomidan e'lon"], ['adm-disputes', 'fa-scale-balanced', 'Ochiq nizolar'], ['adm-shipments', 'fa-truck-fast', 'Yuk tashish'], ['dispatch', 'fa-user-plus', 'Dispetcher paneli'], ['agrosuppliers', 'fa-flask-vial', 'Agro-Store sotuvchilari'], ['pdisputes', 'fa-scale-balanced', 'Qisman qabul nizolari'], ['agentapps', 'fa-handshake', 'Hududiy Agent arizalari'], ['news', 'fa-newspaper', 'Yangiliklar va AI Tahlil'], ['admcomplaints', 'fa-flag', 'Shikoyatlar / Spam'], ['adm-payments', 'fa-wallet', "To'lovlar"], ['adm-payouts', 'fa-hand-holding-dollar', "Dehqonga to'lovlar"],
                     ['whboard', 'fa-warehouse', 'Ombor: zonalar'], ['whunits', 'fa-temperature-half', 'Kameralar'], ['whorders', 'fa-clipboard-list', 'Ombor buyurtmalari'],
                     ['whinventory', 'fa-chart-pie', 'Inventarizatsiya'], ['adm-reviews', 'fa-star', 'Sharhlar'], ['adm-kyc', 'fa-user-check', 'KYC arizalari'], ['safety', 'fa-shield-halved', 'Safety: e-BOL va tasdiqlash'], ['adm-settings', 'fa-gear', 'Sayt sozlamalari'], ['adm-audit', 'fa-list-check', 'Audit jurnali'], ['guide', 'fa-book-open', "Qo'llanma"], ['drivers', 'fa-truck-field', 'Haydovchilar'], ['prices', 'fa-arrow-trend-up', 'Bozor narxlari'],
                     ['profile', 'fa-id-card', 'Profil']];
        // RBAC: administrator ichki roli (server ham har bir endpointni shu bo'yicha himoyalaydi; bu yerda faqat keraksiz bo'limlar yashiriladi)
        const ADMIN_PROFILE_TAB = ['profile', 'fa-id-card', 'Profil'];
        const ADMIN_TABS_BY_ROLE = {
            SUPER_ADMIN: ADMIN_TABS_ALL,
            SAFETY_ADMIN: [['safety', 'fa-shield-halved', 'Safety: e-BOL va tasdiqlash'], ['agrosuppliers', 'fa-flask-vial', 'Agro-Store sotuvchilari'], ['admcomplaints', 'fa-flag', 'Shikoyatlar / Spam'], ['pdisputes', 'fa-scale-balanced', 'Qisman qabul nizolari'], ['agentapps', 'fa-handshake', 'Hududiy Agent arizalari'], ADMIN_PROFILE_TAB],
            FINANCE_ADMIN: [['finance', 'fa-scale-balanced', 'Moliya paneli'], ['adm-payments', 'fa-wallet', "To'lovlar"], ['adm-payouts', 'fa-hand-holding-dollar', "Dehqonga to'lovlar"], ['pdisputes', 'fa-scale-balanced', 'Qisman qabul nizolari'], ADMIN_PROFILE_TAB],
            HUB_ADMIN: [['dispatch', 'fa-user-plus', 'Dispetcher paneli'], ['hubscan', 'fa-qrcode', 'QR Skaner (qabul qilish)'], ['hubosd', 'fa-file-circle-exclamation', 'OS&D hisobotlari'], ['hubstock', 'fa-warehouse', 'Ombor qoldiqlari'], ['hubpack', 'fa-box-archive', "Qadoqlanishi kerak bo'lganlar"], ['adm-hubs', 'fa-warehouse', "Hub omborlar"], ['hubops', 'fa-basket-shopping', 'Hub: chakana savdo'], ['hubdocks', 'fa-door-open', 'Rampalar'], ADMIN_PROFILE_TAB]
        };
        function dashTabsFor(user) {
            if (user.role !== 'ADMIN') return DASH_TABS[user.role];
            return ADMIN_TABS_BY_ROLE[user.adminRole] || ADMIN_TABS_ALL;
        }
        /** Kabinet ochilganda birinchi bo'lim: SUPER_ADMIN — boshqaruv paneli, boshqa adminlar — o'z bo'limi */
        function adminHomeTab(user) { return dashTabsFor(user)[0][0]; }
        /**
         * Asosiy menyu bo'limi -> uning ichki ekranlari (sahifa tepasidagi «pill» navigatsiya). Kalit = menyudagi tab id'si.
         * Guruhda bo'lmagan ekranlar o'zi uchun alohida bo'lim hisoblanadi. Eski ekranlar (renderer'lar) o'zgarmagan, faqat menyudan olib tashlangan.
         */
        const DASH_GROUPS = {
            FARMER: {
                products: [['products', "E'lonlarim"], ['hub', 'Hub orqali sotish'], ['warehouse', 'Omborxona']],
                bookings: [['bookings', 'Bronlar'], ['offers', 'Kutishdagi takliflar'], ['shipments', 'Yuk tashish'], ['whorders', 'Ombor buyurtmalari']],
                payments: [['payments', "To'lovlar"], ['cashback', 'Keshbek']],
                profile: [['profile', 'Profil'], ['complaints', 'Shikoyatlar / Spam'], ['verify', 'Hujjatlar tekshiruvi'], ['subscription', 'Obuna'], ['badges', 'Ishonch badjlari'], ['guide', "Qo'llanma (PDF)"]]
            },
            MARKET: {
                overview: [['overview', 'Bosh sahifa'], ['catalog', "Fermer e'lonlari"], ['lmarket', 'Hub zaxirasi'], ['lcart', 'Savatcha'], ['prices', 'Bozor narxlari']],
                bookings: [['bookings', 'Bronlarim'], ['offers', 'Takliflarim'], ['lorders', 'Hub buyurtmalari'], ['shipments', "Yo'ldagi va yetib kelgan yuklar"]],
                payments: [['payments', "To'lovlar"], ['cashback', 'Keshbek']],
                profile: [['profile', 'Profil'], ['complaints', 'Shikoyatlar / Spam'], ['verify', 'Hujjatlar tekshiruvi'], ['subscription', 'Obuna'], ['badges', 'Ishonch badjlari'], ['guide', "Qo'llanma (PDF)"]]
            },
            DRIVER: {
                myloads: [['myloads', 'Yuklarim'], ['courier', 'Shahar ichi kuryeri']],
                dfinance: [['dfinance', 'Balans'], ['cashback', 'Keshbek']],
                profile: [['profile', 'Profil'], ['complaints', 'Shikoyatlar / Spam'], ['verify', 'Hujjatlar tekshiruvi'], ['subscription', 'Obuna'], ['badges', 'Darajalar'], ['guide', "Qo'llanma"]]
            }
        };
        /** Ekran qaysi menyu bo'limiga tegishli (menyuda uni ajratib ko'rsatish uchun) */
        function dashGroupOf(role, tab) {
            const g = DASH_GROUPS[role];
            if (!g) return tab;
            const keys = Object.keys(g);
            for (let i = 0; i < keys.length; i++) if (g[keys[i]].some(function (x) { return x[0] === tab; })) return keys[i];
            return tab;
        }
        /** Bo'lim ichki ekranlari: ikkitadan ko'p bo'lsa sahifa tepasida «pill» tugmalar ko'rinadi */
        function renderDashSubnav(user, tab) {
            const box = document.getElementById('dash-subnav');
            if (!box) return;
            const g = DASH_GROUPS[user.role], key = dashGroupOf(user.role, tab), items = g && g[key];
            if (!items || items.length < 2) { box.replaceChildren(); box.classList.add('hidden'); return; }
            box.classList.remove('hidden');
            box.replaceChildren.apply(box, items.map(function (it) {
                const b = el('button', 'dp-pill' + (it[0] === tab ? ' on' : ''), T(it[1]));
                b.type = 'button';
                b.setAttribute('aria-current', it[0] === tab ? 'page' : 'false');
                b.addEventListener('click', function () { dashBookingFilter = 'ALL'; dashShipFilter = 'ALL'; dashPayFilter = 'ALL'; payConfirm = null; selectDashTab(it[0]); });
                return b;
            }));
        }
        const BOOKING_STATUS = {
            PENDING:   { label: 'Kutilmoqda',      cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
            APPROVED:  { label: 'Tasdiqlangan',    cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
            REJECTED:  { label: 'Rad etilgan',     cls: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
            CANCELLED: { label: 'Bekor qilingan',  cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
        };
        const VEHICLE_TYPES = ['Labo / Damas', 'Isuzu (kichik yuk)', 'Furgon', 'Fura (katta)', 'Sovutgichli (Ref)', 'Boshqa'];
        let dashTab = 'overview';
        let dashRenderId = 0;     // eski (kechikkan) javoblar yangi sahifani bosib ketmasin
        let dashBookingFilter = 'ALL';

        function renderDashHeader() {
            const user = currentUser();
            if (!user) return;
            const meta = ROLE_META[user.role] || { badge: 'AgrarGo', icon: 'fa-gauge' };
            document.getElementById('dash-role-icon').className = 'fa-solid ' + meta.icon;
            document.getElementById('dash-role-title').innerText = meta.badge;
            const av = el('span', 'w-8 h-8 rounded-full overflow-hidden bg-emerald-500/20 text-emerald-300 text-xs font-black flex items-center justify-center shrink-0');
            av.appendChild(avatarNode(user));
            document.getElementById('dash-user-chip').replaceChildren(av, el('span', 'truncate hidden sm:inline', user.fullName));
            updateMyRating();
        }

        function openDashboard(tab) {
            const user = currentUser();
            if (!user) {
                afterLoginAction = function () { openDashboard(tab); };
                return openAuthModal('login');
            }
            if (!dashTabsFor(user)) return showToast("Bu rol uchun kabinet mavjud emas.");
            closeAccountMenu();
            dashBookingFilter = 'ALL'; // oldingi foydalanuvchining filtrlari qolib ketmasin
            dashShipFilter = 'ALL';
            dashPayFilter = 'ALL';
            payConfirm = null;
            dashLoadsRegion = '';
            dashLoadsFilter = { dest: '', category: '', tonnage: '' };
            whOrderFilter = 'ALL';
            whFarmerZone = 'ALL';
            whFeedState = { q: '', category: '', storageType: '', page: 1 };
            renderDashHeader();
            const nav = document.getElementById('dash-tabs');
            nav.replaceChildren.apply(nav, dashTabsFor(user).map(function (t) {
                const b = el('button', 'dash-tab flex items-center gap-2.5 px-4 py-3 rounded-xl border border-white/10 text-sm font-bold text-slate-300 hover:border-emerald-500/40 transition whitespace-nowrap');
                b.type = 'button';
                b.dataset.tab = t[0];
                b.appendChild(el('i', 'fa-solid w-4 text-center ' + t[1]));
                b.appendChild(el('span', '', t[2]));
                if (t[3] === 'soon') b.appendChild(el('span', 'ag-soon-mini ml-auto', 'TEZ KUNDA'));
                if (t[0] === 'tare' && window.Tare) b.appendChild(window.Tare.newPill(true, true)); // NEW nishoni
                if (t[0] === 'bookings' || t[0] === 'loads' || t[0] === 'payments' || t[0] === 'hubpack') {
                    const badge = el('span', 'hidden ml-auto min-w-[1.25rem] h-5 px-1.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black items-center justify-center');
                    badge.id = 'dash-badge-' + t[0];
                    b.appendChild(badge);
                }
                b.addEventListener('click', function () { dashBookingFilter = 'ALL'; dashShipFilter = 'ALL'; dashPayFilter = 'ALL'; payConfirm = null; selectDashTab(t[0]); });
                return b;
            }));
            buildDashDock(user);
            dashboardView.classList.add('open');
            dashboardView.setAttribute('aria-hidden', 'false');
            syncScrollLock();
            renderSubBanner();
            loadSubscription();
            selectDashTab(tab || (user.role === 'ADMIN' ? adminHomeTab(user) : user.role === 'CONSUMER' ? 'lmarket' : user.role === 'AGRO_SUPPLIER' ? 'asposts' : user.role === 'DRIVER' ? 'loads' : isStaffRole(user) ? (user.role === 'DISPATCHER' ? 'dispatch' : 'whboard') : 'overview'));
            setTimeout(function () { maybeStartTour(user); }, 1500); // birinchi kirishda interaktiv qo'llanma
        }



        function closeDashboard() {
            closeDockSheet();
            stopPricesBg();
            dashboardView.classList.remove('open');
            dashboardView.setAttribute('aria-hidden', 'true');
            syncScrollLock();
        }

        function selectDashTab(tab) {
            destroyCharts();
            if (tab !== 'prices') stopPricesBg();
            if (tab === 'catalog') { closeDashboard(); return scrollToMarket(); }
            const user = currentUser();
            if (!user) return;
            dashTab = tab;
            try { bnSync(); } catch (e) {}
            renderDashSubnav(user, tab);
            const menuTab = dashGroupOf(user.role, tab);
            document.querySelectorAll('.dash-tab').forEach(function (b) {
                const on = b.dataset.tab === menuTab;
                b.classList.toggle('active', on);
                if (on) b.scrollIntoView({ inline: 'center', block: 'nearest' }); // pastki panelda (mobil) / Sidebar'da (desktop) faol tab ko'rinib turadi
            });
            dockSync(menuTab);
            dashScroll.scrollTo({ top: 0, behavior: 'auto' }); // faqat Main tepaga qaytadi, Sidebar o'z joyida
            renderSubBanner();
            if (tab === 'products') renderFarmerListings(user);
            else if (tab === 'dfinance') renderDriverFinance(user);
            else if (tab === 'bookings') renderDashBookings(user);
            else if (tab === 'offers') renderDashOffers(user);
            else if (tab === 'complaints') renderComplaints(user);
            else if (tab === 'admcomplaints') renderAdmComplaints(user);
            else if (tab === 'shipments' || tab === 'myloads') renderDashShipments(user);
            else if (tab === 'loads') renderDashLoads(user);
            else if (tab === 'eld') renderDashEld(user);
            else if (tab === 'warehouse') (user.role === 'FARMER' ? renderWhFarmer(user) : renderWhFeed(user));
            else if (tab === 'whorders') renderWhOrders(user);
            else if (tab === 'adm-dashboard' || (user.role === 'ADMIN' && tab === 'overview')) renderAdmDashboard(user);
            else if (tab === 'adm-users') renderAdmUsers(user);
            else if (tab === 'adm-products') renderAdmProducts(user);
            else if (tab === 'adm-operator') renderAdmOperator(user);
            else if (tab === 'adm-disputes') renderAdmDisputes(user);
            else if (tab === 'adm-shipments') renderAdmShipments(user);
            else if (tab === 'adm-payments') renderAdmPayments(user);
            else if (tab === 'adm-reviews') renderAdmReviews(user);
            else if (tab === 'adm-settings') renderAdmSettings(user);
            else if (tab === 'adm-audit') renderAdmAudit(user);
            else if (tab === 'whboard' || (isStaffRole(user) && tab === 'overview')) renderWhBoard(user);
            else if (tab === 'whunits') renderWhUnits(user);
            else if (tab === 'whinventory') renderWhInventory(user);
            else if (tab === 'payments') renderDashPayments(user);
            else if (tab === 'verify') renderDashVerify(user);
            else if (tab === 'badges') renderDashBadges(user);
            else if (tab === 'adm-kyc') renderAdmKyc(user);
            else if (tab === 'agrostore') renderAgroStore(user);
            else if (tab === 'prices') renderDashPrices(user);
            else if (LOCAL_TABS[tab]) LOCAL_TABS[tab](user);
            else if (tab === 'drivers') renderDashDrivers(user);
            else if (tab === 'guide') renderDashGuide(user);
            else if (tab === 'subscription') renderDashSubscription(user);
            else if (tab === 'profile') renderDashProfile();
            else renderDashOverview(user);
        }

        function reopenDash() { openDashboard(dashTab); }

        // Tokenli so'rov: 401 kelsa sessiya tozalanib, qayta kirgach kabinet o'sha bo'limda ochiladi
        async function authed(method, path, payload) {
            const token = storageGet(TOKEN_KEY);
            if (!token) { handleSessionExpired(reopenDash); throw { status: 401, messages: [] }; }
            try {
                return await apiRequest(method, path, payload, token);
            } catch (err) {
                if (err.status === 401) handleSessionExpired(reopenDash);
                throw err;
            }
        }

        function dashMessage(icon, text, retry) {
            if (icon.indexOf('fa-spinner') !== -1) return skeleton(skeletonKindFor(text)); // yuklanish: aylanuvchi doira o'rniga skelet
            const box = el('div', 'glass rounded-3xl border border-white/10 text-center py-14 px-6 space-y-4');
            box.appendChild(el('i', 'fa-solid text-4xl text-emerald-400 ' + icon));
            box.appendChild(el('p', 'text-sm font-medium text-slate-300', text));
            if (retry) {
                const b = el('button', 'px-5 py-2 rounded-xl border border-emerald-500/40 text-emerald-400 text-sm font-bold hover:bg-emerald-500/10 transition', 'Qayta urinish');
                b.type = 'button';
                b.addEventListener('click', retry);
                box.appendChild(b);
            }
            return box;
        }

        function setTabBadge(tab, count) {
            const badge = document.getElementById('dash-badge-' + tab);
            if (!badge) return;
            badge.innerText = count;
            badge.classList.toggle('hidden', !count);
            badge.classList.toggle('flex', !!count);
        }

        function statCard(icon, label, value, tone) {
            const c = el('div', 'glass rounded-2xl border border-white/10 p-4 space-y-2');
            c.appendChild(el('i', 'fa-solid ' + icon + ' text-lg ' + tone));
            const v = el('div', 'text-2xl font-black text-white break-words');
            countUp(v, value);
            c.appendChild(v);
            c.appendChild(el('div', 'text-xs font-bold uppercase tracking-wider text-slate-400', label));
            return c;
        }

        function actionBtn(icon, label, primary, onClick) {
            const b = el('button', 'flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl text-sm font-extrabold transition active:scale-95 ' + (primary
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/25'
                : 'border border-white/15 text-slate-200 hover:border-emerald-500/50 hover:text-emerald-400'));
            b.type = 'button';
            b.appendChild(el('i', 'fa-solid ' + icon));
            b.appendChild(el('span', '', label));
            b.addEventListener('click', onClick);
            return b;
        }

        function sectionTitle(text, sub) {
            const box = el('div', 'space-y-1');
            box.appendChild(el('h3', 'text-lg font-extrabold text-white', text));
            if (sub) box.appendChild(el('p', 'text-sm text-slate-400', sub));
            return box;
        }

        async function renderDashOverview(user) {
            const rid = ++dashRenderId;
            dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', "Ma'lumotlar yuklanmoqda..."));
            try {
                const nodes = [];
                const hello = el('div', 'space-y-1');
                hello.appendChild(el('h2', 'text-2xl sm:text-3xl font-extrabold text-white', 'Salom, ' + user.fullName + '!'));
                hello.appendChild(el('p', 'text-slate-400 text-sm', (ROLE_META[user.role] || {}).badge + ' boshqaruv paneli'));
                const storedUser = getStoredUser();
                if ((user.role === 'FARMER' || user.role === 'MARKET') && storedUser && storedUser.coverUrl) nodes.push(buildCover(storedUser, false, true));
                nodes.push(hello);
                if (user.role === 'FARMER' || user.role === 'DRIVER' || user.role === 'MARKET') {
                    const trow = el('div', 'flex flex-wrap items-center gap-2');
                    nodes.push(trow);
                    loadTrustMe().then(function (t) {
                        if (!t || rid !== dashRenderId) return;
                        trow.appendChild(statusChip(t.status));
                        if (t.verified) { const v = el('span', ['tr-chip', 'NEW'].join(' ')); v.appendChild(el('i', 'fa-solid fa-circle-check')); v.appendChild(el('span', '', 'Tasdiqlangan')); trow.appendChild(v); }
                        const go = el('button', 'text-xs font-bold text-slate-300 hover:text-emerald-300 transition', T('{0}/{1} badjlar ochilgan', t.unlocked, t.total));
                        go.type = 'button';
                        go.addEventListener('click', function () { selectDashTab('badges'); });
                        trow.appendChild(go);
                    });
                }

                if (user.role === 'FARMER') {
                    const res = await Promise.all([authed('GET', '/products'), authed('GET', '/bookings/incoming')]);
                    if (rid !== dashRenderId) return;
                    const products = res[0], bookings = res[1];
                    const active = products.filter(function (p) { return p.status === 'ACTIVE'; });
                    const pending = bookings.filter(function (b) { return b.status === 'PENDING'; });
                    const approved = bookings.filter(function (b) { return b.status === 'APPROVED'; });
                    const stock = active.reduce(function (sum, p) { return sum + Number(p.quantityKg); }, 0);
                    setTabBadge('bookings', pending.length);
                    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
                    stats.appendChild(statCard('fa-boxes-stacked', "Faol e'lonlar", String(active.length), 'text-emerald-400'));
                    stats.appendChild(statCard('fa-weight-hanging', 'Mavjud qoldiq', formatNumber(stock) + ' kg', 'text-blue-400'));
                    stats.appendChild(statCard('fa-hourglass-half', 'Kutilayotgan bronlar', String(pending.length), 'text-amber-400'));
                    stats.appendChild(statCard('fa-circle-check', 'Tasdiqlangan', String(approved.length), 'text-emerald-400'));
                    nodes.push(stats);
                    const actions = el('div', 'flex flex-wrap gap-3');
                    const addBtn = actionBtn('fa-plus', "Yangi e'lon qo'shish", true, function () { openProductModal(); });
                    addBtn.dataset.tour = 'primary';
                    actions.appendChild(addBtn);
                    actions.appendChild(actionBtn('fa-boxes-stacked', "Mening e'lonlarim", false, function () { selectDashTab('products'); }));
                    actions.appendChild(actionBtn('fa-truck-ramp-box', 'Yuk tashish', false, function () { selectDashTab('shipments'); }));
                    actions.appendChild(actionBtn('fa-wallet', "To'lovlar", false, function () { selectDashTab('payments'); }));
                    nodes.push(actions);
                    // Ikkinchi darajali bo'limlar: kichik havolalar (menyuda alohida bo'lim emas)
                    const more = el('div', 'flex flex-wrap items-center gap-x-5 gap-y-2 text-sm');
                    [['fa-file-pdf', "Qo'llanma (PDF)", 'guide'], ['fa-trophy', 'Ishonch badjlari', 'badges'], ['fa-arrow-trend-up', 'Bozor narxlari', 'prices'], ['fa-paper-plane', 'Telegram bot', 'profile']].forEach(function (x) {
                        const a = el('button', 'flex items-center gap-2 font-bold text-slate-300 hover:text-emerald-300 transition');
                        a.type = 'button'; a.appendChild(el('i', 'fa-solid text-emerald-400 ' + x[0])); a.appendChild(el('span', '', x[1]));
                        a.addEventListener('click', function () { selectDashTab(x[2]); });
                        more.appendChild(a);
                    });
                    nodes.push(more);
                    const farmerCharts = el('div');
                    farmerCharts.appendChild(chartSkeletonGrid());
                    nodes.push(farmerCharts);
                    nodes.push(buildWeatherWidget({ role: 'FARMER', user: user }));
                    buildRoleCharts('FARMER', bookings).then(function (c) { if (rid === dashRenderId) farmerCharts.replaceChildren(c); }).catch(function () { farmerCharts.replaceChildren(); });
                    nodes.push(sectionTitle('Tasdiqlashni kutayotgan bronlar', "Tasdiqlagandan keyin xaridorning telefon raqami ochiladi."));
                    if (pending.length) pending.slice(0, 5).forEach(function (b) { nodes.push(buildBookingCard(b, 'farmer')); });
                    else nodes.push(emptyState({ art: 'bookings', compact: true, title: "Yangi bron so'rovlari yo'q",
                        text: products.length ? "Do'konlar e'loningizni ko'rishi bilan bronlar shu yerda paydo bo'ladi." : "Hali e'lon qo'shmagansiz. Birinchi e'loningizni joylang: do'konlar bron qila boshlaydi.",
                        cta: { label: products.length ? "Yangi e'lon qo'shish" : "Birinchi e'loningizni joylang", icon: 'fa-plus', fn: function () { openProductModal(); } } }));
                } else if (user.role === 'MARKET') {
                    const bookings = await authed('GET', '/bookings/mine');
                    if (rid !== dashRenderId) return;
                    const count = function (st) { return bookings.filter(function (b) { return b.status === st; }).length; };
                    const approvedSum = bookings.filter(function (b) { return b.status === 'APPROVED'; })
                        .reduce(function (sum, b) { return sum + Number(b.totalPrice); }, 0);
                    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
                    stats.appendChild(statCard('fa-hourglass-half', 'Kutilmoqda', String(count('PENDING')), 'text-amber-400'));
                    stats.appendChild(statCard('fa-circle-check', 'Tasdiqlangan', String(count('APPROVED')), 'text-emerald-400'));
                    stats.appendChild(statCard('fa-money-bill-wave', 'Tasdiqlangan summa', formatNumber(approvedSum) + " so'm", 'text-blue-400'));
                    stats.appendChild(statCard('fa-ban', 'Rad / bekor', String(count('REJECTED') + count('CANCELLED')), 'text-rose-400'));
                    nodes.push(stats);
                    const actions = el('div', 'flex flex-wrap gap-3');
                    const catBtn = actionBtn('fa-store', "Katalogga o'tish", true, function () { closeDashboard(); scrollToMarket(); });
                    catBtn.dataset.tour = 'primary';
                    actions.appendChild(catBtn);
                    actions.appendChild(actionBtn('fa-clipboard-list', 'Mening buyurtmalarim', false, function () { selectDashTab('bookings'); }));
                    actions.appendChild(actionBtn('fa-truck-ramp-box', "Yo'ldagi yuklar", false, function () { selectDashTab('shipments'); }));
                    actions.appendChild(actionBtn('fa-wallet', "To'lovlar", false, function () { selectDashTab('payments'); }));
                    nodes.push(actions);
                    // Katalog: fermerlarning tayyor mahsulotlari (to'g'ridan-to'g'ri kabinetdan bron qilinadi)
                    nodes.push(sectionTitle("Fermerlarning tayyor mahsulotlari", T("Hub zaxirasidan ham buyurtma berishingiz mumkin")));
                    nodes.push(actionBtn('fa-warehouse', 'Hub zaxirasi (qadoqlangan)', false, function () { selectDashTab('lmarket'); }));
                    const catBox = el('div', 'grid sm:grid-cols-2 xl:grid-cols-3 gap-4');
                    catBox.id = 'mk-catalog-preview';
                    catBox.appendChild(el('p', 'text-sm text-slate-500 col-span-full', 'Yuklanmoqda...'));
                    nodes.push(catBox);
                    apiRequest('GET', '/marketplace?sort=newest&page=1&limit=6').then(function (d) {
                        if (rid !== dashRenderId) return;
                        if (!d.items.length) { catBox.replaceChildren(el('p', 'text-sm text-slate-500 col-span-full', "Hozircha e'lonlar yo'q.")); return; }
                        catBox.replaceChildren.apply(catBox, d.items.map(buildMarketCard));
                    }).catch(function () { catBox.replaceChildren(el('p', 'text-sm text-rose-400 col-span-full', "Katalogni yuklab bo'lmadi.")); });
                    const marketCharts = el('div');
                    marketCharts.appendChild(chartSkeletonGrid());
                    nodes.push(marketCharts);
                    buildRoleCharts('MARKET', bookings).then(function (c) { if (rid === dashRenderId) marketCharts.replaceChildren(c); }).catch(function () { marketCharts.replaceChildren(); });
                    nodes.push(sectionTitle("So'nggi bronlar"));
                    if (bookings.length) bookings.slice(0, 5).forEach(function (b) { nodes.push(buildBookingCard(b, 'market')); });
                    else nodes.push(emptyState({ art: 'bookings', compact: true, title: 'Hali bron qilmagansiz', text: "Katalogdan yangi mahsulot tanlab, fermerdan to'g'ridan-to'g'ri bron qiling.",
                        cta: { label: "Katalogga o'tish", icon: 'fa-store', fn: goCatalog } }));
                } else {
                    const res = await Promise.all([authed('GET', '/profile'), authed('GET', '/shipments/mine'), authed('GET', '/shipments/available'), authed('GET', '/shipments/eld?days=1').catch(function (e) { if (e.status === 401) throw e; return null; })]);
                    if (rid !== dashRenderId) return;
                    const u = res[0], mine = res[1], open = res[2];
                    saveUser(u);
                    const d = u.driver || {};
                    const active = mine.filter(function (x) { return x.status === 'LOADING' || x.status === 'IN_TRANSIT'; });
                    const delivered = mine.filter(function (x) { return x.status === 'DELIVERED'; });
                    setTabBadge('loads', open.length);
                    hello.appendChild(el('p', 'text-xs text-slate-500', [d.vehicleType, d.plateNumber, d.region].filter(Boolean).join(' · ')));
                    const stats = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
                    stats.appendChild(statCard('fa-truck-fast', 'Faol yuk', String(active.length), 'text-blue-400'));
                    stats.appendChild(statCard('fa-circle-check', 'Yetkazilgan', String(delivered.length), 'text-emerald-400'));
                    stats.appendChild(statCard('fa-boxes-packing', "Mavjud yuklar", String(open.length), 'text-amber-400'));
                    stats.appendChild(statCard('fa-weight-hanging', "Yuk sig'imi", d.capacityKg ? formatNumber(d.capacityKg) + ' kg' : '—', 'text-rose-400'));
                    nodes.push(stats);
                    const actions = el('div', 'flex flex-wrap gap-3');
                    const loadsBtn = actionBtn('fa-boxes-packing', "Mavjud yuklarni ko'rish", true, function () { selectDashTab('loads'); });
                    loadsBtn.dataset.tour = 'primary';
                    actions.appendChild(loadsBtn);
                    actions.appendChild(actionBtn('fa-id-card', 'Profilni tahrirlash', false, function () { selectDashTab('profile'); }));
                    nodes.push(actions);
                    nodes.push(buildWeatherWidget({ role: 'DRIVER', user: user }));
                    if (res[3]) {
                        nodes.push(buildEldSummary(res[3], true));
                        nodes.push(actionBtn('fa-clock-rotate-left', "To'liq harakat jurnali", false, function () { selectDashTab('eld'); }));
                    }
                    nodes.push(sectionTitle('Faol yuk'));
                    if (active.length) active.forEach(function (x) { nodes.push(buildShipmentCard(x, 'driver-own')); });
                    else nodes.push(emptyState({ art: 'shipments', compact: true, title: "Hozir faol yuk yo'q", text: "To'lovi kafolatlangan yuklar ro'yxatidan o'zingizga mosini tanlang.",
                        cta: { label: "Mavjud yuklarni ko'rish", icon: 'fa-boxes-packing', fn: function () { selectDashTab('loads'); } } }));
                }
                dashContent.replaceChildren.apply(dashContent, nodes);
            } catch (err) {
                if (err.status === 401 || rid !== dashRenderId) return;
                dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashOverview(user); }));
            }
        }

        // ----- Bronlar ro'yxati (fermer: kelgan, market: o'zi bergan) -----
        function formatDateTime(iso) {
            const d = new Date(iso);
            const p = function (n) { return String(n).padStart(2, '0'); };
            return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
        }


        // ===== Glassy Carousel V2: kabinet ro'yxatlari (e'lonlar, yuklar, bronlar) 3D karusel ko'rinishida =====
        let gcActive = null;
        function gcKg(kg) { const n = Number(kg) || 0; return n >= 1000 ? T('{0} t', formatNumber(Math.round(n / 100) / 10)) : formatNumber(n) + ' kg'; }
        /** Karusel slaydi: yuqorida qisqa ma'lumot (rasm, narx, miqdor, joylashuv, PIN holati, tezkor tugma), pastda — to'liq (asl) karta */
        function gcSlide(o) {
            const sum = el('div', 'gc-sum');
            const img = el('div', 'gc-img');
            if (o.photo) { const im = el('img'); im.src = productPhotoUrl(o.photo); im.alt = o.title; im.loading = 'lazy'; img.appendChild(im); }
            else img.appendChild(el('i', 'fa-solid ' + (o.icon || 'fa-box')));
            if (o.chip) img.appendChild(el('span', 'gc-chip', o.chip));
            sum.appendChild(img);
            const body = el('div', 'gc-sbody');
            body.appendChild(el('div', 'gc-title', o.title));
            const meta = el('div', 'gc-meta');
            [[T('Narx'), o.price], [T('Miqdor'), o.qty]].forEach(function (x) { const c = el('div'); c.appendChild(el('small', '', x[0])); c.appendChild(el('b', '', x[1])); meta.appendChild(c); });
            body.appendChild(meta);
            const loc = el('div', 'gc-loc'); loc.appendChild(el('i', 'fa-solid fa-location-dot text-emerald-400')); loc.appendChild(el('span', '', o.loc || '—')); body.appendChild(loc);
            if (o.offers && window.Batches) { const ol = window.Batches.offersLine(o.offers.count, o.offers.top); if (ol) body.appendChild(ol); } // «Mening e'lonlarim»: takliflar soni va eng yuqori narx (ko'rishlar emas)
            const row = el('div', 'gc-row');
            const pin = el('span', 'gc-pin' + (o.pin && o.pin.tone ? ' ' + o.pin.tone : '')); pin.dataset.gcPin = '1';
            pin.appendChild(el('i', 'fa-solid fa-key')); pin.appendChild(el('span', '', o.pin ? o.pin.text : T('PIN-himoya yoqilgan')));
            // Ixcham (collapsed) rejimda kartada faqat rasm, nom, narx, miqdor, joylashuv va tugma qoladi: PIN holati kengaytirilgan qismga o'tadi
            if (!o.collapsed) row.appendChild(pin);
            const quick = el('button', 'gc-quick'); quick.type = 'button'; quick.dataset.gcQuick = '1';
            const qLabel = el('span'); const qIcon = el('i', 'fa-solid fa-chevron-down gc-chev'); quick.appendChild(qLabel); quick.appendChild(qIcon);
            row.appendChild(quick); body.appendChild(row);
            sum.appendChild(body);
            const wrap = el('div', 'gc-wrap'); wrap.appendChild(sum);
            const det = el('div', 'gc-detail'); const detIn = el('div', 'gc-detail-in');
            if (o.collapsed) { const pr = el('div', 'gc-pinrow'); pr.appendChild(pin); detIn.appendChild(pr); }
            detIn.appendChild(o.detail); det.appendChild(detIn); wrap.appendChild(det);
            wrap.className = 'gc-slide-box' + (o.collapsed ? ' gc-collapsed' : '');
            // Tugma holati: yopiq -> «Batafsil» (chevron pastga), ochiq -> «Yopish» (chevron tepaga); aria-expanded ham yangilanadi
            const sync = function () {
                const open = !wrap.classList.contains('gc-collapsed');
                qLabel.textContent = T(open ? 'Yopish' : (o.quick || 'Batafsil'));
                quick.setAttribute('aria-expanded', String(open));
                quick.classList.toggle('open', open);
            };
            quick.addEventListener('click', function (e) { e.stopPropagation(); wrap.classList.toggle('gc-collapsed'); sync(); });
            sync();
            return wrap;
        }
        /** Slaydlar ro'yxatidan karusel yaratadi (oldingi karusel tozalanadi) */
        function gcMount(slides, label) {
            if (gcActive) { gcActive.destroy(); gcActive = null; }
            if (!window.GlassCarousel || !slides.length) return null;
            gcActive = window.GlassCarousel.create({ slides: slides, label: T(label) });
            return gcActive.node;
        }
        function gcPinOfShipment(s) {
            if (s.status === 'DELIVERED') return { text: T('PIN tasdiqlangan'), tone: 'ok' };
            if (!(s.pin && s.pin.enforced)) return { text: T('PIN talab qilinmaydi') };
            if (s.status === 'IN_TRANSIT') return { text: T('PIN: topshirishda kutilmoqda'), tone: 'wait' };
            if (s.status === 'LOADING') return { text: T('PIN: yuklashda kutilmoqda'), tone: 'wait' };
            return { text: T('PIN-himoya yoqilgan') };
        }
        function buildBookingCard(b, side) {
            const meta = BOOKING_STATUS[b.status];
            const party = side === 'farmer' ? b.market : b.farmer;
            const partyName = side === 'farmer' ? party.companyName : party.farmName;
            const card = el('div', 'glass rounded-2xl border border-white/10 hover:border-emerald-500/40 transition p-5 space-y-4');

            const top = el('div', 'flex items-start justify-between gap-3');
            const title = el('div', 'min-w-0');
            title.appendChild(el('h4', 'font-extrabold text-white text-lg truncate', b.product.name));
            title.appendChild(el('p', 'text-xs text-slate-400 font-semibold uppercase tracking-wider', b.product.category));
            top.appendChild(title);
            top.appendChild(el('span', 'shrink-0 text-xs font-bold px-3 py-1 rounded-full border ' + meta.cls, meta.label));
            card.appendChild(top);

            const grid = el('div', 'grid grid-cols-3 gap-2 text-center');
            [['Miqdor', formatNumber(b.quantityKg) + ' kg'], ['Narx', formatNumber(b.pricePerKg) + " so'm/kg"], ['Jami', formatNumber(b.totalPrice) + " so'm"]].forEach(function (r) {
                const cell = el('div', 'rounded-xl bg-slate-950/50 border border-white/5 px-2 py-2');
                cell.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-slate-500 font-bold', r[0]));
                cell.appendChild(el('div', 'text-xs font-bold text-emerald-300 break-words', r[1]));
                grid.appendChild(cell);
            });
            card.appendChild(grid);
            if (b.breakdown && b.status !== 'REJECTED' && b.status !== 'CANCELLED') card.appendChild(bdChips(b.breakdown, side === 'farmer' ? 'FARMER' : 'MARKET', function () { openBdModal({ title: b.product.name, sub: b.product.category + ' · ' + T('{0} kg × {1}', formatNumber(b.quantityKg), bdMoney(Number(b.pricePerKg))), src: b.breakdown, role: side === 'farmer' ? 'FARMER' : 'MARKET', ctx: { quantityKg: b.quantityKg, pricePerKg: b.pricePerKg }, shipmentId: null }); }));

            const info = el('div', 'space-y-1.5 text-sm text-slate-300');
            const row = function (icon, text) {
                const r = el('div', 'flex items-start gap-2.5');
                r.appendChild(el('i', 'fa-solid ' + icon + ' text-emerald-400 mt-1 w-4 text-center text-xs'));
                r.appendChild(el('span', 'min-w-0 break-words', text));
                info.appendChild(r);
            };
            row(side === 'farmer' ? 'fa-store' : 'fa-tractor', partyName + ' · ' + party.region + ', ' + party.district);
            if (party.penaltyPoints > 0) withPenalty(info.lastChild.lastChild, party.penaltyPoints);
            // Fermer xaridorga ishonishi uchun: xaridor necha marta bo'nak to'lagan (ishonch balli emas, alohida statistika)
            if (side === 'farmer' && party.trust) { row('fa-circle-check', T("Bo'nak to'lagan: {0} marta", party.trust.depositPaidCount)); info.lastChild.setAttribute('data-deposit-paid', String(party.trust.depositPaidCount)); }
            row('fa-clock', formatDateTime(b.createdAt));
            if (b.message) row('fa-comment', b.message);
            card.appendChild(info);
            // Buyurtmalar tarixi: tasdiqlangan bron uchun BOL / Hisob-faktura PDF (haydovchi biriktirilmagan bo'lsa ham mavjud)
            if (b.status === 'APPROVED') { const bolRow = el('div', 'flex flex-wrap gap-2 pt-1 border-t border-white/10'); bolRow.appendChild(bolButtons(b.id)); card.appendChild(bolRow); }

            if (b.status === 'APPROVED' && party.phone) {
                const contact = el('div', 'rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 flex items-center justify-between gap-3');
                const who = el('div', 'min-w-0');
                who.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-emerald-400 font-bold', 'Aloqa ochildi'));
                who.appendChild(el('div', 'text-sm font-bold text-white truncate', party.fullName));
                contact.appendChild(who);
                const call = el('a', 'shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-sm font-extrabold hover:bg-emerald-400 transition');
                call.href = 'tel:' + party.phone;
                call.appendChild(el('i', 'fa-solid fa-phone'));
                call.appendChild(el('span', '', party.phone));
                contact.appendChild(call);
                card.appendChild(contact);
            } else if (b.status === 'PENDING') {
                const lock = el('p', 'text-[11px] text-slate-500 flex items-center gap-1.5');
                lock.appendChild(el('i', 'fa-solid fa-lock'));
                lock.appendChild(document.createTextNode(side === 'farmer'
                    ? "Tasdiqlaganingizdan keyin xaridorning telefon raqami ochiladi."
                    : "Fermer tasdiqlagandan keyin telefon raqami ochiladi."));
                card.appendChild(lock);
            }

            // Bosqichli to'lov (sukut): 3 bosqichli indikator, chek yuklash, yuklash rasmlari, qabul/nizo, tarix
            const dealPanel = b.status === 'APPROVED' && window.DealFlow ? window.DealFlow.panel(b, { role: side === 'farmer' ? 'FARMER' : 'MARKET' }) : null;
            if (dealPanel) card.appendChild(dealPanel);
            else if (b.payment && b.status !== 'REJECTED') card.appendChild(paymentStrip(b, side));

            if (b.status === 'PENDING') {
                const actions = el('div', 'flex gap-2');
                const btn = function (icon, label, cls, kind) {
                    const x = el('button', 'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold border transition disabled:opacity-50 ' + cls);
                    x.type = 'button';
                    x.appendChild(el('i', 'fa-solid ' + icon));
                    x.appendChild(el('span', '', label));
                    x.addEventListener('click', function () { bookingAction(b.id, kind, x); });
                    return x;
                };
                if (side === 'farmer') {
                    actions.appendChild(btn('fa-check', 'Tasdiqlash', 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25', 'approve'));
                    actions.appendChild(btn('fa-xmark', 'Rad etish', 'border-rose-500/40 text-rose-400 hover:bg-rose-500/10', 'reject'));
                } else {
                    actions.appendChild(btn('fa-ban', 'Bekor qilish', 'border-rose-500/40 text-rose-400 hover:bg-rose-500/10', 'cancel'));
                }
                card.appendChild(actions);
            }
            return card;
        }

        const BOOKING_DONE_MSG = {
            approve: "Bron tasdiqlandi. Xaridorning telefon raqami ochildi, yuk tashish buyurtmasi yaratildi va to'lov kutilmoqda.",
            reject: "Bron rad etildi. Miqdor e'longa qaytarildi.",
            cancel: "Bron bekor qilindi. Miqdor e'longa qaytarildi."
        };

        async function bookingAction(id, kind, button) {
            button.disabled = true;
            try {
                const done = await authed('PATCH', '/bookings/' + id + '/' + kind);
                if (done && done.__queued) return;
                if (kind === 'approve') showSuccessCheck('Bron tasdiqlandi!', "Yuk tashish buyurtmasi yaratildi");
                else showToast(BOOKING_DONE_MSG[kind], 3500);
            } catch (err) {
                if (err.status === 401) return;
                showToast(err.messages[0], 4000);
            }
            selectDashTab(dashTab); // ro'yxat va hisoblagichlarni yangilaydi
            if (typeof loadMarket === 'function') loadMarket();
        }

        async function renderDashBookings(user) {
            const rid = ++dashRenderId;
            const side = user.role === 'FARMER' ? 'farmer' : 'market';
            dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Bronlar yuklanmoqda...'));
            let list;
            try {
                list = await authed('GET', side === 'farmer' ? '/bookings/incoming' : '/bookings/mine');
            } catch (err) {
                if (err.status === 401 || rid !== dashRenderId) return;
                return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashBookings(user); }));
            }
            if (rid !== dashRenderId) return;
            if (side === 'farmer') setTabBadge('bookings', list.filter(function (b) { return b.status === 'PENDING'; }).length);

            const head = el('div', 'space-y-3');
            head.appendChild(el('h2', 'text-2xl font-extrabold text-white', side === 'farmer' ? 'Kelgan bronlar' : 'Mening bronlarim'));
            const chips = el('div', 'flex flex-wrap gap-2');
            [['ALL', 'Hammasi'], ['PENDING', 'Kutilmoqda'], ['APPROVED', 'Tasdiqlangan'], ['REJECTED', 'Rad etilgan'], ['CANCELLED', 'Bekor qilingan']].forEach(function (f) {
                const n = f[0] === 'ALL' ? list.length : list.filter(function (b) { return b.status === f[0]; }).length;
                const c = el('button', 'mp-chip px-4 py-1.5 rounded-full border border-white/15 text-xs font-bold text-slate-300 transition hover:border-emerald-500/50' + (dashBookingFilter === f[0] ? ' active' : ''), f[1] + ' (' + n + ')');
                c.type = 'button';
                c.addEventListener('click', function () { dashBookingFilter = f[0]; renderDashBookings(user); });
                chips.appendChild(c);
            });
            head.appendChild(chips);

            const items = dashBookingFilter === 'ALL' ? list : list.filter(function (b) { return b.status === dashBookingFilter; });
            const nodes = [head];
            if (items.length) {
                const car = gcMount(items.map(function (b) {
                    const party = side === 'farmer' ? b.market : b.farmer;
                    const pinText = b.status === 'APPROVED' ? { text: T('PIN: yetkazishda faollashadi'), tone: 'wait' } : b.status === 'PENDING' ? { text: T('PIN-himoya yoqilgan') } : { text: T('PIN talab qilinmaydi') };
                    const s = gcSlide({ photo: b.product.photos && b.product.photos[0], icon: 'fa-clipboard-list', title: b.product.name, chip: (BOOKING_STATUS[b.status] || {}).label, price: formatNumber(b.pricePerKg) + " " + T("so'm/kg"), qty: gcKg(b.quantityKg), loc: party.region + ', ' + party.district, pin: pinText, detail: buildBookingCard(b, side) });
                    return s;
                }), "Bronlar karuseli");
                if (car) nodes.push(car);
            }
            else nodes.push(list.length
                ? emptyState({ art: 'search', compact: true, title: "Bu holatdagi bronlar yo'q", text: 'Boshqa holatni tanlab ko\'ring.' })
                : side === 'farmer'
                    ? emptyState({ art: 'listings', title: "Hali bron so'rovlari kelmagan", text: "E'lon joylang: do'konlar uni ko'rib, bron qila boshlaydi.", cta: { label: "Birinchi e'loningizni joylang", icon: 'fa-plus', fn: function () { openProductModal(); } }, secondary: { label: "Mening e'lonlarim", icon: 'fa-boxes-stacked', fn: openMyProducts } })
                    : emptyState({ art: 'bookings', title: 'Hali bron qilmagansiz', text: "Katalogdan yangi mahsulot tanlab, fermerdan to'g'ridan-to'g'ri bron qiling.", cta: { label: "Katalogga o'tish", icon: 'fa-store', fn: goCatalog } }));
            dashContent.replaceChildren.apply(dashContent, nodes);
        }

        // ===== B2B BRON (supermarket, qisman miqdor) =====
        const bookingModal = document.getElementById('booking-modal');
        const bookingForm = document.getElementById('booking-form');
        const bookingAlert = document.getElementById('booking-alert');
        let bookingProduct = null, bookingKind = null;
        const kindPrice = function (p) { const f = { BAG: 'priceBagPerKg', CRATE: 'priceCratePerKg', STANDARD_CRATE: 'priceStdCratePerKg' }[bookingKind]; return f && Number(p[f]) > 0 ? Number(p[f]) : Number(p.pricePerKg); };
        let bookingRisk = false; // DQQ ogohlantirishi tasdiqlangan (2+ qizil yulduzli fermer)

        function onBookClick(p) {
            const user = currentUser();
            if (!user) {
                afterLoginAction = function () { onBookClick(p); };
                openAuthModal(isRoleKnown('MARKET') ? 'login' : 'register', 'MARKET');
                showAuthAlert("Bron qilish uchun Market akkaunti kerak. Kiring yoki ro'yxatdan o'ting.", 'info');
                return;
            }
            if (user.role !== 'MARKET') {
                const mine = (ROLE_META[user.role] || { label: user.role }).label;
                showToast("Bron qilish faqat Market akkauntlari uchun. Siz " + mine + " sifatida kirgansiz.", 5000);
                return;
            }
            confirmRisk(p.farmer && p.farmer.penaltyPoints).then(function (ok) {
                if (!ok) return;
                bookingRisk = !!(p.farmer && p.farmer.penaltyPoints >= RISK_POINTS);
                openBookingModal(p);
            });
        }

        function updateBookingTotal() {
            const qty = Number(document.getElementById('booking-qty').value);
            document.getElementById('booking-total').innerText = formatNumber(qty > 0 && bookingProduct ? qty * kindPrice(bookingProduct) : 0) + " so'm";
            scheduleBookingEstimate(qty);
        }
        // Taxminiy yo'l haqi va formulasi (market uchun) — miqdor o'zgarganda 400 ms kutib so'raladi
        let bookingEstTimer = null, bookingEstSeq = 0;
        function scheduleBookingEstimate(qty) {
            const box = document.getElementById('booking-est');
            clearTimeout(bookingEstTimer);
            const p = bookingProduct, u = currentUser();
            if (!p || !u || u.role !== 'MARKET' || !(qty > 0) || qty > Number(p.quantityKg)) { box.classList.add('hidden'); return; }
            const seq = ++bookingEstSeq;
            bookingEstTimer = setTimeout(async function () {
                try {
                    const r = await authed('GET', '/pricing/estimate?productId=' + encodeURIComponent(p.id) + '&quantityKg=' + encodeURIComponent(qty));
                    if (seq !== bookingEstSeq || bookingProduct !== p) return;
                    const row = function (label, value, extra) {
                        const d = el('div', 'flex items-center justify-between gap-2 text-sm');
                        const l = el('span', 'text-slate-300 flex items-center gap-2', label);
                        if (extra) l.appendChild(extra);
                        d.appendChild(l);
                        d.appendChild(el('span', 'font-extrabold text-white whitespace-nowrap', value));
                        return d;
                    };
                    box.replaceChildren.apply(box, [
                        row('🚚 ' + (r.deliveryPayer === 'FARMER' ? T("Yo'l haqi ({0} km) — fermer hisobidan, jamiga kirmaydi", formatNumber(r.distanceKm)) : T("Taxminiy yo'l haqi ({0} km)", formatNumber(r.distanceKm))), bdMoney(r.deliveryFee), formulaButton(r.formula)),
                        r.marketRate ? el('div', 'text-xs font-semibold ' + (r.marketRate.verdict === 'HOT' ? 'text-orange-300' : 'text-slate-400'), T("Stavka: {0} so'm/km — {1}", formatNumber(r.marketRate.ratePerKm), r.marketRate.verdict === 'FAIR' ? T('bozor o\'rtachasiga mos') : r.marketRate.diffPercent > 0 ? T('bozor o\'rtachasidan {0} baland', pctText(r.marketRate.diffPercent)) : T('bozor o\'rtachasidan {0} past', pctText(r.marketRate.diffPercent)))) : null,
                        row('🧾 ' + T('Platforma xizmat haqi (1.5%, maks. 300 000 so\'m)'), bdMoney(r.serviceFee)),
                        row('💳 ' + T('Taxminiy jami'), bdMoney(r.totalPrice)),
                        typeof pbEscrowIndicator === 'function' ? pbEscrowIndicator(r.totalPrice) : null
                    ].filter(Boolean));
                    box.classList.remove('hidden');
                } catch (e) { if (seq === bookingEstSeq) box.classList.add('hidden'); }
            }, 400);
        }

        let bookingEye = null;
        function openBookingModal(p) {
            bookingProduct = p; bookingEye = null;
            bookingForm.reset();
            document.getElementById('booking-est').classList.add('hidden');
            hideAuthAlert(bookingAlert);
            const summary = document.getElementById('booking-summary');
            summary.replaceChildren.apply(summary, [
                p.photos && p.photos.length ? photoSlider(p.photos, p.name, 'mb-3') : (window.FarmerEase ? (function () { const w = el('div', 'rounded-2xl overflow-hidden mb-3'); w.style.height = '9rem'; w.appendChild(window.FarmerEase.ProductArt.img(p)); return w; })() : null),
                el('div', 'font-extrabold text-white text-lg', p.name),
                el('div', 'text-xs text-slate-400', p.farmer.farmName + ' · ' + p.farmer.region + ', ' + p.farmer.district),
                el('div', 'text-sm text-emerald-300 font-bold', (function () { const d = window.FarmerEase && window.FarmerEase.SaleUnit.describe(p); return (d ? d.price + ' (' + formatNumber(p.pricePerKg) + " so'm / kg)" : formatNumber(p.pricePerKg) + " so'm / kg"); })()),
                el('div', 'text-xs text-sky-300 font-semibold', '🚚 ' + payerLabel(p)),
                (function () { // qadoq tanlash: har bir qadoq turi alohida narxda
                    const ks = (window.Batches ? window.Batches.KINDS : []).filter(function (k) { return Number(p[k[0]]) > 0; });
                    bookingKind = null; if (ks.length < 2) return null;
                    const w = el('label', 'block text-xs text-slate-300 font-semibold'); w.appendChild(el('span', '', T('Qadoq turi')));
                    const sel = el('select', 'auth-input mt-1'); sel.id = 'booking-kind'; sel.setAttribute('aria-label', T('Qadoq turi'));
                    const codes = { priceBagPerKg: 'BAG', priceCratePerKg: 'CRATE', priceStdCratePerKg: 'STANDARD_CRATE' };
                    ks.forEach(function (k) { const o = el('option', '', T(k[1]) + ' — ' + formatNumber(p[k[0]]) + " " + T("so'm") + '/kg'); o.value = codes[k[0]]; sel.appendChild(o); });
                    bookingKind = sel.value; sel.addEventListener('change', function () { bookingKind = sel.value; updateBookingTotal(); });
                    w.appendChild(sel); return w;
                })(),
                window.Metrology ? window.Metrology.badges(p) : null,
                p.isPreHarvest && window.PreHarvest ? window.PreHarvest.badge(p) : null,
                p.isPreHarvest && window.PreHarvest ? window.PreHarvest.bookNote(p) : null
            ].filter(Boolean));
            const qty = document.getElementById('booking-qty');
            qty.max = Number(p.quantityKg);
            document.getElementById('booking-hint').innerText = 'Mavjud: ' + formatNumber(p.quantityKg) + ' kg. Qisman miqdor bron qilishingiz mumkin.';
            updateBookingTotal();
            bookingModal.classList.add('open');
            syncScrollLock();
            if (window.FarmerEase) window.FarmerEase.Views.record(p.id); // ko'rishlar bazada sanaladi (interfeysda ko'rsatilmaydi)
        }

        // ===== SAVDOLASHISH (Make an Offer): market narx taklif qiladi; fermer tasdiqlaydi / rad etadi / qarshi taklif yuboradi =====
        const OFFER_STATUS = {
            PENDING:   { label: 'Javob kutilmoqda',   cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
            COUNTERED: { label: 'Qarshi taklif',      cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
            ACCEPTED:  { label: 'Kelishildi',         cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
            REJECTED:  { label: 'Rad etilgan',        cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
            CANCELLED: { label: 'Bekor qilingan',     cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
        };

        function onOfferClick(p) {
            const user = currentUser();
            if (!user) {
                afterLoginAction = function () { onOfferClick(p); };
                openAuthModal(isRoleKnown('MARKET') ? 'login' : 'register', 'MARKET');
                showAuthAlert("Narx taklif qilish uchun Market akkaunti kerak. Kiring yoki ro'yxatdan o'ting.", 'info');
                return;
            }
            if (user.role !== 'MARKET') { showToast("Narx taklif qilish faqat Market akkauntlari uchun.", 5000); return; }
            confirmRisk(p.farmer && p.farmer.penaltyPoints).then(function (ok) { if (ok) openOfferForm(p); });
        }
        function openOfferForm(p) {
            const risk = !!(p.farmer && p.farmer.penaltyPoints >= RISK_POINTS);
            openWhForm({
                title: "Narx so'rash / Taklif berish", sub: p.name + ' · ' + T("e'lon narxi: {0} so'm/kg", formatNumber(p.pricePerKg)) + ' · ' + T('Mavjud: {0} kg', formatNumber(p.quantityKg)), icon: 'fa-comments-dollar', submit: 'Taklif yuborish',
                fields: [
                    { name: 'quantityKg', label: 'Miqdor (kg)', type: 'number', required: true, min: 0.01, max: Number(p.quantityKg), value: Math.min(100, Number(p.quantityKg)) },
                    { name: 'pricePerKg', label: "Taklif narxi (1 kg, so'm)", type: 'number', required: true, min: 0.01, max: Number(p.pricePerKg), value: Math.round(Number(p.pricePerKg) * 0.9), hint: "E'lon narxidan oshmasligi va uning kamida 30% bo'lishi kerak." },
                    { name: 'message', label: 'Xabar (ixtiyoriy)', type: 'textarea', maxLength: 500 }
                ],
                onSubmit: function (v) { return authed('POST', '/offers', Object.assign({ productId: p.id, quantityKg: v.quantityKg, pricePerKg: v.pricePerKg, message: v.message }, risk ? { acknowledgeRisk: true } : {})); },
                done: "Taklif yuborildi. Fermer javobini kutib turing.",
                after: function () { if (dashboardView.classList.contains('open')) selectDashTab('offers'); else openDashboard('offers'); }
            });
        }

        function offerAction(o, kind, body, okMsg, reload) {
            return authed('POST', '/offers/' + o.id + '/' + kind, body).then(function () { showToast(okMsg, 3500, 'success'); reload(); }).catch(function (err) { if (err.status !== 401) showToast((err.messages && err.messages[0]) || 'Xatolik', 5000, 'error'); });
        }

        function buildOfferCard(o, viewer, reload) {
            const st = OFFER_STATUS[o.status] || OFFER_STATUS.PENDING;
            const card = el('article', 'glass rounded-2xl border border-white/10 p-4 space-y-3');
            card.dataset.offer = o.id; card.dataset.status = o.status;
            const top = el('div', 'flex items-start gap-3');
            if (o.product.photos && o.product.photos.length) { const im = el('img', 'w-16 h-16 rounded-xl object-cover shrink-0'); im.src = productPhotoUrl(o.product.photos[0]); im.alt = ''; top.appendChild(im); }
            const mid = el('div', 'min-w-0 flex-1');
            mid.appendChild(el('div', 'font-extrabold text-white break-words', o.product.name));
            mid.appendChild(withPenalty(el('div', 'text-xs text-slate-400', viewer === 'farmer' ? o.market.companyName + ' · ' + o.market.region : o.farmer.farmName + ' · ' + o.farmer.region), viewer === 'farmer' ? o.market.penaltyPoints : o.farmer.penaltyPoints));
            mid.appendChild(el('div', 'text-xs text-slate-500', T("E'lon narxi: {0} so'm/kg", formatNumber(o.product.pricePerKg))));
            top.appendChild(mid);
            top.appendChild(el('span', 'shrink-0 text-xs font-bold px-3 py-1 rounded-full border ' + st.cls, T(st.label)));
            card.appendChild(top);
            const line = function (label, kg, price, tone) {
                const r = el('div', 'flex items-center justify-between gap-2 text-sm');
                r.appendChild(el('span', 'text-slate-300', label));
                r.appendChild(el('span', 'font-extrabold whitespace-nowrap ' + tone, formatNumber(kg) + ' kg × ' + formatNumber(price) + ' = ' + bdMoney(Number(kg) * Number(price))));
                card.appendChild(r);
            };
            line(viewer === 'farmer' ? T('Market taklifi') : T('Sizning taklifingiz'), o.quantityKg, o.pricePerKg, 'text-emerald-300');
            if (o.message) card.appendChild(el('p', 'text-xs text-slate-300 break-words', '💬 ' + o.message));
            if (o.counter) {
                line(viewer === 'farmer' ? T('Sizning qarshi taklifingiz') : T('Fermerning qarshi taklifi'), o.counter.quantityKg, o.counter.pricePerKg, 'text-sky-300');
                if (o.counter.message) card.appendChild(el('p', 'text-xs text-slate-300 break-words', '💬 ' + o.counter.message));
            }
            const act = el('div', 'flex flex-wrap gap-2 pt-1');
            if (viewer === 'farmer' && o.status === 'PENDING') {
                act.appendChild(actionBtn('fa-check', 'Tasdiqlash', true, function () { offerAction(o, 'accept', undefined, 'Taklif tasdiqlandi: bron yaratildi.', reload); }));
                act.appendChild(actionBtn('fa-rotate', 'Qayta taklif', false, function () {
                    openWhForm({
                        title: 'Qayta taklif (Counter offer)', sub: o.product.name + ' · ' + T('Market taklifi: {0} so\'m/kg', formatNumber(o.pricePerKg)), icon: 'fa-rotate', submit: 'Yuborish',
                        fields: [
                            { name: 'pricePerKg', label: "Narx (1 kg, so'm)", type: 'number', required: true, min: Number(o.pricePerKg) + 0.01, max: Number(o.product.pricePerKg), value: Math.round((Number(o.pricePerKg) + Number(o.product.pricePerKg)) / 2), hint: "Market taklifidan baland, e'lon narxidan oshmasin." },
                            { name: 'quantityKg', label: 'Miqdor (kg)', type: 'number', min: 0.01, max: Number(o.product.availableKg), value: Number(o.quantityKg) },
                            { name: 'message', label: 'Xabar (ixtiyoriy)', type: 'textarea', maxLength: 500 }
                        ],
                        onSubmit: function (v) { return authed('POST', '/offers/' + o.id + '/counter', { pricePerKg: v.pricePerKg, quantityKg: v.quantityKg, message: v.message }); },
                        done: 'Qarshi taklif yuborildi.', after: reload
                    });
                }));
                act.appendChild(actionBtn('fa-xmark', 'Rad etish', false, function () { if (window.confirm(T('Taklifni rad etasizmi?'))) offerAction(o, 'reject', undefined, 'Taklif rad etildi.', reload); }));
            } else if (viewer === 'market' && o.status === 'COUNTERED') {
                act.appendChild(actionBtn('fa-check', 'Qabul qilish', true, function () { offerAction(o, 'accept-counter', undefined, 'Qarshi taklif qabul qilindi: bron yaratildi.', reload); }));
                act.appendChild(actionBtn('fa-xmark', 'Rad etish', false, function () { offerAction(o, 'cancel', undefined, 'Taklif bekor qilindi.', reload); }));
            } else if (viewer === 'market' && o.status === 'PENDING') {
                act.appendChild(actionBtn('fa-ban', 'Bekor qilish', false, function () { offerAction(o, 'cancel', undefined, 'Taklif bekor qilindi.', reload); }));
            } else if (o.status === 'ACCEPTED') {
                act.appendChild(actionBtn('fa-clipboard-list', viewer === 'farmer' ? 'Bronlarga o\'tish' : 'Buyurtmalarimga o\'tish', false, function () { selectDashTab('bookings'); }));
            }
            if (act.childNodes.length) card.appendChild(act);
            return card;
        }

        async function renderDashOffers(user) {
            const rid = ++dashRenderId;
            const viewer = user.role === 'FARMER' ? 'farmer' : 'market';
            dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Takliflar yuklanmoqda...'));
            let list;
            try { list = await authed('GET', viewer === 'farmer' ? '/offers/incoming' : '/offers/mine'); }
            catch (err) {
                if (err.status === 401 || rid !== dashRenderId) return;
                return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderDashOffers(user); }));
            }
            if (rid !== dashRenderId) return;
            const reload = function () { renderDashOffers(user); };
            const waiting = list.filter(function (o) { return viewer === 'farmer' ? o.status === 'PENDING' : o.status === 'COUNTERED'; });
            setTabBadge('bookings', waiting.length);
            const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
            head.appendChild(sectionTitle(viewer === 'farmer' ? 'Kutishdagi takliflar' : 'Takliflarim', viewer === 'farmer' ? T("Marketlarning narx takliflari: tasdiqlang, rad eting yoki qarshi taklif yuboring") : T("Fermerlarga yuborgan narx takliflaringiz")));
            head.appendChild(refreshButton(reload));
            const nodes = [head];
            if (waiting.length) nodes.push(el('p', 'text-sm font-bold text-amber-300', '⏳ ' + T('Javobingizni kutayotgan takliflar: {0}', waiting.length)));
            if (!list.length) nodes.push(emptyState({ art: 'bookings', compact: true, title: viewer === 'farmer' ? "Hozircha takliflar yo'q" : "Hali taklif yubormagansiz", text: viewer === 'farmer' ? "Market sizning e'loningizga narx taklif qilsa, shu yerda ko'rinadi." : "Katalogdan e'lon tanlab «O'z taklifimni berish» tugmasini bosing.", cta: viewer === 'market' ? { label: 'Katalog', icon: 'fa-store', fn: function () { selectDashTab('overview'); } } : undefined }));
            list.forEach(function (o) { nodes.push(buildOfferCard(o, viewer, reload)); });
            dashContent.replaceChildren.apply(dashContent, nodes);
        }

        // ===== SHIKOYATLAR / SPAM (fermer, haydovchi, market) va boshqaruv paneli (dispetcher, super admin) =====
        const COMPLAINT_STATUS = {
            PENDING:   { label: 'Kutilmoqda',    cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
            UPHELD:    { label: 'Qabul qilindi', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
            PARTIAL:   { label: 'Qabul qilindi', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
            REJECTED:  { label: 'Rad etildi',    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
            WITHDRAWN: { label: 'Qaytarib olindi', cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
        };
        const COMPLAINT_DONE_MSG = "Shikoyatingiz qabul qilindi va 3 ish kuni ichida ko'rib chiqiladi";

        async function openComplaintForm(user, again) {
            let partners;
            try { partners = await authed('GET', '/complaints/partners'); }
            catch (err) { if (err.status !== 401) showToast((err.messages && err.messages[0]) || 'Xatolik', 5000, 'error'); return; }
            if (!partners.length) return showToast(T("Hali hamkoringiz yo'q: shikoyat zakazlar tarixidagi hamkorlarga yuboriladi."), 5000, 'info');
            const roleLabel = function (r) { return (ROLE_META[r] || { label: r }).label; };
            openWhForm({
                title: 'Shikoyat yuborish', sub: "Zakazlar tarixingizdagi hamkorni tanlang va bekor qilish yoki nizo sababini yozing.", icon: 'fa-flag', submit: 'Shikoyatni yuborish',
                fields: [
                    { name: 'accusedId', label: 'Hamkor', type: 'select', required: true, options: [['', 'Tanlang...']].concat(partners.map(function (p) { return [p.userId, p.fullName + (p.org ? ' (' + p.org + ')' : '') + ' · ' + roleLabel(p.role) + (p.penaltyPoints > 0 ? ' · ★' + p.penaltyPoints : '')]; })), value: '' },
                    { name: 'reason', label: 'Sabab (bekor qilish / nizo)', type: 'textarea', required: true, maxLength: 1000, hint: "Kamida 10 ta belgi. Aniq holatni yozing: nima, qachon, qaysi zakaz." }
                ],
                onSubmit: function (v) {
                    if (!v.accusedId) throw { messages: ['Hamkorni tanlang.'] };
                    return authed('POST', '/complaints', { accusedId: v.accusedId, reason: v.reason });
                },
                done: COMPLAINT_DONE_MSG, after: again
            });
        }

        async function renderComplaints(user) {
            const rid = ++dashRenderId;
            dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Shikoyatlar yuklanmoqda...'));
            let list;
            try { list = await authed('GET', '/complaints/mine'); }
            catch (err) {
                if (err.status === 401 || rid !== dashRenderId) return;
                return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderComplaints(user); }));
            }
            if (rid !== dashRenderId) return;
            const again = function () { renderComplaints(user); };
            const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
            head.appendChild(sectionTitle('Shikoyatlar / Spam', T("Hamkor shartnomani buzsa yoki yukni asossiz bekor qilsa, shikoyat yuboring. Asosli shikoyat uchun hamkor qizil yulduzcha oladi.")));
            const hb = el('div', 'flex flex-wrap gap-2');
            hb.appendChild(refreshButton(again));
            const send = actionBtn('fa-flag', 'Shikoyat yuborish', true, function () { openComplaintForm(user, again); });
            send.dataset.complaintNew = '1';
            hb.appendChild(send);
            head.appendChild(hb);
            const nodes = [head, el('h3', 'text-sm font-extrabold uppercase tracking-wider text-slate-300', T('Mening shikoyatlarim'))];
            if (!list.length) nodes.push(emptyState({ art: 'bookings', compact: true, title: "Shikoyatlar yo'q", text: "Yuborgan shikoyatlaringiz va ularning holati shu yerda ko'rinadi.", cta: { label: 'Shikoyat yuborish', icon: 'fa-flag', fn: function () { openComplaintForm(user, again); } } }));
            list.forEach(function (c) {
                const st = COMPLAINT_STATUS[c.status] || COMPLAINT_STATUS.PENDING;
                const card = el('article', 'glass rounded-2xl border border-white/10 p-4 space-y-2');
                card.dataset.complaint = c.id; card.dataset.status = c.status;
                const top = el('div', 'flex items-start justify-between gap-3');
                const l = el('div', 'min-w-0');
                l.appendChild(el('div', 'font-extrabold text-white break-words', c.accused.fullName + (c.accused.org ? ' · ' + c.accused.org : '')));
                l.appendChild(el('div', 'text-xs text-slate-400', (ROLE_META[c.accused.role] || { label: c.accused.role }).label + ' · ' + formatDateTime(c.createdAt)));
                top.appendChild(l);
                top.appendChild(el('span', 'shrink-0 text-xs font-bold px-3 py-1 rounded-full border ' + st.cls, T(st.label)));
                card.appendChild(top);
                card.appendChild(el('p', 'text-sm text-slate-300 break-words', c.reason));
                if (c.penalty > 0) card.appendChild(el('p', 'text-xs font-semibold text-emerald-300', '★ ' + T('Hamkorga {0} qizil yulduzcha berildi', c.penalty)));
                if (c.decisionNote) card.appendChild(el('p', 'text-xs text-slate-400 break-words', '💬 ' + c.decisionNote));
                if (c.canWithdraw) {
                    const act = el('div', 'pt-1');
                    const wb = actionBtn('fa-rotate-left', 'Shikoyatni bekor qilish', false, function () {
                        if (!window.confirm(T(c.penalty > 0 ? "Shikoyatni bekor qilasizmi? Hamkorga berilgan qizil yulduzcha qaytariladi." : "Shikoyatni bekor qilasizmi?"))) return;
                        authed('POST', '/complaints/' + c.id + '/withdraw').then(function () { showToast(T('Shikoyat bekor qilindi.'), 3500, 'success'); again(); })
                            .catch(function (err) { if (err.status !== 401) showToast((err.messages && err.messages[0]) || 'Xatolik', 5000, 'error'); });
                    });
                    wb.dataset.complaintWithdraw = c.id;
                    act.appendChild(wb); card.appendChild(act);
                }
                nodes.push(card);
            });
            dashContent.replaceChildren.apply(dashContent, nodes);
        }

        // Dispetcher / Super admin: shikoyatlar boshqaruvi
        const admComplaintFilter = { status: 'PENDING' };
        async function renderAdmComplaints(user) {
            const rid = ++dashRenderId;
            dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Shikoyatlar yuklanmoqda...'));
            let d;
            try { d = await authed('GET', '/complaints' + (admComplaintFilter.status ? '?status=' + admComplaintFilter.status : '')); }
            catch (err) {
                if (err.status === 401 || rid !== dashRenderId) return;
                return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', err.messages[0], function () { renderAdmComplaints(user); }));
            }
            if (rid !== dashRenderId) return;
            setTabBadge('admcomplaints', d.pending);
            const again = function () { renderAdmComplaints(user); };
            const head = el('div', 'flex items-center justify-between gap-3 flex-wrap');
            head.appendChild(sectionTitle('Shikoyatlar / Spam', T("Tushgan shikoyatlarni o'rganib, qaror qabul qiling. Qaror aybdorning qizil yulduzchasiga ta'sir qiladi; 5.0 da akkaunt avtomatik BANNED bo'ladi.")));
            head.appendChild(refreshButton(again));
            const chips = el('div', 'flex flex-wrap gap-2');
            [['PENDING', 'Kutilmoqda'], ['UPHELD', "To'liq asosli"], ['PARTIAL', 'Qisman asosli'], ['REJECTED', 'Rad etilgan'], ['WITHDRAWN', 'Qaytarib olingan'], ['', 'Hammasi']].forEach(function (f) {
                const c = el('button', 'mp-chip px-4 py-1.5 rounded-full border border-white/15 text-xs font-bold text-slate-300 transition hover:border-emerald-500/50' + (admComplaintFilter.status === f[0] ? ' active' : ''), T(f[1]) + (f[0] === 'PENDING' ? ' (' + d.pending + ')' : ''));
                c.type = 'button';
                c.addEventListener('click', function () { admComplaintFilter.status = f[0]; again(); });
                chips.appendChild(c);
            });
            const nodes = [head, chips];
            if (!d.items.length) nodes.push(emptyState({ art: 'bookings', compact: true, title: "Shikoyatlar yo'q", text: "Tanlangan holat bo'yicha shikoyat topilmadi." }));
            const party = function (label, u) {
                const b = el('div', 'min-w-0');
                b.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-slate-500 font-bold', label));
                const n = el('div', 'text-sm font-bold text-white break-words', u.fullName + (u.org ? ' · ' + u.org : ''));
                withPenalty(n, u.penaltyPoints);
                if (u.banned) n.appendChild(el('span', 'ml-1.5 text-[10px] font-black text-rose-300 border border-rose-500/40 rounded-full px-2 py-0.5', 'BANNED'));
                b.appendChild(n);
                b.appendChild(el('div', 'text-xs text-slate-400', (ROLE_META[u.role] || { label: u.role }).label + ' · ' + u.phone));
                return b;
            };
            const decide = function (c, decision, title) {
                openWhForm({
                    title: title, sub: c.accused.fullName + ' ← ' + c.reporter.fullName, icon: 'fa-gavel', submit: 'Qarorni tasdiqlash',
                    fields: [{ name: 'note', label: 'Izoh (ixtiyoriy)', type: 'textarea', maxLength: 500 }],
                    onSubmit: function (v) { return authed('POST', '/complaints/' + c.id + '/decide', { decision: decision, note: v.note }); },
                    done: 'Qaror qabul qilindi.', after: again
                });
            };
            d.items.forEach(function (c) {
                const st = COMPLAINT_STATUS[c.status] || COMPLAINT_STATUS.PENDING;
                const card = el('article', 'glass rounded-2xl border border-white/10 p-4 space-y-3');
                card.dataset.complaint = c.id; card.dataset.status = c.status;
                const top = el('div', 'flex items-start justify-between gap-3');
                const grid = el('div', 'grid sm:grid-cols-2 gap-3 flex-1 min-w-0');
                grid.appendChild(party('Shikoyatchi', c.reporter)); grid.appendChild(party('Aybdor', c.accused));
                top.appendChild(grid);
                const stLabel = c.status === 'UPHELD' ? "To'liq asosli" : c.status === 'PARTIAL' ? 'Qisman asosli' : st.label;
                top.appendChild(el('span', 'shrink-0 text-xs font-bold px-3 py-1 rounded-full border ' + st.cls, T(stLabel)));
                card.appendChild(top);
                card.appendChild(el('p', 'text-sm text-slate-300 break-words', c.reason));
                card.appendChild(el('p', 'text-xs text-slate-500', formatDateTime(c.createdAt) + (c.penalty > 0 ? ' · ★ +' + c.penalty : '')));
                if (c.decisionNote) card.appendChild(el('p', 'text-xs text-slate-400 break-words', '💬 ' + c.decisionNote));
                if (c.status === 'PENDING') {
                    const act = el('div', 'flex flex-wrap gap-2');
                    [['UPHELD', "To'liq asosli (+1 ★)", 'fa-circle-check', true], ['PARTIAL', "Qisman asosli (+0.5 ★)", 'fa-circle-half-stroke', false], ['REJECTED', 'Asossiz / Rad etish', 'fa-ban', false]].forEach(function (x) {
                        const b = actionBtn(x[2], x[1], x[3], function () { decide(c, x[0], x[1]); });
                        b.dataset.decide = x[0];
                        act.appendChild(b);
                    });
                    card.appendChild(act);
                }
                nodes.push(card);
            });
            dashContent.replaceChildren.apply(dashContent, nodes);
        }

        function closeBookingModal() {
            bookingModal.classList.remove('open');
            syncScrollLock();
        }

        document.getElementById('booking-qty').addEventListener('input', updateBookingTotal);

        bookingForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            hideAuthAlert(bookingAlert);
            const p = bookingProduct;
            const quantityKg = Number(bookingForm.quantityKg.value);
            const errors = [];
            if (!(quantityKg > 0)) errors.push("Miqdorni kiriting (0 dan katta bo'lsin).");
            else if (quantityKg > Number(p.quantityKg)) errors.push("Mavjud miqdordan (" + formatNumber(p.quantityKg) + " kg) ko'p bron qilib bo'lmaydi.");
            if (errors.length) return showAuthAlert(errors, 'error', bookingAlert);

            const token = storageGet(TOKEN_KEY);
            if (!token) return handleSessionExpired(function () { onBookClick(p); });
            const payload = { productId: p.id, quantityKg: quantityKg };
            const message = bookingForm.message.value.trim();
            if (message) payload.message = message;
            if (document.getElementById('booking-urgent').checked) payload.urgent = true;
            if (bookingRisk) payload.acknowledgeRisk = true;
            if (bookingKind) payload.packagingKind = bookingKind;

            setLoading(bookingForm, true);
            try {
                await apiRequest('POST', '/bookings', payload, token);
                closeBookingModal();
                showToast("Bron so'rovi yuborildi. Fermer tasdiqlagach telefon raqamlar ochiladi.", 4500, 'success');
                sfx.play('booking');
                loadMarket(); // qoldiq kamaygan holda yangilanadi
            } catch (err) {
                if (err.status === 401) return handleSessionExpired(function () { onBookClick(p); });
                showAuthAlert(err.messages, 'error', bookingAlert);
                if (err.status === 404 || err.status === 409) loadMarket(); // eskirgan qoldiqni yangilaymiz
            } finally {
                setLoading(bookingForm, false);
            }
        });

        // ===== SAYT SOZLAMALARI (admin panelidan boshqariladi) va TIL ALMASHTIRGICH =====
        let siteSettings = null, siteSettingsAt = 0;
        const SOCIAL_ICONS = { telegramUrl: ['fa-telegram', 'Telegram'], instagramUrl: ['fa-instagram', 'Instagram'], facebookUrl: ['fa-facebook', 'Facebook'], youtubeUrl: ['fa-youtube', 'YouTube'] };
        const safeHttps = function (u) { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch (e) { return null; } };

        // Yuqori axborot lentasi: birinchi to'plam (.tu-set) nusxalanadi, lenta uzluksiz va uzilishsiz aylanadi
        function syncMarquee() {
            const track = document.querySelector('#top-util .tu-track');
            if (!track) return;
            const sets = track.querySelectorAll('.tu-set');
            const base = sets[0];
            if (!base) return;
            for (let i = sets.length - 1; i > 0; i--) sets[i].remove();
            const w = base.getBoundingClientRect().width;
            if (!w) return; // yashirin (mobil) — kerak emas
            const copies = Math.max(1, Math.ceil(window.innerWidth / w)) + 1;
            for (let i = 0; i < copies; i++) {
                const c = base.cloneNode(true);
                c.setAttribute('aria-hidden', 'true');
                c.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
                c.querySelectorAll('a,button').forEach(function (n) { n.setAttribute('tabindex', '-1'); n.classList.remove('active'); });
                track.appendChild(c);
            }
            track.style.setProperty('--tu-w', w + 'px');
            track.style.setProperty('--tu-dur', Math.max(20, Math.round(w / 45)) + 's'); // ~45 px/s — sekin va silliq
        }
        let mqTimer = null;
        window.addEventListener('resize', function () { clearTimeout(mqTimer); mqTimer = setTimeout(syncMarquee, 200); });

        function applySiteSettings(st) {
            if (!st) return;
            siteSettings = st;
            const lang = (window.I18N && I18N.lang) || 'uz';
            const set = function (id, text) { const n = document.getElementById(id); if (n) n.textContent = text; return n; };
            if (st.siteName) set('site-name', st.siteName);
            // Yuqori panel: telegram va birinchi telefon
            const tg = document.getElementById('site-telegram');
            const tgUrl = st.telegramUrl && safeHttps(st.telegramUrl);
            tg.style.display = tgUrl ? '' : 'none'; // responsiv 'hidden sm:flex' sinfi saqlanadi
            if (tgUrl) { tg.href = tgUrl; set('site-telegram-text', st.telegramHandle || 'Telegram'); }
            const phones = (st.callCenterPhones || []).filter(Boolean);
            const ph = document.getElementById('site-phone');
            ph.style.display = phones.length ? '' : 'none';
            if (phones.length) { ph.href = 'tel:' + phones[0].replace(/[^\d+]/g, ''); set('site-phone-text', phones[0]); }
            syncMarquee();
            // Footer
            const box = document.getElementById('site-phones');
            box.replaceChildren();
            phones.forEach(function (p) {
                const a = el('a', 'hover:text-emerald-400 transition', p);
                a.href = 'tel:' + p.replace(/[^\d+]/g, '');
                box.appendChild(a);
            });
            set('site-address', (st.address && (st.address[lang] || st.address.uz)) || '');
            const em = document.getElementById('site-email');
            document.getElementById('site-email-row').classList.toggle('hidden', !st.supportEmail);
            document.getElementById('site-email-row').classList.toggle('flex', !!st.supportEmail);
            if (st.supportEmail) { em.textContent = st.supportEmail; em.href = 'mailto:' + st.supportEmail; }
            const hours = st.workingHours && (st.workingHours[lang] || st.workingHours.uz);
            document.getElementById('site-hours-row').classList.toggle('hidden', !hours);
            document.getElementById('site-hours-row').classList.toggle('flex', !!hours);
            set('site-hours', hours || '');
            // "Hamkorlik / Aloqa" bloki
            const cph = document.getElementById('contact-phone');
            if (cph) {
                cph.style.display = phones.length ? '' : 'none';
                if (phones.length) { cph.href = 'tel:' + phones[0].replace(/[^\d+]/g, ''); set('contact-phone-text', phones[0]); }
                const ctg = document.getElementById('contact-telegram');
                ctg.style.display = tgUrl ? '' : 'none';
                if (tgUrl) { ctg.href = tgUrl; set('contact-telegram-text', st.telegramHandle || 'Telegram'); }
                const cem = document.getElementById('contact-email');
                cem.style.display = st.supportEmail ? '' : 'none';
                if (st.supportEmail) { cem.href = 'mailto:' + st.supportEmail; set('contact-email-text', st.supportEmail); }
            }
            const soc = document.getElementById('site-social');
            soc.replaceChildren();
            Object.keys(SOCIAL_ICONS).forEach(function (k) {
                const url = st[k] && safeHttps(st[k]);
                if (!url) return;
                const a = el('a', 'w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 hover:text-emerald-400 hover:border-emerald-500/40 transition');
                a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', SOCIAL_ICONS[k][1]);
                a.appendChild(el('i', 'fa-brands ' + SOCIAL_ICONS[k][0]));
                soc.appendChild(a);
            });
        }

        async function loadSiteSettings() {
            try {
                const res = await fetch(API_URL + '/settings/public', { cache: 'no-store' });
                if (res.ok) { applySiteSettings(await res.json()); siteSettingsAt = Date.now(); }
            } catch (e) { /* server yo'q: standart (HTML'dagi) ma'lumotlar qoladi */ }
        }
        // Boshqa oynada admin o'zgartirgan bo'lsa, sahifaga qaytganda yangilanadi
        document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - siteSettingsAt > 30000) loadSiteSettings(); });
        window.addEventListener('focus', function () { if (Date.now() - siteSettingsAt > 30000) loadSiteSettings(); });

        (function () {
            const btn = document.getElementById('lang-btn'), menu = document.getElementById('lang-menu');
            const close = function () { menu.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); };
            btn.addEventListener('click', function (e) {
                e.stopPropagation();
                const open = menu.classList.toggle('hidden') === false;
                btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            });
            menu.querySelectorAll('[data-lang]').forEach(function (b) {
                b.addEventListener('click', function () { I18N.setLang(b.getAttribute('data-lang')); close(); });
            });
            document.addEventListener('click', close);
            document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
        })();
        document.addEventListener('i18n:change', function () { applySiteSettings(siteSettings); if (typeof renderLeaderboard === 'function' && lbData) renderLeaderboard(lbData); });

        I18N.init();
        syncMarquee();
        loadSiteSettings();
        updateAuthButton();
        refreshSession();

        // ===== PWA: o'rnatish, oflayn holat, yangilanish =====
        let deferredInstall = null;
        const isStandalone = function () { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; };
        const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const PWA_DISMISS_KEY = 'agrargo_pwa_dismissed';
        const pwaDismissedRecently = function () { try { return Date.now() - Number(localStorage.getItem(PWA_DISMISS_KEY) || 0) < 7 * 86400000; } catch (e) { return false; } };

        function pwaNotice(id, icon, text, buttons) {
            const old = document.getElementById(id);
            if (old) old.remove();
            const box = el('div', 'fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-[24rem] z-[55] glass rounded-2xl border border-emerald-500/30 shadow-2xl shadow-black/50 p-4 space-y-3');
            box.id = id;
            box.setAttribute('role', 'status');
            const row = el('div', 'flex items-start gap-3');
            const ic = el('div', 'w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center shrink-0');
            ic.appendChild(el('i', 'fa-solid ' + icon));
            row.appendChild(ic);
            row.appendChild(el('p', 'text-sm text-slate-200 leading-relaxed', text));
            box.appendChild(row);
            const act = el('div', 'flex gap-2 justify-end');
            buttons.forEach(function (b) {
                const x = el('button', 'px-4 py-2 rounded-xl text-sm font-extrabold transition ' + (b.primary ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400' : 'border border-white/15 text-slate-300 hover:bg-white/10'), b.label);
                x.type = 'button';
                x.addEventListener('click', function () { box.remove(); if (b.fn) b.fn(); });
                act.appendChild(x);
            });
            box.appendChild(act);
            document.body.appendChild(box);
        }

        function updateInstallUi() {
            const btn = document.getElementById('pwa-install-sidebar');
            if (btn) btn.style.display = !isStandalone() && (deferredInstall || isIos) ? 'flex' : 'none';
        }
        function dismissInstall() { try { localStorage.setItem(PWA_DISMISS_KEY, String(Date.now())); } catch (e) {} }
        function showInstallBanner() {
            if (isStandalone() || pwaDismissedRecently() || !(deferredInstall || isIos) || document.getElementById('pwa-banner')) return;
            pwaNotice('pwa-banner', 'fa-download', "AgrarGo ilovasini o'rnating: tezroq ochiladi va oflayn ham ishlaydi.", [
                { label: 'Keyinroq', fn: dismissInstall },
                { label: "O'rnatish", primary: true, fn: installApp }
            ]);
        }
        async function installApp() {
            if (sidebar.classList.contains('open')) toggleSidebar();
            if (deferredInstall) {
                const ev = deferredInstall;
                deferredInstall = null;
                try { ev.prompt(); const res = await ev.userChoice; if (res.outcome !== 'accepted') dismissInstall(); } catch (e) {}
                updateInstallUi();
            } else if (isIos) {
                pwaNotice('pwa-ios-help', 'fa-arrow-up-from-bracket', "Safari'da pastdagi «Ulashish» tugmasini bosing, so'ng «Bosh ekranga qo'shish» ni tanlang.", [{ label: 'Tushunarli', primary: true }]);
            } else showToast("Brauzer menyusidan «Ilovani o'rnatish» yoki «Bosh ekranga qo'shish» ni tanlang.", 5000);
        }
        window.addEventListener('beforeinstallprompt', function (e) {
            e.preventDefault(); // brauzerning standart bannerini o'zimiz boshqaramiz
            deferredInstall = e;
            updateInstallUi();
            setTimeout(showInstallBanner, 5000);
        });
        window.addEventListener('appinstalled', function () {
            deferredInstall = null;
            const b = document.getElementById('pwa-banner'); if (b) b.remove();
            updateInstallUi();
            showToast("AgrarGo ilovasi o'rnatildi!", 4000);
        });
        if (isIos && !isStandalone()) setTimeout(showInstallBanner, 8000);
        updateInstallUi();

        // Oflayn indikator
        (function () {
            const pill = el('div', 'fixed top-3 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-amber-500 text-slate-950 text-xs font-extrabold shadow-xl items-center gap-2');
            pill.id = 'offline-pill';
            pill.setAttribute('role', 'status');
            pill.appendChild(el('i', 'fa-solid fa-wifi'));
            pill.appendChild(el('span', '', "Oflayn rejim: ma'lumotlar yangilanmaydi"));
            pill.style.display = 'none';
            document.body.appendChild(pill);
            const sync = function () { pill.style.display = navigator.onLine ? 'none' : 'flex'; };
            window.addEventListener('offline', sync);
            window.addEventListener('online', function () { sync(); showToast('Aloqa tiklandi.', 2500); refreshLiveReviews(true); });
            sync();
        })();

        // Service Worker (faqat https yoki localhost'da ishlaydi)
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
            window.addEventListener('load', function () {
                const hadController = !!navigator.serviceWorker.controller;
                navigator.serviceWorker.register('sw.js').then(function (reg) {
                    reg.addEventListener('updatefound', function () {
                        const sw = reg.installing;
                        if (!sw) return;
                        sw.addEventListener('statechange', function () {
                            if (sw.state === 'installed' && hadController) {
                                pwaNotice('pwa-update', 'fa-rotate', 'AgrarGo yangi versiyasi tayyor. Yangilash uchun sahifani qayta yuklang.', [
                                    { label: 'Keyinroq' }, { label: 'Yangilash', primary: true, fn: function () { location.reload(); } }
                                ]);
                            }
                        });
                    });
                }).catch(function () { /* SW o'rnatilmasa sayt odatdagidek ishlaydi */ });
            });
        }


        // ===== UI/UX: bo'limlarga silliq o'tish, akkordeon, karusel, effektlar =====
        // Silliq skroll: yuqori menyu, sidebar, tarif tugmalari va footer havolalari
        function scrollToSection(sel, fromSidebar) {
            const target = document.querySelector(sel);
            if (!target) return;
            if (fromSidebar && sidebar.classList.contains('open')) toggleSidebar();
            if (rolePage && rolePage.classList.contains('open')) closeRolePage();
            const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
            try { history.replaceState(null, '', sel); } catch (e) {}
            target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
            target.classList.remove('sec-flash');
            void target.offsetWidth; // animatsiyani qayta ishga tushirish
            target.classList.add('sec-flash');
        }
        document.addEventListener('click', function (e) {
            const a = e.target.closest('[data-scroll]');
            if (!a) return;
            e.preventDefault();
            scrollToSection(a.getAttribute('data-scroll'), !!a.closest('#sidebar'));
        });

        // Yuqori menyuda hozirgi bo'lim ajratib ko'rsatiladi
        (function () {
            const links = Array.prototype.slice.call(document.querySelectorAll('.tu-set:first-child .top-link[data-scroll]'));
            if (!links.length || !('IntersectionObserver' in window)) return;
            const map = {};
            links.forEach(function (l) { map[l.getAttribute('data-scroll')] = l; });
            const io = new IntersectionObserver(function (entries) {
                entries.forEach(function (en) {
                    if (!en.isIntersecting) return;
                    links.forEach(function (l) { l.classList.remove('active'); l.removeAttribute('aria-current'); });
                    const l = map['#' + en.target.id];
                    if (l) { l.classList.add('active'); l.setAttribute('aria-current', 'true'); }
                });
            }, { rootMargin: '-35% 0px -55% 0px' });
            Object.keys(map).forEach(function (sel) { const t = document.querySelector(sel); if (t) io.observe(t); });
        })();

        // "Tizim qanday ishlaydi?": rol tablari (klaviatura bilan ham)
        (function () {
            const tabs = Array.prototype.slice.call(document.querySelectorAll('.how-tab'));
            const select = function (tab, focus) {
                tabs.forEach(function (t) {
                    const on = t === tab;
                    t.classList.toggle('active', on);
                    t.setAttribute('aria-selected', String(on));
                    t.tabIndex = on ? 0 : -1;
                    const panel = document.getElementById('how-panel-' + t.dataset.how);
                    if (panel) panel.hidden = !on;
                });
                if (focus) tab.focus();
                if (window.AOS && AOS.refresh) AOS.refresh();
            };
            tabs.forEach(function (t, i) {
                t.addEventListener('click', function () { select(t); });
                t.addEventListener('keydown', function (e) {
                    const k = e.key;
                    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); select(tabs[(i + (k === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true); }
                    else if (k === 'Home') { e.preventDefault(); select(tabs[0], true); }
                    else if (k === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
                });
            });
        })();

        // FAQ akkordeon: bir vaqtda bitta savol ochiq
        (function () {
            const list = document.getElementById('faq-list');
            if (!list) return;
            list.addEventListener('click', function (e) {
                const btn = e.target.closest('.faq-q');
                if (!btn) return;
                const item = btn.closest('.faq-item');
                const open = !item.classList.contains('open');
                list.querySelectorAll('.faq-item.open').forEach(function (it) {
                    it.classList.remove('open');
                    it.querySelector('.faq-q').setAttribute('aria-expanded', 'false');
                });
                if (open) { item.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); }
            });
        })();

        // Hamkorlar karuseli. Haqiqiy hamkor qo'shish: logo — rasm manzili (https:// yoki papka ichida), name va type matni
        const PARTNERS = [
            { name: 'Supermarket tarmog\'i', type: 'Chakana savdo', icon: 'fa-store' },
            { name: 'Logistika kompaniyasi', type: 'Yuk tashish', icon: 'fa-truck-fast' },
            { name: 'Sovutgichli omborlar', type: 'Saqlash va sovutish', icon: 'fa-snowflake' },
            { name: 'Agro-kooperativ', type: 'Fermerlar uyushmasi', icon: 'fa-wheat-awn' },
            { name: "To'lov xizmati", type: 'Xavfsiz to\'lovlar', icon: 'fa-credit-card' },
            { name: 'Sug\'urta kompaniyasi', type: 'Yuk sug\'urtasi', icon: 'fa-umbrella' },
            { name: 'Qadoqlash ishlab chiqaruvchisi', type: 'Qadoq va yorliqlar', icon: 'fa-box-open' },
            { name: 'Mobil aloqa operatori', type: 'Aloqa va SMS', icon: 'fa-tower-cell' }
        ];
        (function () {
            const track = document.getElementById('partners-track');
            if (!track) return;
            const build = function (p, hidden) {
                const card = el('div', 'partner');
                if (hidden) card.setAttribute('aria-hidden', 'true');
                const logo = el('div', 'partner-logo');
                if (p.logo && /^(https:\/\/|partners\/)/.test(p.logo)) {
                    const im = el('img'); im.src = p.logo; im.alt = ''; im.loading = 'lazy';
                    im.addEventListener('error', function () { im.remove(); logo.appendChild(el('i', 'fa-solid ' + p.icon)); });
                    logo.appendChild(im);
                } else logo.appendChild(el('i', 'fa-solid ' + p.icon));
                card.appendChild(logo);
                const txt = el('div', 'min-w-0');
                txt.appendChild(el('b', '', p.name));
                txt.appendChild(el('small', '', p.type));
                card.appendChild(txt);
                return card;
            };
            // Ikki nusxa: -50% siljish uzluksiz (sakrashsiz) takrorlanadi; ikkinchisi ekran o'qigichlardan yashirin
            PARTNERS.forEach(function (p) { track.appendChild(build(p, false)); });
            PARTNERS.forEach(function (p) { track.appendChild(build(p, true)); });
        })();

        // Kartalarda yorug'lik kursor ortidan yuradi (faqat sichqoncha bor qurilmalarda)
        if (window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            let fxRaf = 0;
            document.addEventListener('pointermove', function (e) {
                const card = e.target.closest && e.target.closest('.fx-card, .hover-glow');
                if (!card || fxRaf) return;
                fxRaf = requestAnimationFrame(function () {
                    fxRaf = 0;
                    const r = card.getBoundingClientRect();
                    card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
                    card.style.setProperty('--my', (e.clientY - r.top) + 'px');
                });
            }, { passive: true });

            // 3D logotip: sichqoncha tomon biroz og'adi
            const stage = document.querySelector('.logo-stage');
            const tilt = document.querySelector('.logo-tilt');
            if (stage && tilt) {
                const hero = stage.closest('header');
                hero.addEventListener('pointermove', function (e) {
                    const r = stage.getBoundingClientRect();
                    const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
                    const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
                    tilt.style.transform = `rotateX(${(-dy * 16).toFixed(2)}deg) rotateY(${(dx * 22).toFixed(2)}deg)`;
                }, { passive: true });
                hero.addEventListener('pointerleave', function () { tilt.style.transform = ''; });
            }
        }

        document.body.classList.add('page-ready');


        // ===== Premium UX II =====

        // ----- Rol sahifalari: 10 soniyada almashadigan fon slayderi -----
        // Fayl nomlarida harf registriga e'tibor bering (Driver*.jpg bosh harf bilan)
        const ROLE_BG = {
            FARMER: ['images/farming.jpg', 'images/farming2.jpg', 'images/farming3.jpg', 'images/farming4.jpg', 'images/farming5.jpg', 'images/farming6.jpg'],
            MARKET: ['images/market.jpg', 'images/market2.jpg', 'images/market3.jpg', 'images/market4.jpg', 'images/market5.jpg', 'images/market6.jpg', 'images/market7.jpg'],
            DRIVER: ['images/Driver.jpg', 'images/Driver2.jpg', 'images/Driver3.jpg', 'images/Driver4.jpg', 'images/Driver5.jpg', 'images/Driver6.jpg', 'images/Driver7.jpg', 'images/Driver8.jpg', 'images/Driver9.jpg']
        };
        const ROLE_BG_INTERVAL = 10000;
        const roleBg = { timer: null, role: null, idx: 0, loaded: {} };
        function roleBgPreload(src) {
            return new Promise(function (resolve) {
                if (roleBg.loaded[src] !== undefined) return resolve(roleBg.loaded[src]);
                const im = new Image();
                im.onload = function () { roleBg.loaded[src] = true; resolve(true); };
                im.onerror = function () { roleBg.loaded[src] = false; resolve(false); };
                im.src = src;
            });
        }
        async function roleBgShow(role) {
            const list = ROLE_BG[role] || [];
            // Yuklanmagan (yo'q) rasm o'tkazib yuboriladi
            for (let tries = 0; tries < list.length; tries++) {
                const src = list[roleBg.idx % list.length];
                roleBg.idx++;
                if (!(await roleBgPreload(src))) continue;
                if (roleBg.role !== role) return; // sahifa yopilgan yoki boshqa rolga o'tilgan
                const layers = rolePage.querySelectorAll('.rp-bg-layer');
                const cur = rolePage.querySelector('.rp-bg-layer.on');
                const next = cur === layers[0] ? layers[1] : layers[0];
                next.style.backgroundImage = 'url("' + src + '")';
                next.classList.add('on');
                if (cur) cur.classList.remove('on');
                return;
            }
        }
        function stopRoleBg() { clearInterval(roleBg.timer); roleBg.timer = null; }
        function startRoleBg(role) {
            stopRoleBg();
            roleBg.role = role;
            roleBg.idx = Math.floor(Math.random() * (ROLE_BG[role] || [1]).length);
            rolePage.querySelectorAll('.rp-bg-layer').forEach(function (l) { l.classList.remove('on'); l.style.backgroundImage = ''; });
            roleBgShow(role);
            roleBg.timer = setInterval(function () { if (!document.hidden) roleBgShow(role); }, ROLE_BG_INTERVAL);
        }

        // ----- Skelet yuklanishlar (shisha, pulsatsiyalanuvchi) -----
        const sk = function (cls) { return el('div', ['sk', cls].join(' ')); };
        function skCardRow() {
            const c = el('div', 'sk-card');
            const top = el('div', 'flex items-center gap-4');
            top.appendChild(sk('sk-round w-12 h-12 shrink-0'));
            const lines = el('div', 'flex-1 grid gap-2');
            lines.appendChild(sk('h-4 w-2/3'));
            lines.appendChild(sk('h-3 w-1/3'));
            top.appendChild(lines);
            c.appendChild(top);
            c.appendChild(sk('h-3 w-full'));
            c.appendChild(sk('h-3 w-5/6'));
            const act = el('div', 'flex gap-3 pt-1');
            act.appendChild(sk('h-10 w-32'));
            act.appendChild(sk('h-10 w-24'));
            c.appendChild(act);
            return c;
        }
        function skStats(n) {
            const g = el('div', 'grid grid-cols-2 lg:grid-cols-4 gap-4');
            for (let i = 0; i < (n || 4); i++) {
                const c = el('div', 'sk-card');
                c.appendChild(sk('h-5 w-5'));
                c.appendChild(sk('h-8 w-3/4'));
                c.appendChild(sk('h-3 w-1/2'));
                g.appendChild(c);
            }
            return g;
        }
        function skChartTile(cls) {
            const c = el('div', ['sk-card', cls || ''].join(' '));
            c.appendChild(sk('h-4 w-1/3'));
            const bars = el('div', 'sk-bars h-52');
            [45, 70, 35, 85, 55, 95].forEach(function (h) { const b = sk(''); b.style.height = h + '%'; bars.appendChild(b); });
            c.appendChild(bars);
            return c;
        }
        function chartSkeletonGrid() {
            const g = el('div', 'grid grid-cols-1 lg:grid-cols-3 gap-4');
            g.appendChild(skChartTile('lg:col-span-2'));
            g.appendChild(skChartTile());
            return g;
        }
        function skeleton(kind) {
            const root = el('div', 'space-y-5');
            root.setAttribute('role', 'status');
            root.setAttribute('aria-busy', 'true');
            root.setAttribute('aria-label', T('Yuklanmoqda...'));
            const head = el('div', 'flex items-center justify-between gap-3');
            head.appendChild(sk('h-8 w-56'));
            head.appendChild(sk('h-10 w-28'));
            root.appendChild(head);
            if (kind === 'overview') {
                root.appendChild(skStats(4));
                root.appendChild(chartSkeletonGrid());
                root.appendChild(skCardRow());
            } else if (kind === 'grid') {
                const chips = el('div', 'flex gap-2 flex-wrap');
                for (let i = 0; i < 4; i++) chips.appendChild(sk(i % 2 ? 'sk-round h-9 w-28' : 'sk-round h-9 w-24'));
                root.appendChild(chips);
                const g = el('div', 'fluid-cards-lg');
                for (let i = 0; i < 4; i++) g.appendChild(skCardRow());
                root.appendChild(g);
            } else if (kind === 'table') {
                root.appendChild(skStats(4));
                const t = el('div', 'sk-card');
                for (let i = 0; i < 6; i++) {
                    const r = el('div', 'flex items-center gap-4');
                    r.appendChild(sk('sk-round w-9 h-9 shrink-0'));
                    r.appendChild(sk('h-4 flex-1'));
                    r.appendChild(sk('h-4 w-24 hidden sm:block'));
                    r.appendChild(sk('h-7 w-20'));
                    t.appendChild(r);
                }
                root.appendChild(t);
            } else {
                for (let i = 0; i < 3; i++) root.appendChild(skCardRow());
            }
            return root;
        }
        function skeletonKindFor(text) {
            if (/Ma'lumotlar yuklanmoqda/.test(text)) return 'overview';
            if (/^Yuklanmoqda/.test(text)) return 'table';
            if (/Omborxona|Tayyor mahsulot|Buyurtmalar|Ombor zonalari|Kameralar|Inventarizatsiya|Bo'sh yuklar/.test(text)) return 'grid';
            return 'list';
        }
        function reviewSkeletonCards(n) {
            const out = [];
            for (let i = 0; i < n; i++) {
                const c = el('div', 'sk-card');
                c.setAttribute('aria-hidden', 'true');
                c.appendChild(sk('h-4 w-24'));
                c.appendChild(sk('h-3 w-full'));
                c.appendChild(sk('h-3 w-5/6'));
                c.appendChild(sk('h-3 w-2/3'));
                const who = el('div', 'flex items-center gap-3 pt-3');
                who.appendChild(sk('sk-round w-11 h-11'));
                const l = el('div', 'grid gap-2 flex-1'); l.appendChild(sk('h-3 w-1/2')); l.appendChild(sk('h-3 w-1/3'));
                who.appendChild(l);
                c.appendChild(who);
                out.push(c);
            }
            return out;
        }

        // ----- Xarita belgilari: och yashil SVG pinlar (yuk mashinasi, omborxona, ferma, do'kon) -----
        const MARKER_GLYPHS = {
            warehouse: '<path d="M12 3 2 9v12h20V9L12 3zM8 11h8v2H8v-2zm0 4h8v2H8v-2z"/>',
            farm: '<path d="M12 3 3 9v12h18V9l-9-6zm0 3.2L18 10v9h-3v-5H9v5H6v-9l6-3.8z"/>',
            store: '<path d="M3 9 5 4h14l2 5v2a2.5 2.5 0 0 1-4.5 1.5 2.5 2.5 0 0 1-4.5 0A2.5 2.5 0 0 1 7.5 12.5 2.5 2.5 0 0 1 3 11V9zm2 5.5h14V20H5v-5.5z"/>'
        };
        const MARKER_DEFS = '<defs><linearGradient id="agm-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bbf7d0"/><stop offset="1" stop-color="#34d399"/></linearGradient></defs>';
        function markerHtml(kind) {
            if (kind === 'truck') {
                return '<div class="agm-truck"><span class="agm-pulse"></span><svg viewBox="0 0 48 48" aria-hidden="true">' + MARKER_DEFS
                    + '<circle cx="24" cy="24" r="21" fill="url(#agm-g)" stroke="#ecfdf5" stroke-width="3"/><g transform="translate(11 11) scale(1.1)" fill="#022c22">'
                    + TRUCK_SVG.replace(/^<svg[^>]*>|<\/svg>$/g, '') + '</g></svg></div>';
            }
            return '<div class="agm"><svg viewBox="0 0 48 58" aria-hidden="true">' + MARKER_DEFS
                + '<path d="M24 56S4 37 4 22a20 20 0 0 1 40 0c0 15-20 34-20 34z" fill="url(#agm-g)" stroke="#ecfdf5" stroke-width="2.5" stroke-linejoin="round"/>'
                + '<circle cx="24" cy="22" r="13" fill="rgba(2,44,34,.16)"/><g transform="translate(12 10) scale(1)" fill="#022c22">' + (MARKER_GLYPHS[kind] || MARKER_GLYPHS.store) + '</g></svg></div>';
        }
        function markerIcon(L, kind) {
            return kind === 'truck'
                ? L.divIcon({ className: '', html: markerHtml('truck'), iconSize: [46, 46], iconAnchor: [23, 23] })
                : L.divIcon({ className: '', html: markerHtml(kind), iconSize: [44, 54], iconAnchor: [22, 52], tooltipAnchor: [0, -46] });
        }

        // ----- Suv to'lqini (ripple) -----
        (function () {
            const SEL = 'button.bg-emerald-500, button.bg-amber-400, button.bg-amber-500, button.bg-blue-500, button.bg-sky-500, .cta-big, .cta-ghost, .tour-btn, .auth-submit, .tariff-cta, .cover-btn, .fchip, .how-tab, .mp-chip, button[class*="border-white/15"], button[class*="border-emerald-500/"]';
            document.addEventListener('pointerdown', function (e) {
                if (e.button > 0) return;
                const btn = e.target.closest && e.target.closest(SEL);
                if (!btn || btn.disabled || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
                if (!btn.classList.contains('ripple-host')) {
                    btn.classList.add('ripple-host');
                    if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
                }
                const r = btn.getBoundingClientRect();
                const size = Math.max(r.width, r.height) * 2.2;
                const dot = el('span', 'ripple');
                const solid = /bg-(emerald|amber|blue|sky)-[45]00|cta-big|tour-next|tariff-cta-primary|auth-submit/.test(btn.className);
                dot.style.cssText = 'width:' + size + 'px;height:' + size + 'px;left:' + (e.clientX - r.left - size / 2) + 'px;top:' + (e.clientY - r.top - size / 2) + 'px;background:' + (solid ? 'rgba(255,255,255,.5)' : 'rgba(52,211,153,.35)');
                btn.appendChild(dot);
                dot.addEventListener('animationend', function () { dot.remove(); });
            }, { passive: true });
        })();

        // ----- Muvaffaqiyat animatsiyasi (check) -----
        function showSuccessCheck(title, sub, sound) {
            sfx.play(sound || 'success');
            const old = document.getElementById('success-burst');
            if (old) old.remove();
            const root = el('div');
            root.id = 'success-burst';
            root.setAttribute('role', 'status');
            const card = el('div', 'sb-card');
            card.style.position = 'relative';
            const ns = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(ns, 'svg');
            svg.setAttribute('viewBox', '0 0 120 120');
            svg.setAttribute('class', 'sb-circle');
            svg.setAttribute('aria-hidden', 'true');
            svg.innerHTML = '<defs><linearGradient id="sb-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6ee7b7"/><stop offset="1" stop-color="#059669"/></linearGradient></defs>'
                + '<circle class="fillc" cx="60" cy="60" r="46" fill="url(#sb-g)"/><circle class="ring" cx="60" cy="60" r="52" fill="none" stroke="#a7f3d0" stroke-width="4" stroke-linecap="round" transform="rotate(-90 60 60)"/>'
                + '<path class="tick" d="M38 62l15 15 30-33" fill="none" stroke="#022c22" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>';
            card.appendChild(svg);
            for (let i = 0; i < 10; i++) {
                const a = (i / 10) * Math.PI * 2, d = 70 + (i % 3) * 14;
                const s = el('i', 'sb-spark');
                s.style.left = 'calc(50% - 4px)'; s.style.top = '3.2rem';
                s.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px');
                s.style.setProperty('--dy', Math.round(Math.sin(a) * d) + 'px');
                s.style.animationDelay = (0.55 + (i % 4) * 0.04) + 's';
                card.appendChild(s);
            }
            card.appendChild(el('div', 'sb-title', title));
            if (sub) card.appendChild(el('div', 'sb-sub', sub));
            root.appendChild(card);
            document.body.appendChild(root);
            setTimeout(function () { root.remove(); }, 2200);
        }

        // ===== OYLIK REYTING (TOP-3) — bosh sahifa bloki =====
        const LB_MEDALS = ['🥇', '🥈', '🥉'];
        const LB_KIND = {
            drivers: { unit: 'km', fmt: function (r) { return [formatNumber(Math.round(r.value)), 'km']; } },
            farmers: { unit: 't', fmt: function (r) { return [formatNumber(r.value), T('tonna')]; } },
            markets: { unit: 't', fmt: function (r) { return [formatNumber(r.value), T('tonna') + ' · ' + T('{0} ta zakaz', r.orders)]; } }
        };
        let lbData = null;
        function renderLeaderboard(d) {
            lbData = d;
            ['drivers', 'farmers', 'markets'].forEach(function (k) {
                const ol = document.getElementById('lb-' + k);
                if (!ol) return;
                const rows = d[k] || [];
                if (!rows.length) { ol.replaceChildren(el('li', 'lb-empty', T("Bu oyda hali natija yo'q — birinchi bo'ling!"))); return; }
                ol.replaceChildren.apply(ol, rows.map(function (r, i) {
                    const li = el('li', 'lb-row'); li.classList.add('r' + (i + 1));
                    li.dataset.rank = String(i + 1);
                    li.appendChild(el('span', 'lb-medal', LB_MEDALS[i] || String(i + 1)));
                    const nm = el('div', 'lb-name');
                    nm.appendChild(el('b', '', r.name));
                    if (r.owner) nm.appendChild(el('span', '', r.owner));
                    li.appendChild(nm);
                    const f = LB_KIND[k].fmt(r);
                    const v = el('div', 'lb-val', f[0] + (k === 'drivers' ? ' ' + f[1] : ''));
                    if (k !== 'drivers') v.appendChild(el('small', '', f[1]));
                    li.appendChild(v);
                    return li;
                }));
            });
            const cd = document.getElementById('lb-countdown');
            if (cd) cd.textContent = '⏳ ' + T("Oy yakuniga {0} kun qoldi", d.daysLeft);
            const last = document.getElementById('lb-last');
            if (last) {
                if (d.lastMonth && d.lastMonth.winners.length) {
                    const first = d.lastMonth.winners.filter(function (w) { return w.rank === 1; }).map(function (w) { return '🏆 ' + w.name; }).join(' · ');
                    last.textContent = T("O'tgan oy ({0}) g'oliblari: {1}", d.lastMonth.month, first);
                } else last.textContent = '';
            }
        }
        async function loadLeaderboard() {
            ['drivers', 'farmers', 'markets'].forEach(function (k) {
                const ol = document.getElementById('lb-' + k);
                if (ol && !ol.children.length) ol.replaceChildren(el('li', 'lb-skel'), el('li', 'lb-skel'), el('li', 'lb-skel'));
            });
            try { renderLeaderboard(await apiRequest('GET', '/leaderboard')); }
            catch (e) { ['drivers', 'farmers', 'markets'].forEach(function (k) { const ol = document.getElementById('lb-' + k); if (ol) ol.replaceChildren(el('li', 'lb-empty', T("Reytingni yuklab bo'lmadi."))); }); }
        }

        // «Reytingim»: kabinet sarlavhasidagi belgi (oylik ko'rsatkich) va tafsilot oynasi
        let myRating = null;
        async function updateMyRating() {
            const chip = document.getElementById('my-rating-chip');
            const u = currentUser();
            if (!chip) return null;
            if (!u || ['FARMER', 'DRIVER', 'MARKET'].indexOf(u.role) === -1) { chip.classList.add('hidden'); return null; }
            try { myRating = await authed('GET', '/leaderboard/me'); } catch (e) { return null; }
            chip.classList.remove('hidden');
            document.getElementById('my-rating-val').textContent = formatNumber(myRating.value) + ' ' + (myRating.unit === 'km' ? 'km' : 't');
            return myRating;
        }
        async function openMyRating() {
            const r = await updateMyRating();
            if (!r) return;
            const body = el('div', 'space-y-3');
            const big = el('div', 'text-center');
            big.appendChild(el('div', 'text-4xl font-black text-amber-300', formatNumber(r.value) + ' ' + (r.unit === 'km' ? 'km' : T('tonna'))));
            big.appendChild(el('div', 'text-sm text-slate-300', r.rank ? T("Sizning o'rningiz: {0}-o'rin ({1} ishtirokchidan)", r.rank, r.total) : T("Bu oyda hali natija yo'q")));
            if (r.category === 'MARKET') big.appendChild(el('div', 'text-xs text-slate-400', T('{0} ta zakaz', r.orders)));
            body.appendChild(big);
            body.appendChild(el('p', 'text-xs text-slate-400 text-center', T("Oy yakuniga {0} kun qoldi. TOP-3 ga 1 oylik bepul PRO obuna beriladi.", r.daysLeft)));
            openWhModal(T('Reytingim'), (r.category === 'DRIVER' ? T('TOP Haydovchilar') : r.category === 'FARMER' ? T('TOP Fermerlar') : T('TOP Marketlar')), body);
        }

        /**
         * Yetkazib berish gamification: yashil galochka + g'alaba ovozi, so'ng «+367 km Reytingga qo'shildi!» matni «Reytingim» belgisiga uchib kiradi.
         * rewards: { km, tons } (server javobi). Ovoz sozlamasi o'chiq bo'lsa chalinmaydi.
         */
        function celebrateDelivery(rewards, title, sub) {
            showSuccessCheck(title || T('Yuk topshirildi!'), sub || '', 'victory');
            if (!rewards) return;
            const isDriver = currentUser() && currentUser().role === 'DRIVER';
            const text = isDriver ? '+' + formatNumber(Math.round(rewards.km)) + ' km' : '+' + formatNumber(rewards.tons) + ' t';
            setTimeout(function () {
                const fly = el('div', 'lb-fly', text + ' ' + T('Reytingga qo\'shildi!'));
                fly.id = 'lb-fly';
                document.body.appendChild(fly);
                const chip = document.getElementById('my-rating-chip');
                const target = chip && !chip.classList.contains('hidden') ? chip.getBoundingClientRect() : null;
                const from = fly.getBoundingClientRect();
                const dx = target ? target.left + target.width / 2 - (from.left + from.width / 2) : 0;
                const dy = target ? target.top + target.height / 2 - (from.top + from.height / 2) : -window.innerHeight * 0.45;
                const done = function () {
                    fly.remove();
                    if (chip) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
                    updateMyRating();
                };
                if (fly.animate) {
                    const a = fly.animate([
                        { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0 },
                        { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 1, offset: .25 },
                        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: .55 },
                        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.15)`, opacity: .2 }
                    ], { duration: 1900, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
                    a.onfinish = done;
                } else setTimeout(done, 1900);
            }, 1500);
        }

        // ----- Profil muqovasi (cover banner) -----
        const COVER_ROLES = ['FARMER', 'MARKET'];
        function buildCover(u, editable, slim) {
            const box = el('div', 'cover' + (slim ? ' cover-slim' : '') + (u.coverUrl ? ' has-img' : ''));
            if (u.coverUrl) {
                const im = el('img', 'cover-img');
                im.src = API_URL + u.coverUrl; im.alt = ''; im.loading = 'lazy';
                im.addEventListener('error', function () { im.remove(); box.classList.remove('has-img'); });
                box.appendChild(im);
            } else box.appendChild(el('div', 'cover-pattern'));
            if (editable) {
                const act = el('div', 'cover-actions');
                const input = el('input', 'hidden');
                input.type = 'file'; input.accept = 'image/jpeg,image/png,image/webp';
                input.addEventListener('change', function () { if (input.files[0]) uploadCover(input.files[0]); });
                const up = el('button', 'cover-btn');
                up.type = 'button';
                up.appendChild(el('i', 'fa-solid fa-image'));
                up.appendChild(el('span', '', u.coverUrl ? "Muqovani o'zgartirish" : 'Muqova yuklash'));
                up.addEventListener('click', function () { input.click(); });
                act.append(input, up);
                if (u.coverUrl) {
                    const del = el('button', 'cover-btn');
                    del.type = 'button';
                    del.setAttribute('aria-label', "Muqovani olib tashlash");
                    del.appendChild(el('i', 'fa-solid fa-trash'));
                    del.addEventListener('click', removeCover);
                    act.appendChild(del);
                }
                box.appendChild(act);
            }
            return box;
        }
        async function uploadCover(file) {
            if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return showToast('Faqat JPG, PNG yoki WEBP rasm yuklang.', 4000);
            if (file.size > 4 * 1024 * 1024) return showToast('Muqova hajmi 4 MB dan oshmasligi kerak.', 4000);
            const token = storageGet(TOKEN_KEY);
            if (!token) return handleSessionExpired(reopenDash);
            const fd = new FormData();
            fd.append('file', file);
            let res;
            try { res = await fetch(API_URL + '/profile/cover', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd }); }
            catch (e) { return showToast("Serverga ulanib bo'lmadi. Qayta urinib ko'ring.", 4000); }
            if (res.status === 401) return handleSessionExpired(reopenDash);
            let data = null; try { data = await res.json(); } catch (e) {}
            if (!res.ok) {
                const msg = data && data.message ? (Array.isArray(data.message) ? data.message[0] : data.message) : "Muqovani yuklab bo'lmadi.";
                return showToast(res.status === 413 ? 'Muqova hajmi 4 MB dan oshmasligi kerak.' : msg, 4500);
            }
            saveUser(data);
            showToast('Muqova yangilandi.');
            renderDashProfile();
        }
        async function removeCover() {
            try { saveUser(await authed('DELETE', '/profile/cover')); showToast('Muqova olib tashlandi.'); renderDashProfile(); }
            catch (err) { if (err.status !== 401) showToast(err.messages[0], 4000); }
        }
        // Profil kartasi: muqova + ustiga chiqib turuvchi avatar (faqat fermer va market)
        function buildAvatarCard(u) {
            const row = buildAvatarRow(u);
            if (COVER_ROLES.indexOf(u.role) === -1) return row;
            const wrap = el('div', 'glass rounded-3xl border border-white/10 overflow-hidden');
            wrap.appendChild(buildCover(u, true, false));
            row.className = 'px-6 pb-6 pt-0 flex flex-col sm:flex-row items-center sm:items-end gap-6';
            const av = row.firstChild;
            av.className += ' -mt-14 sm:-mt-16 relative z-[1] ring-4 ring-slate-950';
            wrap.appendChild(row);
            const note = el('p', 'px-6 pb-4 text-[11px] text-slate-500', 'Muqova: JPG, PNG yoki WEBP, 4 MB gacha. Tavsiya: keng (3:1) rasm.');
            wrap.appendChild(note);
            return wrap;
        }

        // ----- Katalog: kategoriya pufakchalari va suriluvchi shkalalar -----
        const marketRanges = { price: null, quantity: null };
        const FILTER_CATS = [['', 'Hammasi', 'fa-border-all'], ['Sabzavot', 'Sabzavot', 'fa-carrot'], ['Meva', 'Meva', 'fa-apple-whole'], ['Poliz', 'Poliz', 'fa-leaf'], ['Don', 'Don', 'fa-wheat-awn'], ['Boshqa', 'Boshqa', 'fa-box']];
        const niceStep = function (range) {
            const raw = Math.max(range / 200, 1);
            const p = Math.pow(10, Math.floor(Math.log10(raw)));
            const m = raw / p;
            return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
        };
        // cfg: { label, fmt(v), onChange(lo|undefined, hi|undefined) }
        function buildRangeSlider(cfg) {
            const wrap = el('div', 'rs-wrap');
            const head = el('div', 'rs-head');
            head.appendChild(el('span', '', cfg.label));
            const val = el('span', 'rs-val', '—');
            head.appendChild(val);
            wrap.appendChild(head);
            const rs = el('div', 'rs');
            rs.classList.add('disabled');
            rs.appendChild(el('div', 'rs-track'));
            const fill = el('div', 'rs-fill');
            rs.appendChild(fill);
            const lo = el('input'), hi = el('input');
            [lo, hi].forEach(function (i, k) { i.type = 'range'; i.setAttribute('aria-label', cfg.label + (k ? ' (maks.)' : ' (min.)')); rs.appendChild(i); });
            wrap.appendChild(rs);
            let bmin = 0, bmax = 0, timer = null;
            const paint = function () {
                const a = Number(lo.value), b = Number(hi.value), span = (bmax - bmin) || 1;
                fill.style.left = ((a - bmin) / span * 100) + '%';
                fill.style.width = ((b - a) / span * 100) + '%';
                val.textContent = cfg.fmt(a) + ' — ' + cfg.fmt(b);
                lo.style.zIndex = a > bmax - span * 0.12 ? 5 : 3; // chetda ikkala tutqich ustma-ust tushsa ham ushlab olinadi
            };
            const emit = function () {
                clearTimeout(timer);
                timer = setTimeout(function () {
                    const a = Number(lo.value), b = Number(hi.value);
                    cfg.onChange(a <= bmin ? undefined : a, b >= bmax ? undefined : b);
                }, 280);
            };
            lo.addEventListener('input', function () { if (Number(lo.value) > Number(hi.value)) lo.value = hi.value; paint(); emit(); });
            hi.addEventListener('input', function () { if (Number(hi.value) < Number(lo.value)) hi.value = lo.value; paint(); emit(); });
            return {
                node: wrap,
                // Chegaralar API'dan keladi (filtrdan mustaqil); tanlangan qiymat chegaraga moslanadi
                setBounds: function (min, max, curLo, curHi) {
                    min = Math.floor(Number(min)); max = Math.ceil(Number(max));
                    const usable = isFinite(min) && isFinite(max) && max > min;
                    rs.classList.toggle('disabled', !usable);
                    if (!usable) { val.textContent = isFinite(min) && min === max ? cfg.fmt(min) : '—'; return; }
                    bmin = min; bmax = max;
                    const step = niceStep(max - min);
                    [lo, hi].forEach(function (i) { i.min = min; i.max = max; i.step = step; });
                    lo.value = curLo === undefined ? min : Math.min(Math.max(curLo, min), max);
                    hi.value = curHi === undefined ? max : Math.min(Math.max(curHi, min), max);
                    paint();
                },
                reset: function () { if (bmax > bmin) { lo.value = bmin; hi.value = bmax; paint(); } }
            };
        }
        const priceSlider = buildRangeSlider({ label: "Narx (so'm / kg)", fmt: function (v) { return formatNumber(v); }, onChange: function (a, b) { marketState.minPrice = a; marketState.maxPrice = b; marketState.page = 1; loadMarket(); } });
        const qtySlider = buildRangeSlider({ label: 'Mavjud miqdor (kg)', fmt: function (v) { return formatNumber(v); }, onChange: function (a, b) { marketState.minQty = a; marketState.maxQty = b; marketState.page = 1; loadMarket(); } });
        let marketFiltersBuilt = false;
        function buildMarketFilters() {
            if (marketFiltersBuilt) return;
            marketFiltersBuilt = true;
            const cats = document.getElementById('market-cat-chips');
            FILTER_CATS.forEach(function (c) {
                const b = el('button', 'fchip');
                b.type = 'button';
                b.dataset.cat = c[0];
                b.setAttribute('aria-pressed', 'false');
                b.appendChild(el('i', 'fa-solid ' + c[2]));
                b.appendChild(el('span', '', c[1]));
                b.addEventListener('click', function () { setMarketCategory(c[0], true); });
                cats.appendChild(b);
            });
            const sl = document.getElementById('market-sliders');
            sl.append(priceSlider.node, qtySlider.node);
            document.getElementById('filters-toggle').addEventListener('click', function () {
                const f = document.getElementById('market-filters');
                const collapsed = f.classList.toggle('filters-collapsed');
                document.getElementById('filters-toggle').setAttribute('aria-expanded', String(!collapsed));
            });
            if (window.innerWidth <= 640) document.getElementById('market-filters').classList.add('filters-collapsed');
            document.getElementById('filters-reset').addEventListener('click', clearMarketFilters);
        }
        function marketActiveFilterCount() {
            return ['q', 'category', 'region'].filter(function (k) { return marketState[k]; }).length
                + (marketState.minPrice !== undefined || marketState.maxPrice !== undefined ? 1 : 0)
                + (marketState.minQty !== undefined || marketState.maxQty !== undefined ? 1 : 0);
        }
        function syncMarketFilterUi() {
            buildMarketFilters();
            document.querySelectorAll('#market-cat-chips .fchip').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.cat === (marketState.category || ''))); });
            const n = marketActiveFilterCount();
            const badge = document.getElementById('filters-count');
            badge.textContent = String(n);
            badge.style.display = n ? 'inline-flex' : 'none';
            document.getElementById('filters-reset').style.display = n ? '' : 'none';
        }
        function applyMarketRanges(ranges) {
            if (!ranges) return;
            const changed = JSON.stringify(ranges) !== JSON.stringify(marketRanges);
            if (!changed) return;
            marketRanges.price = ranges.price; marketRanges.quantity = ranges.quantity;
            priceSlider.setBounds(ranges.price.min, ranges.price.max, marketState.minPrice, marketState.maxPrice);
            qtySlider.setBounds(ranges.quantity.min, ranges.quantity.max, marketState.minQty, marketState.maxQty);
        }
        buildMarketFilters();

        loadMarket(); // filtr yordamchilari (priceSlider...) e'lon qilingandan keyin
        // ===== Custom Dropdown: barcha <select> avtomatik shu komponentga o'tadi =====
        // Asl <select> DOM'da qoladi (yashirin): mavjud kod `.value`, `.options`, `change`, `form.reset()` bilan ishlashda davom etadi.
        // Select'ga `data-native` qo'shilsa brauzerning standart menyusi saqlanadi.
        const DS = { open: null, uid: 0 };
        const DS_CHEV = '<svg class="ds-chev" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7.5l5 5 5-5"/></svg>';
        const DS_TICK = '<svg class="ds-tick" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg>';
        const DS_SIZING = /^(sm:|md:|lg:|xl:)?!?(w-|min-w-|max-w-|flex-|grow|shrink)/;
        const DS_VALUE = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
        const DS_INDEX = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');

        function dsEnhance(select) {
            if (select.__ds || select.hasAttribute('data-native') || select.multiple || select.size > 1 || !select.parentNode) return;
            const id = ++DS.uid;
            const classes = select.className.split(/\s+/).filter(Boolean);
            const wrap = el('div', ['ds'].concat(classes.filter(function (c) { return DS_SIZING.test(c); })).join(' '));
            const trig = el('button', ['ds-trigger'].concat(classes.filter(function (c) { return !DS_SIZING.test(c); })).join(' '));
            trig.type = 'button';
            trig.id = 'ds-t' + id;
            trig.setAttribute('role', 'combobox');
            trig.setAttribute('aria-haspopup', 'listbox');
            trig.setAttribute('aria-expanded', 'false');
            trig.setAttribute('aria-controls', 'ds-l' + id);
            const lab = el('span', 'ds-label');
            trig.appendChild(lab);
            trig.insertAdjacentHTML('beforeend', DS_CHEV);
            select.parentNode.insertBefore(wrap, select);
            wrap.appendChild(select);
            wrap.appendChild(trig);
            select.className = 'ds-native';
            select.tabIndex = -1;
            select.setAttribute('aria-hidden', 'true');

            let pop = null, items = [], active = -1, typed = '', typedAt = 0;

            const sync = function () {
                const o = select.options[select.selectedIndex];
                lab.textContent = o ? o.textContent.trim() || ' ' : ' ';
                trig.classList.toggle('ds-empty', !o || o.value === '');
                trig.disabled = select.disabled;
                wrap.classList.toggle('ds-hidden', select.hidden);
                const al = select.getAttribute('aria-label');
                if (al) trig.setAttribute('aria-label', al);
            };
            const place = function () {
                if (!pop) return;
                if (!trig.isConnected) return api.close();
                const r = trig.getBoundingClientRect();
                const vh = window.innerHeight, below = vh - r.bottom - 12, above = r.top - 12;
                pop.style.maxHeight = '18rem';
                const h = Math.min(pop.scrollHeight, 288);
                const up = below < Math.min(h, 200) && above > below;
                pop.classList.toggle('up', up);
                pop.style.maxHeight = Math.max(120, Math.min(288, up ? above : below)) + 'px';
                const w = Math.max(r.width, 180);
                pop.style.width = w + 'px';
                pop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
                if (up) { pop.style.top = 'auto'; pop.style.bottom = (vh - r.top + 6) + 'px'; }
                else { pop.style.bottom = 'auto'; pop.style.top = (r.bottom + 6) + 'px'; }
            };
            const setActive = function (i, scroll) {
                if (active >= 0 && items[active]) items[active].node.classList.remove('act');
                active = i;
                if (i < 0 || !items[i]) return trig.removeAttribute('aria-activedescendant');
                items[i].node.classList.add('act');
                trig.setAttribute('aria-activedescendant', items[i].node.id);
                if (scroll) items[i].node.scrollIntoView({ block: 'nearest' });
            };
            const move = function (from, step) {
                for (let i = from + step; i >= 0 && i < items.length; i += step) if (!items[i].opt.disabled) return i;
                return from;
            };
            const choose = function (opt) {
                if (opt.disabled) return;
                const changed = select.selectedIndex !== opt.index;
                select.selectedIndex = opt.index;
                api.close(true);
                if (changed) {
                    select.dispatchEvent(new Event('input', { bubbles: true }));
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                }
            };
            const render = function () {
                pop.replaceChildren();
                items = [];
                const addOpt = function (opt) {
                    const n = el('div', ['ds-opt', opt.value === '' ? 'ds-ph' : ''].join(' '));
                    n.id = 'ds-o' + id + '-' + items.length;
                    n.setAttribute('role', 'option');
                    n.setAttribute('aria-selected', String(opt.selected));
                    if (opt.disabled) n.setAttribute('aria-disabled', 'true');
                    n.appendChild(el('span', 'ds-opt-text', opt.textContent.trim()));
                    if (opt.selected) n.insertAdjacentHTML('beforeend', DS_TICK);
                    const idx = items.length;
                    n.addEventListener('click', function () { choose(opt); });
                    n.addEventListener('pointermove', function () { if (active !== idx && !opt.disabled) setActive(idx, false); });
                    items.push({ opt: opt, node: n });
                    pop.appendChild(n);
                };
                Array.prototype.forEach.call(select.children, function (c) {
                    if (c.tagName === 'OPTGROUP') {
                        const g = el('div', 'ds-group', c.label);
                        g.setAttribute('role', 'presentation');
                        pop.appendChild(g);
                        Array.prototype.forEach.call(c.children, addOpt);
                    } else if (c.tagName === 'OPTION') addOpt(c);
                });
                setActive(items.findIndex(function (it) { return it.opt.selected; }), true);
            };

            const api = {
                trig: trig, sync: sync, place: place,
                get pop() { return pop; },
                open: function () {
                    if (trig.disabled || pop) return;
                    if (DS.open) DS.open.close();
                    pop = el('div', 'ds-pop');
                    pop.id = 'ds-l' + id;
                    pop.setAttribute('role', 'listbox');
                    const al = trig.getAttribute('aria-label');
                    if (al) pop.setAttribute('aria-label', al);
                    pop.addEventListener('pointerdown', function (e) { e.preventDefault(); }); // fokus trigger'da qoladi
                    document.body.appendChild(pop);
                    render();
                    trig.setAttribute('aria-expanded', 'true');
                    DS.open = api;
                    place();
                    if (active >= 0) items[active].node.scrollIntoView({ block: 'nearest' });
                },
                close: function (refocus) {
                    if (!pop) return;
                    pop.remove();
                    pop = null; items = []; active = -1;
                    trig.setAttribute('aria-expanded', 'false');
                    trig.removeAttribute('aria-activedescendant');
                    if (DS.open === api) DS.open = null;
                    if (refocus) trig.focus();
                }
            };
            select.__ds = api;

            trig.addEventListener('click', function () { if (pop) api.close(); else api.open(); });
            trig.addEventListener('keydown', function (e) {
                const k = e.key;
                if (!pop) {
                    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Enter' || k === ' ') { e.preventDefault(); api.open(); }
                    return;
                }
                if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); return api.close(true); } // modal/kabinet yopilmasin
                if (k === 'Tab') return api.close();
                if (k === 'ArrowDown') setActive(move(active < 0 ? -1 : active, 1), true);
                else if (k === 'ArrowUp') setActive(move(active < 0 ? items.length : active, -1), true);
                else if (k === 'Home') setActive(move(-1, 1), true);
                else if (k === 'End') setActive(move(items.length, -1), true);
                else if (k === 'PageDown') setActive(move(Math.min(items.length - 1, active + 7), 1) , true);
                else if (k === 'PageUp') setActive(move(Math.max(0, active - 7), -1), true);
                else if (k === 'Enter' || k === ' ') { if (active >= 0) choose(items[active].opt); }
                else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { // harf bo'yicha qidirish
                    const now = Date.now();
                    typed = (now - typedAt > 600 ? '' : typed) + k.toLowerCase();
                    typedAt = now;
                    const from = typed.length === 1 ? active + 1 : active;
                    for (let n = 0; n < items.length; n++) {
                        const i = (from + n + items.length) % items.length;
                        if (!items[i].opt.disabled && items[i].opt.textContent.trim().toLowerCase().indexOf(typed) === 0) { setActive(i, true); break; }
                    }
                    return;
                } else return;
                e.preventDefault();
            });

            // Dasturiy o'zgarishlar (select.value = ..., selectedIndex = ..., focus()) ham ko'rinishga yetib boradi
            Object.defineProperty(select, 'value', { configurable: true, get: function () { return DS_VALUE.get.call(this); }, set: function (v) { DS_VALUE.set.call(this, v); sync(); } });
            Object.defineProperty(select, 'selectedIndex', { configurable: true, get: function () { return DS_INDEX.get.call(this); }, set: function (v) { DS_INDEX.set.call(this, v); sync(); } });
            select.focus = function (o) { trig.focus(o); };
            if (select.id) document.querySelectorAll('label[for="' + select.id + '"]').forEach(function (l) { l.addEventListener('click', function () { trig.focus(); }); });
            select.addEventListener('change', sync);
            new MutationObserver(function () { sync(); if (pop) { render(); place(); } })
                .observe(select, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'aria-label'] });
            sync();
        }

        document.addEventListener('pointerdown', function (e) {
            const o = DS.open;
            if (o && !o.pop.contains(e.target) && !o.trig.contains(e.target)) o.close();
        }, true);
        window.addEventListener('scroll', function (e) { if (DS.open && !DS.open.pop.contains(e.target)) DS.open.place(); }, true);
        window.addEventListener('resize', function () { if (DS.open) DS.open.place(); });
        document.addEventListener('reset', function (e) {
            setTimeout(function () { e.target.querySelectorAll && e.target.querySelectorAll('select.ds-native').forEach(function (s) { if (s.__ds) s.__ds.sync(); }); }, 0);
        }, true);
        new MutationObserver(function (recs) {
            recs.forEach(function (r) {
                r.addedNodes.forEach(function (n) {
                    if (n.nodeType !== 1) return;
                    if (n.tagName === 'SELECT') dsEnhance(n);
                    else if (n.querySelectorAll) n.querySelectorAll('select').forEach(dsEnhance);
                });
            });
        }).observe(document.body, { childList: true, subtree: true });
        document.querySelectorAll('select').forEach(dsEnhance);

        // ===== Fayl yuklab olish (PDF / XLSX): tokenli so'rov -> blob =====
        // Hujjat (BOL/TTN/chek) PDF'lari saytda tanlangan tilda shakllanadi: ?lang=uz|ru|en
        function withDocLang(path) {
            if (!/^\/(orders|documents)\//.test(path)) return path;
            let l = 'uz'; try { l = localStorage.getItem('agrargo_lang') || 'uz'; } catch (e) {}
            if (l !== 'uz' && l !== 'ru' && l !== 'en') l = 'uz';
            return path + (path.indexOf('?') < 0 ? '?' : '&') + 'lang=' + l;
        }
        async function downloadFile(path, fallbackName, btn) {
            const token = storageGet(TOKEN_KEY);
            if (!token) return handleSessionExpired(reopenDash);
            if (btn) btn.disabled = true;
            try {
                let res;
                try { res = await fetch(API_URL + withDocLang(path), { headers: { Authorization: 'Bearer ' + token } }); }
                catch (e) { throw { status: 0, message: "Serverga ulanib bo'lmadi. Internet aloqasini tekshiring." }; }
                if (res.status === 401) return handleSessionExpired(reopenDash);
                if (!res.ok) {
                    let msg = res.status === 404 ? 'Hujjat topilmadi (to\'lov hali boshlanmagan bo\'lishi mumkin).' : "Faylni yuklab bo'lmadi.";
                    try { const j = await res.json(); if (j && j.message) msg = [].concat(j.message)[0]; } catch (e) {}
                    throw { status: res.status, message: msg };
                }
                const blob = await res.blob();
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = fallbackName;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
                showToast('Fayl yuklab olindi', 2800, 'success');
            } catch (err) {
                showToast(err.message || "Faylni yuklab bo'lmadi.", 4800, 'error');
            } finally {
                if (btn) btn.disabled = false;
            }
        }
        // PDF ni brauzerning yangi oynasida ochadi (token bilan olinadi); oyna bloklangan bo'lsa yuklab olinadi
        async function openPdf(path, fallbackName, btn) {
            const token = storageGet(TOKEN_KEY);
            if (!token) return handleSessionExpired(reopenDash);
            const win = window.open('', '_blank'); // bosish paytidayoq ochiladi (popup bloklanmasligi uchun)
            if (btn) btn.disabled = true;
            try {
                let res;
                try { res = await fetch(API_URL + withDocLang(path), { headers: { Authorization: 'Bearer ' + token } }); }
                catch (e) { throw { message: "Serverga ulanib bo'lmadi. Internet aloqasini tekshiring." }; }
                if (res.status === 401) { if (win) win.close(); return handleSessionExpired(reopenDash); }
                if (!res.ok) {
                    let msg = res.status === 403 ? "Bu hujjatga kirish huquqingiz yo'q." : res.status === 404 ? 'Hujjat topilmadi.' : "Hujjatni ochib bo'lmadi.";
                    try { const j = await res.json(); if (j && j.message) msg = [].concat(j.message)[0]; } catch (e) {}
                    throw { message: msg };
                }
                const blob = new Blob([await res.blob()], { type: 'application/pdf' });
                const url = URL.createObjectURL(blob);
                if (win) { win.location.href = url; } else {
                    const a = document.createElement('a'); a.href = url; a.download = fallbackName; document.body.appendChild(a); a.click(); a.remove();
                }
                setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
            } catch (err) {
                if (win) win.close();
                showToast(err.message || "Hujjatni ochib bo'lmadi.", 4800, 'error');
            } finally { if (btn) btn.disabled = false; }
        }
        /** «BOL / Hisob-faktura PDF»: brauzerda ochish va yuklab olish (id — yuk yoki buyurtma identifikatori) */
        function bolButtons(id) {
            const code = id.slice(0, 8).toUpperCase();
            const wrap = el('div', 'flex flex-1 min-w-[12rem] gap-1.5');
            wrap.dataset.bol = id;
            const open = el('button', 'flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border transition disabled:opacity-50 border-amber-500/40 text-amber-300 hover:bg-amber-500/10');
            open.type = 'button'; open.dataset.bolOpen = '1';
            open.appendChild(el('i', 'fa-solid fa-file-invoice'));
            open.appendChild(el('span', '', 'BOL / Hisob-faktura PDF'));
            open.addEventListener('click', function () { openPdf('/orders/' + id + '/bol.pdf', 'BOL-' + code + '.pdf', open); });
            const dl = el('button', 'px-3 rounded-xl border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 transition disabled:opacity-50');
            dl.type = 'button'; dl.dataset.bolDownload = '1'; dl.title = T('Yuklab olish'); dl.setAttribute('aria-label', T('Yuklab olish'));
            dl.appendChild(el('i', 'fa-solid fa-download'));
            dl.addEventListener('click', function () { downloadFile('/orders/' + id + '/bol.pdf?download=1', 'BOL-' + code + '.pdf', dl); });
            wrap.appendChild(open); wrap.appendChild(dl);
            return wrap;
        }
        function docButton(icon, label, cls, path, name) {
            const b = el('button', ['flex-1 min-w-[8.5rem] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold border transition disabled:opacity-50', cls].join(' '));
            b.type = 'button';
            b.appendChild(el('i', ['fa-solid', icon].join(' ')));
            b.appendChild(el('span', '', label));
            b.addEventListener('click', function () { downloadFile(path, name, b); });
            return b;
        }
        // TTN va chek tugmalari (yuk kartochkasi uchun)
        function buildDocActions(s) {
            const row = el('div', 'flex flex-wrap gap-2 pt-1 border-t border-white/10');
            const code = s.id.slice(0, 8).toUpperCase();
            row.appendChild(bolButtons(s.id));
            row.appendChild(docButton('fa-file-pdf', 'TTN yuklab olish (PDF)', 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10', '/documents/ttn/' + s.id, 'TTN-' + code + '.pdf'));
            if (s.paymentStatus) row.appendChild(docButton('fa-receipt', 'Chek (PDF)', 'border-sky-500/40 text-sky-300 hover:bg-sky-500/10', '/documents/receipt/' + s.id, 'Chek-' + code + '.pdf'));
            return row;
        }
        const XLSX_NAME = function (kind, suffix) { return 'AgrarGo-' + kind + '-' + suffix + '.xlsx'; };
        function excelButton(path, name) {
            const b = actionBtn('fa-file-excel', "Excel'ga yuklash (.xlsx)", false, function () { downloadFile(path, name, b); });
            b.classList.add('!border-emerald-500/40', '!text-emerald-300');
            return b;
        }
        // Market: oy tanlab hisobot yuklash
        function marketReportBar() {
            const wrap = el('div', 'flex flex-wrap items-end gap-3 glass rounded-2xl border border-white/10 p-4');
            const sel = el('select', 'auth-input');
            sel.id = 'rep-month';
            sel.setAttribute('aria-label', 'Hisobot davri');
            const now = new Date();
            for (let i = 0; i < 12; i++) {
                const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
                const v = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
                const o = el('option', '', v); o.value = v; sel.appendChild(o);
            }
            const all = el('option', '', 'Barcha vaqt'); all.value = 'all'; sel.appendChild(all);
            const f = el('div', 'min-w-[11rem]');
            f.appendChild(el('label', 'block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5', 'Hisobot davri'));
            f.lastChild.htmlFor = 'rep-month';
            f.appendChild(sel);
            wrap.appendChild(f);
            const btn = excelButton('/reports/market.xlsx', 'AgrarGo-market.xlsx');
            btn.addEventListener('click', function (e) { e.stopImmediatePropagation(); downloadFile('/reports/market.xlsx?month=' + encodeURIComponent(sel.value), XLSX_NAME('market', sel.value), btn); }, true);
            wrap.appendChild(btn);
            wrap.appendChild(el('p', 'text-xs text-slate-400 basis-full', "Fayl: xulosa, bronlar, to'lovlar (Kafolatli to'lov holati bilan) va ombor buyurtmalari."));
            return wrap;
        }

        // ===== PWA oflayn so'rovlar navbati (IndexedDB) =====
        // Internet yo'q (dalada) bo'lsa fermer/haydovchi amallari qotmasdan mahalliy saqlanadi va aloqa tiklangach serverga yuboriladi.
        const OQ_ROUTES = [
            ['POST', /^\/products$/, "E'lon yaratish"], ['PUT', /^\/products\/[\w-]+$/, "E'lonni tahrirlash"], ['DELETE', /^\/products\/[\w-]+$/, "E'lonni o'chirish"],
            ['PATCH', /^\/bookings\/[\w-]+\/(approve|reject)$/, 'Bronga javob'],
            ['POST', /^\/shipments\/[\w-]+\/(accept|release)$/, 'Yuk amali'], ['PATCH', /^\/shipments\/[\w-]+\/advance$/, 'Yuk holati'],
            ['POST', /^\/shipments\/[\w-]+\/location$/, 'GPS nuqtasi'], ['POST', /^\/warehouse\/items$/, 'Omborga yuk e\'loni']
        ];
        const OQ_MAX_GPS = 200;
        const oq = { db: null, busy: false, count: 0 };
        function oqRoute(method, path) {
            return OQ_ROUTES.find(function (r) { return r[0] === method && r[1].test(path); }) || null;
        }
        function oqDb() {
            if (oq.db) return Promise.resolve(oq.db);
            return new Promise(function (resolve) {
                if (!window.indexedDB) return resolve(null);
                let rq;
                try { rq = indexedDB.open('agrargo-offline', 1); } catch (e) { return resolve(null); }
                rq.onupgradeneeded = function () { rq.result.createObjectStore('queue', { keyPath: 'id', autoIncrement: true }); };
                rq.onsuccess = function () { oq.db = rq.result; resolve(oq.db); };
                rq.onerror = rq.onblocked = function () { resolve(null); };
            });
        }
        function oqTx(mode, fn) {
            return oqDb().then(function (db) {
                if (!db) return null;
                return new Promise(function (resolve) {
                    let out;
                    const tx = db.transaction('queue', mode);
                    const st = tx.objectStore('queue');
                    out = fn(st);
                    tx.oncomplete = function () { resolve(out && 'result' in out ? out.result : out); };
                    tx.onerror = tx.onabort = function () { resolve(null); };
                });
            });
        }
        const oqAll = function () { return oqTx('readonly', function (s) { return s.getAll(); }).then(function (r) { return r || []; }); };
        const oqDel = function (id) { return oqTx('readwrite', function (s) { return s.delete(id); }); };
        function oqRefresh() {
            return oqAll().then(function (items) {
                const u = currentUser();
                oq.count = items.filter(function (i) { return u && i.userId === u.id; }).length;
                oqPill();
                return items;
            });
        }
        function oqPill(state) {
            let p = document.getElementById('oq-pill');
            if (!p) {
                p = el('div', 'oq-pill');
                p.id = 'oq-pill';
                p.setAttribute('role', 'status');
                document.body.appendChild(p);
            }
            const offline = navigator.onLine === false;
            p.classList.toggle('sync', state === 'sync');
            if (state === 'sync') { p.replaceChildren(el('i', 'fa-solid fa-rotate fa-spin'), el('span', '', 'Sinxronlanmoqda...')); p.classList.add('show'); return; }
            if (!offline && !oq.count) { p.classList.remove('show'); return; }
            const parts = [el('i', ['fa-solid', offline ? 'fa-wifi' : 'fa-cloud-arrow-up'].join(' '))];
            parts.push(el('span', '', offline ? T('Oflayn rejim') : T('Yuborilmoqda')));
            if (oq.count) parts.push(el('span', 'opacity-80', T('· {0} ta amal kutmoqda', oq.count)));
            p.replaceChildren.apply(p, parts);
            p.classList.add('show');
        }
        // apiRequest tarmoq xatosida chaqiradi: amalni saqlab, marker qaytaradi (yo'q bo'lsa null)
        async function oqEnqueue(method, path, payload) {
            const route = oqRoute(method, path), u = currentUser();
            if (!route || !u) return null;
            const gps = /\/location$/.test(path);
            if (gps) {
                const items = await oqAll();
                const mine = items.filter(function (i) { return /\/location$/.test(i.path) && i.userId === u.id; });
                if (mine.length >= OQ_MAX_GPS) await oqDel(mine[0].id); // GPS: eng eskilari tashlab yuboriladi
            }
            const ok = await oqTx('readwrite', function (s) { return s.add({ method: method, path: path, payload: payload === undefined ? null : payload, userId: u.id, label: route[2], createdAt: Date.now(), gps: gps }); });
            if (ok === null) return null;
            await oqRefresh();
            if (!gps) showToast(T("Oflayn saqlandi: «{0}». Internet tiklanganda avtomatik yuboriladi.", route[2]), 4800, 'warning');
            try { navigator.serviceWorker.ready.then(function (r) { if (r.sync) r.sync.register('agrargo-flush'); }); } catch (e) {}
            return { __queued: true };
        }
        async function oqFlush() {
            if (oq.busy || navigator.onLine === false) return;
            const token = storageGet(TOKEN_KEY), u = currentUser();
            if (!token || !u) return;
            oq.busy = true;
            let synced = 0, dropped = 0;
            try {
                const items = (await oqAll()).filter(function (i) { return i.userId === u.id; }).sort(function (a, b) { return a.id - b.id; });
                if (!items.length) return;
                oqPill('sync');
                for (const it of items) {
                    try {
                        await apiRequest(it.method, it.path, it.payload === null ? undefined : it.payload, token, { noQueue: true });
                        await oqDel(it.id);
                        if (!it.gps) synced++;
                    } catch (err) {
                        if (err.status === 0 || err.status >= 500 || err.status === 401 || err.status === 429) break; // keyinroq qayta uriniladi
                        await oqDel(it.id); // 4xx: ma'lumot eskirgan (masalan, bron allaqachon hal qilingan)
                        if (!it.gps) dropped++;
                    }
                }
            } finally {
                oq.busy = false;
                await oqRefresh();
            }
            if (synced) {
                showToast("Oflayn saqlangan ma'lumotlar server bilan sinxronlashtirildi", 4200, 'success');
                sfx.play('sync');
                if (dashboardView.classList.contains('open')) selectDashTab(dashTab);
                if (typeof loadMarket === 'function') loadMarket();
            }
            if (dropped) showToast(T("{0} ta oflayn amal bajarilmadi (ma'lumot allaqachon o'zgargan).", dropped), 5200, 'warning');
        }
        window.addEventListener('online', function () { showToast('Internet aloqasi tiklandi', 2600, 'info'); oqPill(); oqFlush(); });
        window.addEventListener('offline', function () { showToast("Internet uzildi. Amallar oflayn saqlanadi va keyin yuboriladi.", 4200, 'warning'); oqPill(); });
        if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'flush-queue') oqFlush(); });
        setInterval(function () { if (oq.count) oqFlush(); }, 30000);
        setTimeout(function () { oqRefresh().then(function () { if (oq.count) oqFlush(); }); }, 2500);

        // ----- Tovush sozlamasi (profil) -----
        function buildSoundCard() {
            const card = el('div', 'glass rounded-3xl border border-white/10 p-6 flex flex-wrap items-center justify-between gap-4');
            const l = el('div', 'space-y-1 min-w-0');
            l.appendChild(el('h4', 'font-extrabold text-white flex items-center gap-2', ''));
            l.firstChild.appendChild(el('i', 'fa-solid fa-music text-emerald-400'));
            l.firstChild.appendChild(el('span', '', 'Tovush effektlari'));
            l.appendChild(el('p', 'text-sm text-slate-400', "Muhim amallar (bron, narx, obuna to'lovi) bajarilganda qisqa signal chalinadi."));
            card.appendChild(l);
            const r = el('div', 'flex items-center gap-3');
            const test = el('button', 'px-4 py-2 rounded-xl border border-white/15 text-slate-300 text-sm font-bold hover:border-emerald-500/50 hover:text-emerald-400 transition', 'Tinglab ko\'rish');
            test.type = 'button';
            test.addEventListener('click', function () { const was = sfx.on; sfx.on = true; sfx.play('success'); sfx.on = was; if (!was) showToast("Tovush hozir o'chirilgan", 2400, 'info'); });
            r.appendChild(test);
            const sw = el('button', 'w-12 h-12 rounded-2xl border border-emerald-500/40 text-emerald-300 text-lg hover:bg-emerald-500/10 transition');
            sw.type = 'button';
            sw.dataset.sfxToggle = '1';
            sw.appendChild(el('i', 'fa-solid fa-volume-high'));
            syncSoundToggle(sw);
            sw.addEventListener('click', function () { sfx.set(!sfx.on); });
            r.appendChild(sw);
            card.appendChild(r);
            return card;
        }

        document.querySelectorAll('[data-sfx-toggle]').forEach(syncSoundToggle);
        // ===== Davlat raqami maskasi: faqat KATTA lotin harflari va raqamlar (01A777AA yoki 70777AAA) =====
        const PLATE_RE = /^\d{2}(?:[A-Z]\d{3}[A-Z]{2}|\d{3}[A-Z]{3})$/;
        function maskPlate(raw) {
            const chars = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
            let out = '';
            for (let i = 0; i < chars.length && out.length < 8; i++) {
                const ch = chars[i], isDigit = ch >= '0' && ch <= '9', pos = out.length;
                let ok;
                if (pos < 2) ok = isDigit;
                else if (pos === 2) ok = true; // harf (01A777AA) yoki raqam (70777AAA)
                else if (/[A-Z]/.test(out[2])) ok = pos <= 5 ? isDigit : !isDigit; // 01A 777 AA
                else ok = pos <= 4 ? isDigit : !isDigit; // 70 777 AAA
                if (ok) out += ch;
            }
            return out;
        }
        function bindPlateMask(input) {
            if (!input || input.__plate) return;
            input.__plate = true;
            input.maxLength = 8;
            input.placeholder = '01A777AA';
            input.autocomplete = 'off';
            input.spellcheck = false;
            input.setAttribute('autocapitalize', 'characters');
            input.setAttribute('aria-describedby', 'plate-hint');
            input.title = '01A777AA yoki 70777AAA';
            const apply = function () {
                const v = maskPlate(input.value);
                if (v !== input.value) { input.value = v; try { input.setSelectionRange(v.length, v.length); } catch (e) {} }
            };
            input.addEventListener('input', apply);
            input.addEventListener('paste', function (e) {
                e.preventDefault();
                const t = (e.clipboardData || window.clipboardData).getData('text');
                const a = input.selectionStart || 0, b = input.selectionEnd || 0;
                input.value = maskPlate(input.value.slice(0, a) + t + input.value.slice(b));
                input.dispatchEvent(new Event('input', { bubbles: true }));
            });
            apply();
        }
        bindPlateMask(document.getElementById('drv-plateNumber'));

        // ===== Ishonchlilik statusi, badjlar =====
        const BADGE_META = {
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
        const TIER_LABEL = { master: 'Master', pro: 'Pro', legendary: 'Legendary' };
        const TRUST_STATUS = { NEW: ['🟢', 'Yangi'], REGULAR: ['🔵', 'Doimiy'], VETERAN: ['👑', 'Qadrdon'] };
        const TRUST_RANK = { LEGENDARY: 'Legendary Pro', MASTER: 'Master Pro', ROOKIE: 'Rookie' };
        const BADGE_ICON = { verified_pro: '🆔', speedy: '⚡', safe_hauler: '🛡', rookie: '🥉', master_driver: '🥈', legendary_pro: '🥇', night_rider: '🌙', reefer_expert: '❄️', eco_return: '🔄', top_rated: '🌟', long_distance: '🛣', eld_master: '📋', friendly: '🤝', emergency: '🚀', vip_champion: '🏛', quality_guarantee: '🌾', big_harvest: '🚜', honest_farmer: '🏅', fast_loader: '⚡', escrow_master: '💰', bulk_buyer: '🛒', reliable_partner: '🤝' };

        let trustMe = null;
        async function loadTrustMe() {
            try { trustMe = await authed('GET', '/trust/me'); } catch (err) { /* ko'rsatilmaydi */ }
            return trustMe;
        }
        function statusChip(status) {
            const m = TRUST_STATUS[status] || TRUST_STATUS.NEW;
            const c = el('span', ['tr-chip', status].join(' '));
            c.appendChild(el('span', '', m[0]));
            c.appendChild(el('span', '', m[1]));
            return c;
        }
        function verifiedMark() {
            const v = el('span', 'tr-check');
            v.title = T('Tasdiqlangan');
            v.appendChild(el('i', 'fa-solid fa-check'));
            return v;
        }
        // Haydovchi kartochkasi uchun ommaviy ishonch qatori: status, top-3 badj, daraja va ochilgan badjlar soni
        function trustLine(t) {
            const row = el('div', 'flex flex-wrap items-center gap-2 pt-1.5');
            if (!t) return row;
            row.appendChild(statusChip(t.status));
            (t.topBadges || []).forEach(function (id) {
                const b = el('span', 'tr-mini', BADGE_ICON[id] || '🏅');
                b.title = T((BADGE_META[id] || [id])[0]);
                row.appendChild(b);
            });
            const rank = T(t.rank ? TRUST_RANK[t.rank] : 'Yangi haydovchi');
            row.appendChild(el('span', 'text-[11px] font-bold text-slate-300', T('{0} • {1}/{2} badjlar ochilgan', rank, t.unlocked, t.total)));
            return row;
        }
        function decorateDriverBox(box, t) {
            if (!t) return box;
            const who = box.firstChild;
            const name = who.children[1];
            if (t.verified && name) { name.classList.remove('truncate'); name.appendChild(verifiedMark()); }
            who.appendChild(trustLine(t));
            return box;
        }
        function trustText(t) {
            if (!t) return '';
            return ' · ' + (t.verified ? '✔ ' : '') + TRUST_STATUS[t.status][0] + ' ' + T(TRUST_STATUS[t.status][1]) + ' · ' + T('{0} • {1}/{2} badjlar ochilgan', T(t.rank ? TRUST_RANK[t.rank] : 'Yangi haydovchi'), t.unlocked, t.total);
        }

        function badgeCard(b, fresh) {
            const meta = BADGE_META[b.id] || [b.id, ''];
            const c = el('article', ['bdg', b.tier, b.unlocked ? 'unlocked' : 'locked', fresh ? 'fresh' : ''].join(' '));
            c.appendChild(el('span', 'bdg-tier', TIER_LABEL[b.tier]));
            c.appendChild(el('div', 'bdg-ico', BADGE_ICON[b.id] || '🏅'));
            c.appendChild(el('h4', '', meta[0]));
            c.appendChild(el('p', '', meta[1]));
            const bar = el('div', 'bdg-bar');
            const fill = el('i');
            fill.style.width = '0%';
            bar.appendChild(fill);
            c.appendChild(bar);
            const big = b.target >= 1000;
            c.appendChild(el('div', 'bdg-cnt', b.unlocked ? T('Ochildi ✓') : formatNumber(Math.min(b.current, b.target)) + ' / ' + formatNumber(b.target) + (big && b.id === 'long_distance' ? ' km' : '')));
            requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.width = Math.round((b.unlocked ? 1 : b.progress) * 100) + '%'; }); });
            return c;
        }

        function trustRing(t) {
            const C = 2 * Math.PI * 52;
            const wrap = el('div', 'tr-ring');
            wrap.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="trk" cx="60" cy="60" r="52" fill="none" stroke-width="9"/><circle class="val" cx="60" cy="60" r="52" fill="none" stroke-width="9" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/></svg>';
            const mid = el('div', 'mid');
            mid.appendChild(el('div', 'text-3xl font-black text-white', t.unlocked + '/' + t.total));
            mid.appendChild(el('div', 'text-[10px] font-bold uppercase tracking-wider text-slate-400', 'badjlar'));
            wrap.appendChild(mid);
            requestAnimationFrame(function () { requestAnimationFrame(function () { wrap.querySelector('.val').setAttribute('stroke-dashoffset', (C * (1 - (t.total ? t.unlocked / t.total : 0))).toFixed(1)); }); });
            return wrap;
        }

        async function renderDashBadges(user) {
            const rid = ++dashRenderId;
            dashContent.replaceChildren(dashMessage('fa-spinner fa-spin', 'Badjlar yuklanmoqda...'));
            const t = await loadTrustMe();
            if (rid !== dashRenderId) return;
            if (!t) return dashContent.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', "Ma'lumotni yuklab bo'lmadi.", function () { renderDashBadges(user); }));
            const isDriver = user.role === 'DRIVER';
            const nodes = [sectionTitle(isDriver ? 'Mening Darajalarim va Mukofotlarim' : 'Ishonchlilik badjlari', isDriver ? "Shartlarni bajaring: qulflangan badjlar yaltirab ochiladi." : "Bitimlar, reyting va tasdiqlash asosida badjlar ochiladi.")];
            const head = el('div', 'glass rounded-3xl border border-white/10 p-6 flex flex-wrap items-center gap-6');
            head.appendChild(trustRing(t));
            const info = el('div', 'min-w-0 flex-1 basis-60 space-y-2');
            const l1 = el('div', 'flex flex-wrap items-center gap-2');
            l1.appendChild(statusChip(t.status));
            if (t.verified) { const v = el('span', ['tr-chip', 'NEW'].join(' ')); v.appendChild(el('i', 'fa-solid fa-circle-check')); v.appendChild(el('span', '', 'Tasdiqlangan')); l1.appendChild(v); }
            info.appendChild(l1);
            if (isDriver) info.appendChild(el('div', 'text-2xl font-black text-white', t.rank ? TRUST_RANK[t.rank] : 'Yangi haydovchi'));
            const stats = [];
            stats.push(T('Bitimlar: {0}', t.deals));
            if (t.rating.count) stats.push(T('Reyting: {0} ({1} baho)', t.rating.avg.toFixed(2), t.rating.count));
            stats.push(T("Akkaunt yoshi: {0} kun", t.ageDays));
            info.appendChild(el('div', 'text-sm text-slate-300', stats.join(' · ')));
            if (user.role === 'MARKET' && typeof t.depositPaidCount === 'number') { const dp = el('div', 'text-sm font-bold text-emerald-300', '✔ ' + T("Bo'nak to'lagan: {0} marta", t.depositPaidCount)); dp.setAttribute('data-deposit-paid', String(t.depositPaidCount)); info.appendChild(dp); }
            const hint = t.status === 'NEW' ? "Doimiy bo'lish: 30 kundan keyin, tasdiqlangan va 5 ta muvaffaqiyatli bitim." : t.status === 'REGULAR' ? "Qadrdon bo'lish: 180 kundan keyin, 30+ bitim va 4.8+ reyting." : "Siz eng yuqori ishonch darajasidasiz.";
            info.appendChild(el('div', 'text-xs text-slate-400', hint));
            head.appendChild(info);
            nodes.push(head);
            if (isDriver && !t.verified) {
                const cta = el('div', 'rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 flex flex-wrap items-center justify-between gap-3');
                cta.appendChild(el('span', 'text-sm font-semibold text-amber-200', "Hujjatlarni tasdiqlang: «Tasdiqlangan Haydovchi» badji va ishonch ortadi."));
                cta.appendChild(actionBtn('fa-id-card-clip', 'Shaxsni tasdiqlash', true, function () { selectDashTab('verify'); }));
                nodes.push(cta);
            }
            // Yangi ochilgan badjlar: oxirgi ko'rilgandan keyin
            const seenKey = 'agrargo_badges_seen_' + user.id;
            let seen = [];
            try { seen = JSON.parse(storageGet(seenKey)) || []; } catch (e) {}
            const fresh = t.badges.filter(function (b) { return b.unlocked && seen.indexOf(b.id) === -1; });
            const sorted = t.badges.slice().sort(function (a, b) { return (b.unlocked - a.unlocked) || (b.weight - a.weight); });
            const grid = el('div', 'bdg-grid');
            sorted.forEach(function (b) { grid.appendChild(badgeCard(b, seen.length && fresh.indexOf(b) !== -1)); });
            nodes.push(grid);
            storageSet(seenKey, JSON.stringify(t.badges.filter(function (b) { return b.unlocked; }).map(function (b) { return b.id; })));
            dashContent.replaceChildren.apply(dashContent, nodes);
            if (seen.length && fresh.length) { showToast(T('Yangi badj ochildi: {0}', T(BADGE_META[fresh[0].id][0])), 4200, 'success'); sfx.play('subscription'); }
        }

        // ===== Baholash (yetkazilgan yukdan keyin) =====
        let ratingsMine = [];
        const rateModal = document.getElementById('rate-modal');
        const rateForm = document.getElementById('rate-form');
        const rateAlert = document.getElementById('rate-alert');
        const rateState = { shipment: null, target: null, stars: 0 };
        const TARGET_LABEL = { DRIVER: 'Haydovchi', FARMER: 'Fermer', MARKET: 'Market' };
        function ratedOf(shipmentId, target) {
            return ratingsMine.find(function (r) { return r.shipmentId === shipmentId && r.targetRole === target; }) || null;
        }
        function paintStars() {
            document.querySelectorAll('#rate-stars .rate-star').forEach(function (b, i) { b.classList.toggle('on', i < rateState.stars); b.setAttribute('aria-checked', String(i + 1 === rateState.stars)); });
        }
        (function () {
            const box = document.getElementById('rate-stars');
            for (let i = 1; i <= 5; i++) {
                const b = el('button', 'rate-star');
                b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', i + ' ★');
                b.appendChild(el('i', 'fa-solid fa-star'));
                b.addEventListener('click', function () { rateState.stars = i; paintStars(); sfx.play('tick'); });
                box.appendChild(b);
            }
        })();
        function openRateModal(shipment, target) {
            rateState.shipment = shipment; rateState.target = target; rateState.stars = 0;
            hideAuthAlert(rateAlert);
            rateForm.reset();
            paintStars();
            document.getElementById('rate-sub').textContent = T('{0}ni baholang: {1}', T(TARGET_LABEL[target]), shipment.cargoName);
            document.getElementById('rate-tags').classList.toggle('hidden', target !== 'DRIVER');
            rateModal.classList.add('open');
            syncScrollLock();
        }
        function closeRateModal() { rateModal.classList.remove('open'); syncScrollLock(); }
        rateForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            hideAuthAlert(rateAlert);
            if (!rateState.stars) return showAuthAlert(['Yulduzchalar orqali baho bering.'], 'error', rateAlert);
            const payload = { shipmentId: rateState.shipment.id, targetRole: rateState.target, stars: rateState.stars };
            if (rateState.target === 'DRIVER') { payload.friendly = document.getElementById('rate-friendly').checked; payload.damaged = document.getElementById('rate-damaged').checked; }
            const c = document.getElementById('rate-comment').value.trim();
            if (c) payload.comment = c;
            setLoading(rateForm, true);
            try {
                await authed('POST', '/ratings', payload);
                ratingsMine.push({ shipmentId: payload.shipmentId, targetRole: payload.targetRole, stars: payload.stars });
                closeRateModal();
                showToast('Baho yuborildi. Rahmat!', 3000, 'success');
                sfx.play('success');
                if (dashTab === 'shipments' || dashTab === 'myloads') selectDashTab(dashTab);
            } catch (err) {
                if (err.status !== 401) showAuthAlert(err.messages, 'error', rateAlert);
            } finally { setLoading(rateForm, false); }
        });
        // Yetkazilgan yuk kartochkasi uchun "Baho berish" qatori
        function buildRateActions(s, viewer) {
            const targets = viewer === 'driver-own' ? ['FARMER', 'MARKET'] : viewer === 'farmer' ? ['DRIVER', 'MARKET'] : ['DRIVER', 'FARMER'];
            const row = el('div', 'flex flex-wrap items-center gap-2 pt-1');
            targets.forEach(function (tg) {
                if (tg === 'DRIVER' && !s.driver) return;
                const done = ratedOf(s.id, tg);
                const b = el('button', ['px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold border transition', done ? 'border-amber-400/40 text-amber-300 cursor-default' : 'border-amber-400/50 text-amber-300 hover:bg-amber-400/10'].join(' '));
                b.type = 'button';
                b.appendChild(el('i', 'fa-solid fa-star mr-1.5'));
                b.appendChild(el('span', '', done ? T('{0}: {1} ★', T(TARGET_LABEL[tg]), done.stars) : T('{0}ni baholash', T(TARGET_LABEL[tg]))));
                if (done) b.disabled = true; else b.addEventListener('click', function () { openRateModal(s, tg); });
                row.appendChild(b);
            });
            return row;
        }

        // ===== Administrator: KYC arizalari =====
        async function viewKycDoc(userId, type) {
            const token = storageGet(TOKEN_KEY);
            try {
                const res = await fetch(API_URL + '/kyc/' + userId + '/documents/' + type, { headers: { Authorization: 'Bearer ' + token } });
                if (!res.ok) return showToast('Hujjat topilmadi.', 3200, 'error');
                window.open(URL.createObjectURL(await res.blob()), '_blank', 'noopener');
            } catch (e) { showToast("Serverga ulanib bo'lmadi.", 3600, 'error'); }
        }
        async function renderAdmKyc(user) {
            const list = await admLoad(user, '', '/kyc/pending', null, function () { renderAdmKyc(user); });
            if (!list) return;
            const again = function () { renderAdmKyc(user); };
            const nodes = [admHead('KYC arizalari', again)];
            nodes.push(el('p', 'text-sm text-slate-400', "Haydovchilar yuborgan hujjatlar. Tasdiqlansa «Tasdiqlangan haydovchi» badji ochiladi."));
            nodes.push(admTable([
                ['Haydovchi', function (u) { return admName(u.fullName, u.phone + (u.plateNumber ? ' · ' + u.plateNumber : '')); }],
                ['Hujjatlar', function (u) {
                    const w = el('div', 'flex flex-wrap gap-1.5');
                    KYC_STEPS.filter(function (s) { return (u.docs || []).indexOf(s[0]) >= 0; }).forEach(function (s) { w.appendChild(admBtn(s[1], s[2], function () { viewKycDoc(u.id, s[0]); }, 'ok')); });
                    return w;
                }],
                ['Yuborilgan', function (u) { return admDate(u.createdAt); }],
                ['Amallar', function (u) {
                    return admActions([
                        admBtn('fa-circle-check', 'Tasdiqlash', async function () { try { await authed('POST', '/kyc/' + u.id + '/approve'); showToast('Tasdiqlandi', 2400, 'success'); again(); } catch (e) { showToast(e.messages[0], 4000, 'error'); } }, 'ok'),
                        admBtn('fa-circle-xmark', 'Rad etish', function () {
                            openWhForm({ title: 'Rad etish sababi', sub: u.fullName, icon: 'fa-circle-xmark', submit: 'Rad etish',
                                fields: [{ name: 'reason', label: 'Sabab', type: 'text', required: true }],
                                onSubmit: function (v) { return authed('POST', '/kyc/' + u.id + '/reject', { reason: v.reason }); }, done: 'Ariza rad etildi.' });
                        }, 'danger')
                    ]);
                }]
            ], list, "Tekshirishni kutayotgan arizalar yo'q."));
            dashContent.replaceChildren.apply(dashContent, nodes);
        }
        function admVerifyButton(u) {
            if (u.role !== 'FARMER' && u.role !== 'MARKET') return null;
            const on = u.isVerified;
            return admBtn(on ? 'fa-user-slash' : 'fa-user-check', on ? 'Tasdiqni bekor qilish' : 'Tasdiqlash', async function () {
                try { await authed('POST', '/kyc/' + u.id + (on ? '/revoke' : '/approve')); showToast(on ? 'Tasdiq bekor qilindi' : 'Tasdiqlandi', 2400, 'success'); selectDashTab(dashTab); }
                catch (e) { showToast(e.messages[0], 4000, 'error'); }
            }, on ? 'danger' : 'ok');
        }

        // ===== To'lov tarkibi: fermer ulushi / haydovchi ulushi / xizmat haqi / jami =====
        // src: API'dan kelgan tarkib ({productPrice, deliveryFee, serviceFee, totalPrice, distanceKm, ...}) yoki haydovchi uchun {deliveryFee, distanceKm}
        function bdNorm(src) {
            if (!src) return null;
            const n = function (v) { return v === undefined || v === null ? null : Number(v); };
            const bd = {
                product: src.deliveryPayer === 'FARMER' && src.farmerNet !== undefined ? n(src.farmerNet) : n(src.productPrice), farmerPays: src.deliveryPayer === 'FARMER', delivery: n(src.deliveryFee) || 0, service: n(src.serviceFee) || 0, distance: n(src.distanceKm) || 0,
                warehouse: n(src.warehouseFee) || 0, estimated: !!src.estimated, driverOnly: src.productPrice === undefined
            };
            bd.total = n(src.totalPrice) !== null ? n(src.totalPrice) : (bd.product || 0) + bd.delivery + bd.service;
            bd.legacy = !bd.driverOnly && bd.delivery === 0 && bd.service === 0; // to'lov tarkibi joriy qilinishidan oldingi yozuv
            return bd;
        }
        const bdMoney = function (v) { return T("{0} so'm", formatNumber(Math.round(v))); };
        function bdTip(bd, role) {
            if (bd.driverOnly || role === 'DRIVER') return T("Yo'l haqi: {0}", bdMoney(bd.delivery)) + (bd.distance ? ' · ' + T('{0} km', formatNumber(bd.distance)) : '');
            return [T('Fermer ulushi: {0}', bdMoney(bd.product)), T('Haydovchi ulushi: {0}', bdMoney(bd.delivery)), T('Xizmat haqi: {0}', bdMoney(bd.service)), T('Jami: {0}', bdMoney(bd.total))].join('\n');
        }
        function bdChip(kind, icon, text, big, tip, est) {
            const c = el('span', ['bd-chip', kind, big ? 'big' : '', est ? 'est' : ''].join(' '));
            c.title = tip;
            c.appendChild(el('span', '', icon));
            c.appendChild(el('span', '', text));
            return c;
        }
        // Jadval va kartochkalar uchun ixcham teglar (rolga mos): fermer — o'z ulushi; haydovchi — yo'l haqi va masofa; market/admin — jami va taqsimot
        function bdChips(src, role, onDetail) {
            const bd = bdNorm(src);
            const box = el('div', 'bd-chips');
            if (!bd) return box;
            const tip = bdTip(bd, role), est = bd.estimated;
            if (bd.driverOnly || role === 'DRIVER') {
                if (bd.delivery > 0) {
                    box.appendChild(bdChip('drv', '🚚', T("Yo'l haqi: {0}", bdMoney(bd.delivery)), true, tip, est));
                    if (bd.distance) box.appendChild(bdChip('tot', '📏', T('{0} km', formatNumber(bd.distance)), false, tip));
                } else box.appendChild(bdChip('tot', '🚚', T('Belgilanmagan'), false, tip));
            } else if (role === 'FARMER') {
                box.appendChild(bdChip('farm', '🌾', T('Sizga: {0}', bdMoney(bd.product - bd.warehouse)), true, tip, est));
                if (!bd.legacy) box.appendChild(bdChip('tot', '💳', T('Jami: {0}', bdMoney(bd.total)), false, tip, est));
            } else if (bd.legacy) {
                box.appendChild(bdChip('tot', '💳', T('Jami: {0}', bdMoney(bd.total)), true, tip, est));
            } else {
                box.appendChild(bdChip('tot', '💳', T('Jami: {0}', bdMoney(bd.total)), true, tip, est));
                box.appendChild(bdChip('farm', '🌾', bdMoney(bd.product), false, tip, est));
                box.appendChild(bdChip('drv', '🚚', bdMoney(bd.delivery), false, tip, est));
                box.appendChild(bdChip('svc', '🧾', bdMoney(bd.service), false, tip, est));
            }
            if (onDetail) {
                const l = el('button', 'bd-link', "Tafsilot");
                l.type = 'button';
                l.addEventListener('click', function (e) { e.stopPropagation(); onDetail(); });
                box.appendChild(l);
            }
            return box;
        }
        // To'liq taqsimot bloki (glassmorphism). ctx: { quantityKg, pricePerKg }
        function bdCard(src, role, ctx) {
            const bd = bdNorm(src);
            const card = el('div', 'bd-card');
            if (!bd) return card;
            const head = el('div', 'flex items-center justify-between gap-2');
            head.appendChild(el('div', 'text-xs font-extrabold uppercase tracking-wider text-slate-300', "To'lov tarkibi"));
            if (bd.estimated) head.appendChild(el('span', 'bd-chip svc est', T('Taxminiy')));
            card.appendChild(head);
            const driverView = bd.driverOnly || role === 'DRIVER';
            const row = function (cls, icon, title, sub, value, valueCls) {
                const r = el('div', ['bd-row', cls].join(' '));
                r.appendChild(el('span', 'ic', icon));
                const mid = el('div', 'min-w-0 flex-1');
                mid.appendChild(el('div', 'text-sm font-bold text-white', title));
                if (sub) mid.appendChild(el('div', 'text-xs text-slate-400 break-words', sub));
                r.appendChild(mid);
                r.appendChild(el('div', ['text-sm sm:text-base font-black text-right whitespace-nowrap', valueCls].join(' '), value));
                return r;
            };
            const withQ = function (r) { if (src && src.formula) { const b = formulaButton(src.formula); b.classList.add('ml-2'); r.querySelector('div.min-w-0').firstChild.after(b); } return r; };
            if (driverView) {
                card.appendChild(withQ(row('hi-drv', '🚚', T('Haydovchi ulushi'), (bd.distance ? T("Yo'l haqi · {0} km", formatNumber(bd.distance)) : T("Yo'l haqi")), bd.delivery > 0 ? bdMoney(bd.delivery) : T('Belgilanmagan'), 'text-sky-300')));
                return card;
            }
            if (!bd.legacy) {
                const bar = el('div', 'bd-bar');
                [['farm', bd.product], ['drv', bd.delivery], ['svc', bd.service]].forEach(function (s) { const i = el('i', s[0]); i.style.width = '0%'; i.dataset.w = String(bd.total ? (s[1] / bd.total) * 100 : 0); bar.appendChild(i); });
                requestAnimationFrame(function () { requestAnimationFrame(function () { bar.querySelectorAll('i').forEach(function (i) { i.style.width = i.dataset.w + '%'; }); }); });
                card.appendChild(bar);
            }
            const calc = ctx && ctx.quantityKg ? T('{0} kg × {1}', formatNumber(ctx.quantityKg), bdMoney(Number(ctx.pricePerKg))) : '';
            card.appendChild(row(role === 'FARMER' ? 'hi' : '', '🌾', T('Fermer ulushi'), (T('Mahsulot') + (calc ? ' · ' + calc : '')), bdMoney(bd.product), 'text-emerald-300'));
            if (!bd.legacy) {
                card.appendChild(withQ(row('', '🚚', T('Haydovchi ulushi'), (bd.distance ? T("Yo'l haqi · {0} km", formatNumber(bd.distance)) : T("Yo'l haqi")) + (bd.farmerPays ? ' · ' + T("fermer hisobidan") : ''), bdMoney(bd.delivery), 'text-sky-300')));
                card.appendChild(row('', '🧾', T('Platforma xizmat haqi'), bd.warehouse > 0 ? T("Shu jumladan omborxona haqi: {0}", bdMoney(bd.warehouse)) : '', bdMoney(bd.service), 'text-amber-300'));
            }
            const tot = el('div', 'bd-total');
            tot.appendChild(el('span', 'text-sm font-extrabold text-white flex items-center gap-2', ''));
            tot.firstChild.appendChild(el('span', '', '💳'));
            tot.firstChild.appendChild(el('span', '', role === 'FARMER' ? 'Market to\'lagan jami' : 'Jami'));
            tot.appendChild(el('span', 'text-xl sm:text-2xl font-black text-white', bdMoney(bd.total)));
            card.appendChild(tot);
            return card;
        }

        // Tafsilot oynasi (chek): o = { title, sub, src, role, ctx, status, shipmentId, events, id }
        const bdModal = document.getElementById('bd-modal');
        function openBdModal(o) {
            const role = o.role || (currentUser() || {}).role;
            document.getElementById('bd-title').textContent = o.title;
            document.getElementById('bd-sub').textContent = o.sub || '';
            const body = document.getElementById('bd-body');
            const nodes = [];
            if (o.status || o.id) {
                const meta = el('div', 'flex flex-wrap items-center justify-between gap-2');
                if (o.status && PAYMENT_STATUS[o.status]) meta.appendChild(paymentPill(o.status, true));
                if (o.id) meta.appendChild(el('span', 'text-[11px] font-bold text-slate-500', '№ ' + String(o.id).slice(0, 8).toUpperCase()));
                nodes.push(meta);
            }
            nodes.push(bdCard(o.src, role, o.ctx));
            if (o.events && o.events.length) {
                const ev = el('div', 'space-y-1.5');
                ev.appendChild(el('div', 'text-xs font-extrabold uppercase tracking-wider text-slate-400', 'Tranzaksiya tarixi'));
                o.events.slice().reverse().forEach(function (e) {
                    const r = el('div', 'flex items-start gap-2 text-xs text-slate-300');
                    r.appendChild(el('i', 'fa-solid fa-circle text-[6px] text-emerald-400 mt-1.5'));
                    r.appendChild(el('span', 'min-w-0 break-words', formatDateTime(e.createdAt) + ' — ' + (PAYMENT_STATUS[e.status] ? T(PAYMENT_STATUS[e.status].short) : e.status) + (e.note ? ': ' + e.note : '')));
                    ev.appendChild(r);
                });
                nodes.push(ev);
            }
            if (o.shipmentId) {
                const code = o.shipmentId.slice(0, 8).toUpperCase();
                const docs = el('div', 'flex flex-wrap gap-2 pt-1');
                docs.appendChild(bolButtons(o.shipmentId));
                if (role !== 'DISPATCHER') {
                docs.appendChild(docButton('fa-file-pdf', 'TTN yuklab olish (PDF)', 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10', '/documents/ttn/' + o.shipmentId, 'TTN-' + code + '.pdf'));
                docs.appendChild(docButton('fa-receipt', 'Chek (PDF)', 'border-sky-500/40 text-sky-300 hover:bg-sky-500/10', '/documents/receipt/' + o.shipmentId, 'Chek-' + code + '.pdf'));
                }
                nodes.push(docs);
            }
            body.replaceChildren.apply(body, nodes);
            bdModal.classList.add('open');
            syncScrollLock();
        }
        function closeBdModal() { bdModal.classList.remove('open'); syncScrollLock(); }
        // Yuk va to'lov obyektlaridan chek ochuvchilar
        function openPaymentDetail(p, viewerRole) {
            openBdModal({ title: p.order.productName, sub: p.order.category + ' · ' + T('{0} kg × {1}', formatNumber(p.order.quantityKg), bdMoney(Number(p.order.pricePerKg))), src: p.breakdown, role: viewerRole, ctx: { quantityKg: p.order.quantityKg, pricePerKg: p.order.pricePerKg }, status: p.status, id: p.id, events: p.events, shipmentId: p.shipmentId });
        }
        function openShipmentPrice(s, viewerRole) {
            openBdModal({ title: s.cargoName, sub: s.origin.region + ' → ' + s.destination.region + ' · ' + formatNumber(s.weightKg) + ' kg', src: s.price, role: viewerRole, ctx: null, status: s.paymentStatus, id: s.id, shipmentId: s.status === 'CANCELLED' ? null : s.id });
        }

        // ===== "Nima uchun bu narx?" — yo'l haqi formulasi popover'i =====
        let fpPop = null;
        function closeFormulaPopover() { if (fpPop) { fpPop.remove(); fpPop = null; } }
        document.addEventListener('click', function (e) { if (fpPop && !fpPop.contains(e.target) && !e.target.closest('.fp-q')) closeFormulaPopover(); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeFormulaPopover(); });
        window.addEventListener('scroll', function () { closeFormulaPopover(); }, true);
        function openFormulaPopover(anchor, f) {
            if (!f) return;
            const same = fpPop && fpPop.dataset.for === anchor.dataset.fid;
            closeFormulaPopover();
            if (same) return;
            const pop = el('div', 'fp-pop');
            pop.setAttribute('role', 'dialog');
            pop.dataset.for = anchor.dataset.fid || '';
            const head = el('div', 'flex items-center justify-between gap-2 mb-2');
            head.appendChild(el('div', 'text-sm font-extrabold text-white', 'Nima uchun bu narx?'));
            const x = el('button', 'text-slate-400 hover:text-white text-sm', '✕');
            x.type = 'button';
            x.setAttribute('aria-label', T('Yopish'));
            x.addEventListener('click', closeFormulaPopover);
            head.appendChild(x);
            pop.appendChild(head);
            const line = function (label, sub, value) {
                const r = el('div', 'fp-row');
                const l = el('div', 'min-w-0 text-sm text-slate-200 font-semibold', label);
                if (sub) l.appendChild(el('small', '', sub));
                r.appendChild(l);
                r.appendChild(el('div', 'text-sm font-extrabold text-white whitespace-nowrap', value));
                return r;
            };
            pop.appendChild(line(T('Baza tarifi'), '', bdMoney(f.base)));
            pop.appendChild(line(T('Masofa ({0} km)', formatNumber(f.distanceKm)), T('{0} km × {1}', formatNumber(f.distanceKm), bdMoney(f.perKm)), bdMoney(f.distanceCost)));
            pop.appendChild(line(T("Og'irlik ({0} t)", String(Math.round(f.weightTons * 100) / 100)), T('{0} t × {1} km × {2}', String(Math.round(f.weightTons * 100) / 100), formatNumber(f.distanceKm), bdMoney(f.perTonKm)), bdMoney(f.weightCost)));
            if (f.adjustment) pop.appendChild(line(T('Yaxlitlash / tarif tuzatishi'), '', (f.adjustment > 0 ? '+' : '−') + bdMoney(Math.abs(f.adjustment))));
            const tot = el('div', 'fp-total');
            tot.appendChild(el('span', '', '= ' + T('Jami')));
            tot.appendChild(el('span', '', bdMoney(f.total)));
            pop.appendChild(tot);
            if (typeof pbCalculator === 'function') pop.appendChild(pbCalculator(f)); // yoqilg'i va yuk turi bo'yicha tavsiya etilgan narx oralig'i
            pop.appendChild(el('p', 'mt-3 text-xs leading-relaxed text-slate-400', "Ushbu narx joriy yoqilg'i xarajatlari va masofa uchun adolatli o'rtacha bozor stavkasi bo'yicha hisoblangan."));
            document.body.appendChild(pop);
            const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, hgt = pop.offsetHeight;
            pop.style.left = Math.max(12, Math.min(window.innerWidth - w - 12, r.right - w)) + 'px';
            const below = r.bottom + 8;
            pop.style.top = (below + hgt > window.innerHeight - 8 ? Math.max(8, r.top - hgt - 8) : below) + 'px';
            fpPop = pop;
        }
        let fpSeq = 0;
        function formulaButton(f) {
            const b = el('button', 'fp-q', '?');
            b.type = 'button';
            b.dataset.fid = String(++fpSeq);
            b.title = T('Nima uchun bu narx?');
            b.setAttribute('aria-label', T('Nima uchun bu narx?'));
            b.addEventListener('click', function (e) { e.stopPropagation(); openFormulaPopover(b, f); });
            return b;
        }
        // Haydovchi uchun yirik "Sizning daromadingiz" bloki (qabul qilishdan oldin ham ko'rinadi)
        function earningsBlock(price, market) {
            const bd = bdNorm(price);
            const box = el('div', 'earn-card');
            const left = el('div', 'min-w-0');
            left.appendChild(el('div', 'text-xs font-bold text-sky-200', '🚚 ' + T('Sizning daromadingiz:')));
            left.appendChild(el('div', 'earn-amt', bd && bd.delivery > 0 ? bdMoney(bd.delivery) : T('Belgilanmagan')));
            box.appendChild(left);
            const right = el('div', 'flex items-center gap-2');
            if (bd && bd.distance) right.appendChild(el('span', 'text-xs font-bold text-slate-300 bg-white/10 rounded-full px-2.5 py-1', '📏 ' + T('{0} km', formatNumber(bd.distance))));
            if (price && price.formula) right.appendChild(formulaButton(price.formula));
            box.appendChild(right);
            const badge = rateBadge(market);
            if (badge) { const row = el('div', 'basis-full'); row.appendChild(badge); box.appendChild(row); }
            return box;
        }
        // Yuk kartochkasidagi narx qatori
        function buildPriceStrip(s, viewer) {
            const role = viewer === 'farmer' ? 'FARMER' : viewer === 'market' ? 'MARKET' : 'DRIVER';
            if (role === 'DRIVER') {
                const wrap = el('div', 'space-y-2');
                wrap.appendChild(earningsBlock(s.price, s.marketRate));
                return wrap;
            }
            const wrap = el('div', 'rounded-xl bg-slate-950/50 border border-white/10 px-4 py-3 space-y-1.5');
            const top = el('div', 'flex items-center justify-between gap-2');
            top.appendChild(el('div', 'text-[10px] uppercase tracking-wider text-slate-500 font-bold', "To'lov"));
            if (s.price && s.price.formula) {
                const fx = el('div', 'flex items-center gap-1.5 text-[11px] text-slate-400');
                fx.appendChild(el('span', '', T("Yo'l haqi formulasi")));
                fx.appendChild(formulaButton(s.price.formula));
                top.appendChild(fx);
            }
            wrap.appendChild(top);
            wrap.appendChild(bdChips(s.price, role, function () { openShipmentPrice(s, role); }));
            return wrap;
        }

        // ===== O'QUV QO'LLANMA (Knowledge Base) =====
        const guideState = { role: null, data: null, lang: null, rid: 0 };
        const GUIDE_ART = { listing: 'listings', booking: 'bookings', escrow: 'bookings', payouts: 'shipments', eld: 'shipments', post: 'shipments', kyc: 'search', badges: 'listings', prices: 'listings', dispatch: 'bookings' };
        const GUIDE_TONE = { listing: 'emerald', booking: 'sky', escrow: 'amber', payouts: 'sky', eld: 'violet', post: 'emerald', kyc: 'emerald', badges: 'amber', prices: 'sky', dispatch: 'violet' };

        function guideFlow(topic) {
            const box = el('div', 'gd-flow');
            topic.steps.forEach(function (s, i) {
                const n = el('div', 'gd-node');
                const ic = el('span', 'gd-node-ic'); ic.appendChild(el('i', ['fa-solid', s.icon].join(' ')));
                n.appendChild(ic);
                n.appendChild(el('span', 'gd-node-t', s.title));
                box.appendChild(n);
                if (i < topic.steps.length - 1) { const a = el('span', 'gd-arrow'); a.appendChild(el('i', 'fa-solid fa-arrow-right')); box.appendChild(a); }
            });
            return box;
        }

        function guideTopicCard(topic, idx) {
            const tone = GUIDE_TONE[topic.id] || 'emerald';
            const card = el('article', ['gd-card', tone].join(' '));
            card.id = 'gd-' + topic.id;
            card.style.setProperty('--i', String(Math.min(idx, 8)));
            const head = el('div', 'gd-head');
            const tile = el('span', 'gd-tile'); tile.appendChild(el('i', ['fa-solid', topic.icon].join(' ')));
            head.appendChild(tile);
            const ttl = el('div', 'min-w-0 flex-1');
            ttl.appendChild(el('h3', 'text-lg sm:text-xl font-extrabold text-white break-words', topic.title));
            ttl.appendChild(el('div', 'text-xs text-slate-400 font-semibold', T('{0} ta qadam', topic.steps.length)));
            head.appendChild(ttl);
            const art = emptyArt(GUIDE_ART[topic.id] || 'search'); art.classList.add('gd-art');
            head.appendChild(art);
            card.appendChild(head);
            if (topic.id === 'escrow') card.appendChild(guideFlow(topic));
            const list = el('ol', 'gd-steps');
            topic.steps.forEach(function (s, i) {
                const li = el('li', 'gd-step');
                li.appendChild(el('span', 'gd-num', String(i + 1)));
                const body = el('div', 'min-w-0');
                const t = el('div', 'flex items-center gap-2 font-extrabold text-white text-sm');
                t.appendChild(el('i', ['fa-solid', s.icon, 'gd-sic'].join(' ')));
                t.appendChild(el('span', 'break-words', s.title));
                body.appendChild(t);
                body.appendChild(el('p', 'text-sm text-slate-400 leading-relaxed mt-1 break-words', s.text));
                li.appendChild(body);
                list.appendChild(li);
            });
            card.appendChild(list);
            return card;
        }

        function guideRender() {
            const box = document.getElementById('gd-body');
            if (!box || !guideState.data) return;
            const role = guideState.data.roles.filter(function (r) { return r.role === guideState.role; })[0] || guideState.data.roles[0];
            const tabs = document.getElementById('gd-tabs');
            tabs.replaceChildren.apply(tabs, guideState.data.roles.map(function (r) {
                const b = el('button', ['dp-pill', r.role === role.role ? 'on' : ''].join(' ')); b.type = 'button';
                b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(r.role === role.role));
                b.appendChild(el('i', ['fa-solid', r.icon, 'mr-1.5'].join(' ')));
                b.appendChild(el('span', '', r.title));
                b.addEventListener('click', function () { guideState.role = r.role; guideRender(); });
                return b;
            }));
            const nodes = [];
            const intro = el('p', 'text-sm text-slate-300 leading-relaxed'); intro.textContent = role.intro;
            nodes.push(intro);
            const chips = el('div', 'flex flex-wrap gap-2');
            role.topics.forEach(function (t) {
                const c = el('button', 'dp-chip cursor-pointer hover:border-emerald-400/60'); c.type = 'button';
                c.appendChild(el('i', ['fa-solid', t.icon].join(' ')));
                c.appendChild(el('span', '', t.title));
                c.addEventListener('click', function () { const n = document.getElementById('gd-' + t.id); if (n) n.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
                chips.appendChild(c);
            });
            nodes.push(chips);
            const grid = el('div', 'gd-grid');
            role.topics.forEach(function (t, i) { grid.appendChild(guideTopicCard(t, i)); });
            nodes.push(grid);
            box.replaceChildren.apply(box, nodes);
        }

        async function loadGuide() {
            const box = document.getElementById('gd-body');
            if (!box) return;
            const lang = (window.I18N && I18N.lang) || 'uz';
            const rid = ++guideState.rid;
            try {
                const res = await fetch(API_URL + '/guide?lang=' + lang);
                if (!res.ok) throw new Error('guide');
                const data = await res.json();
                if (rid !== guideState.rid) return;
                guideState.data = data; guideState.lang = lang;
                guideRender();
            } catch (err) {
                if (rid === guideState.rid) box.replaceChildren(dashMessage('fa-triangle-exclamation text-rose-400', "Qo'llanmani yuklab bo'lmadi.", loadGuide));
            }
        }

        function renderDashGuide(user) {
            dashRenderId++;
            guideState.role = user.role === 'ADMIN' ? 'FARMER' : user.role;
            guideState.data = null;
            const head = el('div', 'flex flex-wrap items-end justify-between gap-4');
            head.appendChild(sectionTitle("O'quv qo'llanma", "Qadamma-qadam yo'riqnoma: e'lon, bron, Kafolatli to'lov, to'lovlar va ELD"));
            const pdfBtn = actionBtn('fa-file-pdf', 'PDF yuklab olish', true, function () {
                const lang = (window.I18N && I18N.lang) || 'uz';
                downloadFile('/guide/pdf?lang=' + lang, 'AgrarGo-guide-' + lang + '.pdf', pdfBtn);
            });
            pdfBtn.id = 'gd-pdf';
            head.appendChild(pdfBtn);
            const tabs = el('div', 'dp-filter'); tabs.id = 'gd-tabs'; tabs.setAttribute('role', 'tablist');
            const body = el('div', 'space-y-5'); body.id = 'gd-body';
            body.appendChild(skeleton('cards'));
            dashContent.replaceChildren(head, tabs, body);
            loadGuide();
        }
        document.addEventListener('i18n:change', function () { if (dashTab === 'guide' && document.getElementById('gd-body')) loadGuide(); });

        // ===== LTL (qisman yuklar) va YUK RADARI =====
        const fmtTon = function (kg) { return String(Math.round(Number(kg) / 100) / 10); };
        // Mashina bandligi: progress bar + "20 tonnadan 14 tonnasi to'ldi, 6 tonna bo'sh joy bor"
        function ltlBar(max, avail, compact) {
            const used = Math.max(0, max - avail);
            const pct = max > 0 ? Math.round((used / max) * 100) : 0;
            const box = el('div', ['ltl-bar space-y-1.5', pct >= 100 ? 'full' : ''].join(' '));
            box.style.setProperty('--pct', '0');
            const track = el('div', 'ltl-track');
            track.setAttribute('role', 'progressbar'); track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', String(max)); track.setAttribute('aria-valuenow', String(used));
            track.appendChild(el('div', 'ltl-fill'));
            box.appendChild(track);
            box.appendChild(el('div', [compact ? 'text-xs' : 'text-sm', 'font-semibold text-slate-200'].join(' '),
                T("{0} tonnadan {1} tonnasi to'ldi, {2} tonna bo'sh joy bor", fmtTon(max), fmtTon(used), fmtTon(avail))));
            requestAnimationFrame(function () { requestAnimationFrame(function () { box.style.setProperty('--pct', String(pct)); }); });
            return box;
        }

        // Haydovchi kabineti: faol LTL e'lonlari bandligi
        async function ltlWidget() {
            let posts = [];
            try { posts = await authed('GET', '/driver-posts/mine'); } catch (e) { return null; }
            const ltl = posts.filter(function (p) { return p.isActive && p.loadMode === 'LTL'; });
            if (!ltl.length) return null;
            const w = el('div', 'ltl-widget space-y-3');
            w.id = 'ltl-widget';
            w.appendChild(el('div', 'text-sm font-extrabold text-white', '🚛 ' + T('Mashina bandligi (LTL)')));
            ltl.forEach(function (p) {
                const row = el('div', 'space-y-1.5');
                row.appendChild(el('div', 'text-xs font-bold text-sky-200', T(TRAILER_LABEL[p.trailerType]) + ' · ' + p.routes.join(', ')));
                row.appendChild(ltlBar(p.maxCapacityKg, p.availableCapacityKg));
                w.appendChild(row);
            });
            return w;
        }

        // ----- Smart-taklif oynasi -----
        const ltlModal = document.getElementById('ltl-modal');
        function closeLtlModal() { ltlModal.classList.remove('open'); syncScrollLock(); }
        async function openLtlOffer(shipmentId, info) {
            const remaining = info.availableCapacityKg;
            if (remaining <= 0) { showToast(T("Mashina to'ldi: yangi yuk uchun bo'sh joy qolmadi."), 4500, 'success'); return; }
            document.getElementById('ltl-title').textContent = T('Sizda yana {0} tonna bo\'sh joy bor.', fmtTon(remaining));
            document.getElementById('ltl-sub').textContent = T("Shu yo'nalishdagi boshqa kichik yuklarni ham olasizmi?");
            const bar = document.getElementById('ltl-bar'); bar.replaceChildren(ltlBar(info.maxCapacityKg, info.availableCapacityKg));
            const list = document.getElementById('ltl-list');
            list.replaceChildren(el('div', 'text-center text-sm text-slate-400 py-4', T('Mos yuklar qidirilmoqda...')));
            ltlModal.classList.add('open'); syncScrollLock();
            let res;
            try { res = await authed('GET', '/shipments/' + shipmentId + '/ltl-suggestions'); } catch (err) { list.replaceChildren(); return; }
            if (!ltlModal.classList.contains('open')) return;
            if (!res.suggestions.length) {
                const none = el('div', 'text-center space-y-3 py-3');
                none.appendChild(el('p', 'text-sm text-slate-400', T("Hozircha mos tushadigan yuk yo'q. Yuk radarida atrofingizdagi yuklarni qidirib ko'ring.")));
                none.appendChild(actionBtn('fa-satellite-dish', 'Yuk radari', true, function () { closeLtlModal(); radarLoads.on = false; openDashboard('loads'); }));
                return list.replaceChildren(none);
            }
            list.replaceChildren.apply(list, res.suggestions.map(function (s) {
                const c = el('div', 'rounded-2xl border border-white/12 bg-white/5 p-4 space-y-2');
                const top = el('div', 'flex items-start justify-between gap-3');
                const l = el('div', 'min-w-0');
                l.appendChild(el('div', 'font-extrabold text-white break-words', s.cargoName));
                l.appendChild(el('div', 'text-xs text-slate-400', s.origin.region + ' → ' + s.destination.region + ' · ' + formatNumber(s.weightKg) + ' kg'));
                top.appendChild(l);
                top.appendChild(el('div', 'shrink-0 text-right text-sm font-black text-sky-300', bdMoney(Number(s.price && s.price.deliveryFee || 0))));
                c.appendChild(top);
                const take = actionBtn('fa-hand', 'Yukni olish', true, async function () {
                    take.disabled = true;
                    try {
                        const done = await authed('POST', '/shipments/' + s.id + '/accept');
                        showToast(SHIPMENT_DONE_MSG.accept, 3500, 'success');
                        if (dashTab === 'loads' || dashTab === 'myloads') selectDashTab(dashTab);
                        if (done.ltl) openLtlOffer(s.id, done.ltl); else closeLtlModal();
                    } catch (err) { take.disabled = false; if (err.status !== 401) showToast((err.messages && err.messages[0]) || 'Xatolik', 5000, 'error'); }
                });
                c.appendChild(take);
                return c;
            }));
        }

        // ----- Yuk radari: "Mening atrofimdan izlash" + radius shkalasi + Leaflet pulse markerlar -----
        const RADIUS_STEPS = [10, 50, 150];
        const radarDrivers = { on: false, lat: null, lng: null, radiusKm: 50 };
        const radarLoads = { on: false, lat: null, lng: null, radiusKm: 50 };
        const radarQuery = function (r) { return r.on && r.lat !== null ? ['lat=' + r.lat.toFixed(5), 'lng=' + r.lng.toFixed(5), 'radiusKm=' + r.radiusKm] : []; };

        function geoErrorMessage(err) {
            if (err && err.code === 1) return "Joylashuvga ruxsat berilmadi. Brauzer sozlamalarida ruxsat bering.";
            if (err && err.code === 3) return "Joylashuvni aniqlash vaqti tugadi. Qayta urinib ko'ring.";
            return "Joylashuvni aniqlab bo'lmadi.";
        }
        function getPosition() {
            return new Promise(function (resolve, reject) {
                if (!navigator.geolocation) return reject({ code: 0 });
                navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
            });
        }

        /**
         * st: holat obyekti; onChange(): ro'yxatni qayta yuklash; markerKind: 'driver' | 'load'.
         * Qaytaradi { node, update(items) } — items: [{ id, lat, lng, title, sub }]
         */
        function createRadar(st, onChange, markerKind) {
            const node = el('div', 'space-y-3');
            let map = null, layer = null, circle = null, meMarker = null, lastItems = [];
            const btn = el('button', 'cta-ghost inline-flex items-center gap-2');
            btn.type = 'button'; btn.id = 'rd-toggle';
            const panel = el('div', 'rd-panel space-y-3 hidden');
            const info = el('div', 'text-sm font-semibold text-slate-200'); info.id = 'rd-info';
            const range = el('input', 'rd-range'); range.type = 'range'; range.min = '0'; range.max = String(RADIUS_STEPS.length - 1); range.step = '1'; range.id = 'rd-range';
            range.setAttribute('aria-label', T('Qidiruv radiusi'));
            const ticks = el('div', 'rd-ticks');
            const mapBox = el('div', 'rd-map'); mapBox.id = 'rd-map';
            const sync = function () {
                const idx = Math.max(0, RADIUS_STEPS.indexOf(st.radiusKm));
                range.value = String(idx);
                ticks.replaceChildren.apply(ticks, RADIUS_STEPS.map(function (k, i) { return el('span', i === idx ? 'on' : '', T('{0} km', k)); }));
                btn.replaceChildren(el('i', 'fa-solid fa-location-crosshairs'), el('span', '', st.on ? T('Radarni o\'chirish') : T('📍 Mening atrofimdan izlash')));
                panel.classList.toggle('hidden', !st.on);
            };
            range.addEventListener('input', function () { st.radiusKm = RADIUS_STEPS[Number(range.value)]; sync(); drawCircle(); });
            range.addEventListener('change', function () { onChange(); });
            btn.addEventListener('click', async function () {
                if (st.on) { st.on = false; st.lat = st.lng = null; sync(); return onChange(); }
                btn.disabled = true;
                try {
                    const pos = await getPosition();
                    st.on = true; st.lat = pos.coords.latitude; st.lng = pos.coords.longitude; if (!RADIUS_STEPS.includes(st.radiusKm)) st.radiusKm = 50;
                    sync(); onChange();
                } catch (err) { showToast(T(geoErrorMessage(err)), 5000, 'error'); }
                finally { btn.disabled = false; }
            });
            const drawCircle = function () {
                if (!map || st.lat === null) return;
                if (circle) circle.setLatLng([st.lat, st.lng]).setRadius(st.radiusKm * 1000);
                else circle = L.circle([st.lat, st.lng], { radius: st.radiusKm * 1000, color: '#10b981', weight: 2, fillColor: '#10b981', fillOpacity: .08 }).addTo(map);
                map.fitBounds(circle.getBounds(), { padding: [12, 12], animate: false });
            };
            const paint = function () {
                if (!map || st.lat === null) return;
                layer.clearLayers();
                if (meMarker) meMarker.remove();
                meMarker = L.marker([st.lat, st.lng], { icon: L.divIcon({ className: '', html: '<span class="rd-pulse me"><i></i></span>', iconSize: [18, 18], iconAnchor: [9, 9] }), keyboard: false }).addTo(map);
                meMarker.bindTooltip(T('Siz shu yerdasiz'));
                lastItems.forEach(function (it) {
                    if (it.lat === null || it.lat === undefined) return;
                    const m = L.marker([it.lat, it.lng], { icon: L.divIcon({ className: '', html: '<span class="rd-pulse ' + markerKind + '"><i></i></span>', iconSize: [18, 18], iconAnchor: [9, 9] }), title: it.title });
                    const pop = el('div', 'text-sm');
                    pop.appendChild(el('strong', '', it.title));
                    if (it.sub) pop.appendChild(el('div', '', it.sub));
                    m.bindPopup(pop);
                    m.on('click', function () {
                        const card = document.getElementById(it.cardId);
                        if (!card) return;
                        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        card.classList.add('rd-hit'); setTimeout(function () { card.classList.remove('rd-hit'); }, 2200);
                    });
                    layer.addLayer(m);
                });
                drawCircle();
            };
            const update = async function (items) {
                lastItems = items;
                if (!st.on) { info.textContent = ''; return; }
                info.textContent = items.length ? T('{0} km radiusda topildi: {1}', st.radiusKm, items.length) : T("{0} km radiusda hech narsa topilmadi. Radiusni kattalashtiring.", st.radiusKm);
                try {
                    const lib = await loadLeaflet();
                    if (!map) {
                        map = lib.map(mapBox, { zoomControl: true, scrollWheelZoom: false });
                        map.setView([st.lat, st.lng], 9); // doira va fitBounds uchun boshlang'ich ko'rinish shart
                        lib.tileLayer(MAP_TILES.url, MAP_TILES.options).addTo(map);
                        layer = lib.layerGroup().addTo(map);
                    }
                    paint();
                    setTimeout(function () { map && map.invalidateSize(); }, 80);
                } catch (e) { console.warn(e); mapBox.classList.add('hidden'); }
            };
            const head = el('div', 'flex flex-wrap items-center gap-3');
            head.appendChild(btn);
            panel.appendChild(info);
            panel.appendChild(range);
            panel.appendChild(ticks);
            panel.appendChild(mapBox);
            node.appendChild(head);
            node.appendChild(panel);
            sync();
            return { node: node, update: update, destroy: function () { if (map) { map.remove(); map = null; } } };
        }

        // ===== DINAMIK NARX INDIKATORI (bozor stavkasi bilan solishtirish) =====
        const pctText = function (n) { return formatNumber(Math.round(Math.abs(n))) + '%'; };
        // m: backend "market" obyekti { ratePerKm, avgRatePerKm, diffPercent, verdict, scope, samples, days }
        function rateTipText(m) {
            const lines = [T("So'nggi {0} kundagi o'rtacha stavkalar asosida hisoblandi", m.days)];
            lines.push(T("O'rtacha bozor stavkasi: {0} so'm/km", formatNumber(m.avgRatePerKm)) + ' · ' + T('Sizning stavkangiz: {0} so\'m/km', formatNumber(m.ratePerKm)));
            lines.push(T('Shu yo\'nalishda yakunlangan reyslar: {0}', m.samples));
            return lines.join('\n');
        }
        // Haydovchi uchun belgi: 🔥 Qaynoq narx (yuqori) yoki kulrang "N% past"
        function rateBadge(m) {
            if (!m) return null;
            const wrap = el('span', 'rt-wrap');
            wrap.tabIndex = 0;
            wrap.setAttribute('role', 'note');
            wrap.setAttribute('aria-label', rateTipText(m).replace(/\n/g, '. '));
            if (m.verdict === 'HOT') {
                const hot = el('span', 'rt-hot');
                hot.appendChild(el('span', '', '🔥'));
                hot.appendChild(el('span', '', T('Qaynoq narx / Yuqori daromad')));
                wrap.appendChild(hot);
                wrap.appendChild(el('span', 'rt-low !text-orange-300', '+' + pctText(m.diffPercent)));
            } else if (m.verdict === 'LOW') wrap.appendChild(el('span', 'rt-low', T("Bozordan {0} past", pctText(m.diffPercent))));
            else wrap.appendChild(el('span', 'rt-low', T('Bozor narxida')));
            wrap.appendChild(el('span', 'rt-tip', rateTipText(m)));
            wrap.querySelector('.rt-tip').style.whiteSpace = 'pre-line';
            return wrap;
        }
        // Fermer/market uchun oddiy matnli xabar (olov yo'q): "... bozor narxidan N% past/baland"
        function rateHintFill(box, text, verdict) {
            box.className = ['rate-hint', verdict || '', text ? '' : 'hidden'].join(' ').trim();
            box.textContent = text || '';
        }
        function debounced(fn, ms) { let t = null; return function () { const a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); }; }
        let rateHintSeq = 0;

        // Mahsulot narxi (fermer): bozorlardagi o'rtacha narx bilan
        const prodRateCheck = debounced(async function () {
            const box = document.getElementById('prod-rate-hint');
            const name = productForm.elements['name'].value.trim(), price = Number(productForm.pricePerKg.value);
            if (name.length < 2 || !(price > 0) || !storageGet(TOKEN_KEY)) return rateHintFill(box, '');
            const seq = ++rateHintSeq;
            try {
                const r = await authed('GET', '/rates/product?name=' + encodeURIComponent(name) + '&pricePerKg=' + encodeURIComponent(price));
                if (seq !== rateHintSeq) return;
                if (!r.avgPricePerKm && !r.avgPricePerKg) return rateHintFill(box, '');
                const d = r.diffPercent;
                const rel = Math.abs(d) < 3 ? T("bozor narxiga mos") : d > 0 ? T("bozor narxidan {0} baland", pctText(d)) : T("bozor narxidan {0} past", pctText(d));
                rateHintFill(box, T("Joriy o'rtacha bozor narxi: {0} so'm/kg.", formatNumber(r.avgPricePerKg)) + ' ' + T('Sizning taklifingiz {0}.', rel), d >= 3 ? 'HOT' : d <= -3 ? 'LOW' : '');
            } catch (e) { rateHintFill(box, ''); }
        }, 450);
        ['prod-name', 'prod-price'].forEach(function (id) { document.getElementById(id).addEventListener('input', prodRateCheck); });

        // Haydovchi e'loni narxi (so'm/km): yo'nalish bo'yicha o'rtacha stavka bilan
        const dpRateCheck = debounced(async function () {
            const box = document.getElementById('dp-rate-hint');
            const price = Number(document.getElementById('dp-price').value);
            const route = document.getElementById('dp-routes').value.split(/[,;\n]/)[0].trim();
            if (route.length < 2 || !(price > 0)) return rateHintFill(box, '');
            const seq = ++rateHintSeq;
            try {
                const r = await authed('GET', '/rates/compare?route=' + encodeURIComponent(route) + '&ratePerKm=' + encodeURIComponent(price));
                if (seq !== rateHintSeq || !r.compare) return rateHintFill(box, '');
                const c = r.compare;
                const rel = c.verdict === 'FAIR' ? T('bozor narxiga mos') : c.diffPercent > 0 ? T('bozor narxidan {0} baland', pctText(c.diffPercent)) : T('bozor narxidan {0} past', pctText(c.diffPercent));
                rateHintFill(box, T("Ushbu yo'nalish bo'yicha joriy o'rtacha bozor stavkasi: {0} so'm/km.", formatNumber(c.avgRatePerKm)) + ' ' + T('Sizning taklifingiz {0}.', rel), c.verdict === 'HOT' ? 'HOT' : c.verdict === 'LOW' ? 'LOW' : '');
            } catch (e) { rateHintFill(box, ''); }
        }, 450);
        ['dp-price', 'dp-routes'].forEach(function (id) { document.getElementById(id).addEventListener('input', dpRateCheck); });

        // ===== TRIHAUL: uchburchak marshrut tavsiyasi =====
        const SVGNS = 'http://www.w3.org/2000/svg';
        function svgEl(tag, attrs, text) {
            const n = document.createElementNS(SVGNS, tag);
            Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
            if (text !== undefined) n.textContent = text;
            return n;
        }
        // A → B (yuk), B → C (yuk), C → A (bo'sh qaytish) uchburchagi
        function triSvg(opt, base) {
            const A = base.originRegion, B = base.destRegion, C = opt.via;
            const svg = svgEl('svg', { viewBox: '0 0 320 150', class: 'tri-svg', role: 'img', 'aria-label': A + ' → ' + B + ' → ' + C + ' → ' + A });
            const P = { A: [40, 118], B: [280, 118], C: [160, 24] };
            const kmOf = function (i) { return opt.legs[i] ? formatNumber(opt.legs[i].km) + ' km' : ''; };
            const loaded = opt.legs.filter(function (l) { return l.kind === 'LOADED'; });
            const line = function (a, b, cls, color) { svg.appendChild(svgEl('line', { x1: P[a][0], y1: P[a][1], x2: P[b][0], y2: P[b][1], stroke: color, 'stroke-width': 3, 'stroke-linecap': 'round', class: cls })); };
            line('C', 'A', 'dash', '#64748b'); line('A', 'B', '', '#34d399'); line('B', 'C', '', '#fbbf24');
            const mid = function (a, b, dx, dy, txt) { svg.appendChild(svgEl('text', { x: (P[a][0] + P[b][0]) / 2 + dx, y: (P[a][1] + P[b][1]) / 2 + dy, class: 'km', 'text-anchor': 'middle' }, txt)); };
            mid('A', 'B', 0, 14, formatNumber(loaded[0].km) + ' km');
            mid('B', 'C', 22, -2, formatNumber(loaded[1].km) + ' km');
            mid('C', 'A', -22, -2, formatNumber(opt.legs[opt.legs.length - 1].km) + ' km');
            [['A', A, '#34d399', 'start'], ['B', B, '#fbbf24', 'end'], ['C', C, '#38bdf8', 'middle']].forEach(function (n) {
                const p = P[n[0]];
                svg.appendChild(svgEl('circle', { cx: p[0], cy: p[1], r: 9, fill: n[2], stroke: '#0f172a', 'stroke-width': 3 }));
                svg.appendChild(svgEl('text', { x: p[0], y: p[1] + 3.5, 'text-anchor': 'middle', style: 'fill:#022c22;font-size:9px;font-weight:900' }, n[0]));
                svg.appendChild(svgEl('text', { x: p[0], y: n[0] === 'C' ? p[1] - 15 : p[1] + 28, 'text-anchor': n[0] === 'A' ? 'start' : n[0] === 'B' ? 'end' : 'middle', transform: ['translate(', n[0] === 'A' ? -24 : n[0] === 'B' ? 24 : 0, ' 0)'].join('') }, n[1]));
            });
            void kmOf;
            return svg;
        }
        // item: backend TriOption; base: { id, originRegion, destRegion, fee }; ctx: { onChain(firstId, secondId) | null, own }
        function triBlock(opt, base, ctx) {
            const box = el('div', 'tri-block space-y-3');
            box.setAttribute('data-trihaul', opt.loadId);
            const ttl = el('div', 'text-sm font-extrabold text-amber-200 flex items-center gap-1.5');
            ttl.appendChild(el('span', '', '📍'));
            ttl.appendChild(el('span', '', T('TriHaul Tavsiyasi')));
            box.appendChild(ttl);
            box.appendChild(el('p', 'text-sm font-semibold text-white leading-snug', T("{0} dan to'g'ridan-to'g'ri qaytish o'rniga {1} orqali qayting va umumiy daromadingizni {2}% ga oshiring!", base.destRegion, opt.via, opt.boostPercent)));
            box.appendChild(triSvg(opt, base));
            const stats = el('div', 'tri-stats');
            const stat = function (v, l) { const s = el('div', 'tri-stat'); s.appendChild(el('b', '', v)); s.appendChild(el('span', '', l)); stats.appendChild(s); };
            stat(T('{0} km', formatNumber(opt.totalKm)), T('Jami masofa'));
            stat(T('{0} km', formatNumber(opt.emptyKm)), T("Bo'sh yurish"));
            stat(bdMoney(opt.totalFee), T('Jami daromad'));
            stat(T("{0} so'm/km", formatNumber(opt.perKm)), T("Bitta yukda: {0}", formatNumber(opt.directPerKm)));
            box.appendChild(stats);
            const l2 = opt.load;
            box.appendChild(el('div', 'text-xs text-slate-300', T('Ikkinchi yuk: {0} · {1} → {2} · {3} kg · {4}', l2.cargoName || '', l2.originRegion, l2.destRegion, formatNumber(l2.weightKg), bdMoney(l2.fee))));
            if (ctx && ctx.onChain) {
                const b = actionBtn('fa-link', 'Ikkalasini birdan bron qilish', true, function () { ctx.onChain(base.id, opt.loadId, b); });
                b.classList.add('w-full');
                box.appendChild(b);
            } else box.appendChild(el('p', 'text-[11px] text-slate-400', T("Birinchi yukni yetkazgach, ikkinchi yukni «Mavjud yuklar» bo'limidan oling.")));
            return box;
        }
        async function chainAccept(firstId, secondId, btn) {
            btn.disabled = true;
            try {
                await authed('POST', '/shipments/chain-accept', { firstId: firstId, secondId: secondId });
                showSuccessCheck('Zanjirli bron qilindi!', T("Ikkala yuk sizga biriktirildi. Avval birinchisini yetkazing."), 'booking');
                dashShipFilter = 'ALL';
                selectDashTab('myloads');
            } catch (err) {
                btn.disabled = false;
                if (err.status === 402) return showToast(T("Obuna muddati tugagan. Yuk olish uchun obunani uzaytiring."), 5000, 'error');
                if (err.status !== 401) showToast((err.messages && err.messages[0]) || 'Xatolik', 5000, 'error');
            }
        }
        // "Mavjud yuklar" ro'yxatidagi kartochkalarga TriHaul bloklarini qo'shadi (qaytish yuki yo'q bo'lsa)
        async function mountTriHaul(list) {
            let items = {};
            try { items = (await authed('GET', '/shipments/trihaul')).items || {}; } catch (e) { return; }
            list.forEach(function (s) {
                const opt = items[s.id], card = document.getElementById('shc-' + s.id);
                if (!opt || !card || card.querySelector('[data-trihaul]')) return;
                const block = triBlock(opt, { id: s.id, originRegion: s.origin.region, destRegion: s.destination.region }, { onChain: chainAccept });
                const anchor = card.querySelector('.earn-card');
                (anchor && anchor.parentNode !== card ? anchor.parentNode : anchor) ? (anchor.parentNode !== card ? anchor.parentNode : anchor).after(block) : card.appendChild(block);
            });
        }
        // Haydovchining o'z yuki (hali zanjirsiz, yo'lga chiqmagan yoki yo'lda) uchun ma'lumot bloki
        async function mountOwnTriHaul(list) {
            for (const s of list.filter(function (x) { return (x.status === 'LOADING' || x.status === 'IN_TRANSIT') && !x.chainId; }).slice(0, 4)) {
                let r;
                try { r = await authed('GET', '/shipments/' + s.id + '/trihaul'); } catch (e) { continue; }
                const card = document.getElementById('shc-' + s.id);
                if (!r.eligible || !card || card.querySelector('[data-trihaul]')) continue;
                card.appendChild(triBlock(r.options[0], { id: s.id, originRegion: s.origin.region, destRegion: s.destination.region }, null));
            }
        }

        // ===== BOG'LANISH oynasi va YUK TAKLIF QILISH =====
        const ctModal = document.getElementById('ct-modal');
        const ofModal = document.getElementById('of-modal');
        function closeCtModal() { ctModal.classList.remove('open'); syncScrollLock(); }
        function closeOfModal() { ofModal.classList.remove('open'); syncScrollLock(); }
        const isTouchDevice = function () { return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 900); };
        async function copyText(text) {
            try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* eski brauzer / ruxsat yo'q */ }
            const ta = el('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
            document.body.appendChild(ta); ta.select();
            let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
            ta.remove();
            return ok;
        }
        // Telegram: username bo'lsa — to'g'ridan-to'g'ri profil, bo'lmasa — telefon raqami orqali
        function telegramUrl(c, mobile) {
            if (c.telegramUsername) return mobile ? 'tg://resolve?domain=' + encodeURIComponent(c.telegramUsername) : 'https://t.me/' + encodeURIComponent(c.telegramUsername);
            return 'https://t.me/+' + String(c.phone).replace(/\D/g, '');
        }
        function openCtModal(post, c) {
            const mobile = isTouchDevice();
            document.getElementById('ct-title').textContent = c.fullName;
            document.getElementById('ct-sub').textContent = [post.currentLocation, T(TRAILER_LABEL[post.trailerType])].join(' · ');
            const body = document.getElementById('ct-body');
            const nodes = [];
            // 📞 Telefon
            const ph = el('div', 'ct-row');
            const pic = el('span', 'ct-ic bg-emerald-500/20 text-emerald-300'); pic.appendChild(el('i', 'fa-solid fa-phone')); ph.appendChild(pic);
            const pm = el('div', 'min-w-0 flex-1');
            pm.appendChild(el('div', 'text-[11px] font-bold uppercase tracking-wider text-slate-400', T('Telefon qilish')));
            if (mobile) { const a = el('a', 'ct-num'); a.href = 'tel:' + c.phone; a.textContent = c.phone; pm.appendChild(a); }
            else pm.appendChild(el('div', 'ct-num', c.phone));
            ph.appendChild(pm);
            const cp = el('button', 'ct-btn'); cp.type = 'button';
            cp.appendChild(el('i', 'fa-regular fa-copy')); cp.appendChild(el('span', '', T('Nusxalash')));
            cp.addEventListener('click', async function () {
                const ok = await copyText(c.phone);
                cp.replaceChildren(el('i', ['fa-solid', ok ? 'fa-check' : 'fa-xmark'].join(' ')), el('span', '', ok ? T('Nusxalandi') : T('Nusxalab bo\'lmadi')));
                setTimeout(function () { cp.replaceChildren(el('i', 'fa-regular fa-copy'), el('span', '', T('Nusxalash'))); }, 1800);
            });
            ph.appendChild(cp);
            nodes.push(ph);
            if (mobile) { const call = el('a', 'ct-btn w-full !py-3'); call.href = 'tel:' + c.phone; call.appendChild(el('i', 'fa-solid fa-phone-volume')); call.appendChild(el('span', '', T('Qo\'ng\'iroq qilish'))); nodes.push(call); }
            // 💬 Telegram
            const tg = el('div', 'ct-row');
            const tic = el('span', 'ct-ic bg-sky-500/20 text-sky-300'); tic.appendChild(el('i', 'fa-brands fa-telegram')); tg.appendChild(tic);
            const tm = el('div', 'min-w-0 flex-1');
            tm.appendChild(el('div', 'text-[11px] font-bold uppercase tracking-wider text-slate-400', T('Telegram chat')));
            tm.appendChild(el('div', 'text-sm font-bold text-white break-all', c.telegramUsername ? '@' + c.telegramUsername : T('Telefon raqami orqali')));
            tg.appendChild(tm);
            const tl = el('a', 'ct-btn tg'); tl.id = 'ct-telegram';
            tl.href = telegramUrl(c, mobile); tl.target = '_blank'; tl.rel = 'noopener noreferrer';
            tl.appendChild(el('i', 'fa-solid fa-paper-plane')); tl.appendChild(el('span', '', T('Telegram orqali yozish')));
            tg.appendChild(tl);
            nodes.push(tg);
            if (!c.telegramUsername) nodes.push(el('p', 'text-[11px] text-slate-500 text-center', T("Haydovchi Telegram username kiritmagan: chat telefon raqami bo'yicha ochiladi (raqam Telegramda bo'lishi kerak).")));
            body.replaceChildren.apply(body, nodes);
            ctModal.classList.add('open'); syncScrollLock();
        }
        async function dpContact(p, phoneEl, btn) {
            if (btn) btn.disabled = true;
            try {
                const c = await authed('GET', '/driver-posts/' + p.id + '/contact');
                if (phoneEl) phoneEl.textContent = c.phone;
                openCtModal(p, c);
            } catch (err) { if (err.status !== 401) showToast((err.messages && err.messages[0]) || T("Raqamni olib bo'lmadi"), 3500, 'error'); }
            finally { if (btn) btn.disabled = false; }
        }

        // ----- Yuk taklif qilish -----
        const ofState = { post: null, items: [], picked: null };
        const ofForm = document.getElementById('of-form');
        const ofAlert = document.getElementById('of-alert');
        async function openOfferModal(p) {
            ofState.post = p; ofState.items = []; ofState.picked = null;
            hideAuthAlert(ofAlert);
            ofForm.reset();
            document.getElementById('of-title').textContent = p.driver.fullName;
            const list = document.getElementById('of-list');
            list.replaceChildren(el('div', 'text-center text-sm text-slate-400 py-5', T('Yuklar yuklanmoqda...')));
            document.getElementById('of-extra').classList.add('hidden');
            ofModal.classList.add('open'); syncScrollLock();
            let items;
            try { items = await authed('GET', '/driver-posts/offerable?postId=' + encodeURIComponent(p.id)); }
            catch (err) { if (err.status !== 401) list.replaceChildren(el('div', 'text-center text-sm text-rose-300 py-5', (err.messages && err.messages[0]) || 'Xatolik')); return; }
            if (ofState.post !== p) return;
            ofState.items = items;
            if (!items.length) {
                const box = el('div', 'text-center space-y-3 py-4');
                box.appendChild(el('p', 'text-sm text-slate-300', T("Sizda haydovchisiz ochiq yuk yo'q. Bronni tasdiqlaganingizda yuk shu yerda paydo bo'ladi.")));
                box.appendChild(actionBtn('fa-truck-ramp-box', 'Yuklarimni ochish', true, function () { closeOfModal(); selectDashTab('shipments'); }));
                return list.replaceChildren(box);
            }
            list.replaceChildren.apply(list, items.map(function (s) {
                const disabled = s.fits === false || s.alreadyOffered;
                const row = el('label', ['of-item', disabled ? 'off' : ''].join(' '));
                const radio = el('input'); radio.type = 'radio'; radio.name = 'of-pick'; radio.value = s.id; radio.disabled = disabled;
                radio.addEventListener('change', function () {
                    ofState.picked = s.id;
                    list.querySelectorAll('.of-item').forEach(function (n) { n.classList.toggle('on', n === row); });
                    document.getElementById('of-extra').classList.remove('hidden');
                });
                row.appendChild(radio);
                const mid = el('div', 'min-w-0 flex-1 space-y-0.5');
                mid.appendChild(el('div', 'font-extrabold text-white break-words', s.cargoName));
                mid.appendChild(el('div', 'text-xs text-slate-400', T('{0} kg', formatNumber(s.weightKg)) + ' · ' + s.origin.region + ' → ' + s.destination.region));
                const tags = el('div', 'flex flex-wrap gap-1.5 pt-1');
                if (!s.ready) tags.appendChild(el('span', 'dp-chip', '⏳ ' + T("To'lov kutilmoqda")));
                if (s.fits === false) tags.appendChild(el('span', 'dp-chip !text-rose-300', T("Sig'maydi")));
                if (s.alreadyOffered) tags.appendChild(el('span', 'dp-chip', '✔ ' + T('Yuborilgan')));
                if (tags.children.length) mid.appendChild(tags);
                row.appendChild(mid);
                row.appendChild(el('div', 'shrink-0 text-right text-sm font-black text-sky-300', s.price ? bdMoney(s.price) : '—'));
                return row;
            }));
        }
        /** Fermer / dispetcher: yukka haydovchi biriktirish. Haydovchi e'lonlaridan birini tanlaydi, haydovchi esa «Mavjud yuklar»da qabul qiladi */
        async function openAssignModal(s) {
            ofState.post = null; ofState.items = [s]; ofState.picked = null;
            hideAuthAlert(ofAlert);
            ofForm.reset();
            document.getElementById('of-title').textContent = s.cargoName + ' · ' + T('{0} kg', formatNumber(s.weightKg));
            const list = document.getElementById('of-list');
            list.replaceChildren(el('div', 'text-center text-sm text-slate-400 py-5', T('Haydovchilar yuklanmoqda...')));
            document.getElementById('of-extra').classList.add('hidden');
            ofModal.classList.add('open'); syncScrollLock();
            let posts;
            try { posts = await authed('GET', '/driver-posts'); }
            catch (err) { if (err.status !== 401) list.replaceChildren(el('div', 'text-center text-sm text-rose-300 py-5', (err.messages && err.messages[0]) || 'Xatolik')); return; }
            if (ofState.items[0] !== s) return;
            if (!posts.length) return list.replaceChildren(el('div', 'text-center text-sm text-slate-300 py-5', T("Hozircha faol haydovchi e'lonlari yo'q.")));
            list.replaceChildren.apply(list, posts.map(function (p) {
                const room = p.loadMode === 'LTL' ? p.availableCapacityKg : p.capacityKg;
                const fits = Number(s.weightKg) <= room;
                const row = el('label', ['of-item', fits ? '' : 'off'].join(' '));
                const radio = el('input'); radio.type = 'radio'; radio.name = 'of-pick'; radio.value = p.id; radio.disabled = !fits;
                radio.addEventListener('change', function () {
                    ofState.post = p; ofState.picked = s.id;
                    list.querySelectorAll('.of-item').forEach(function (n) { n.classList.toggle('on', n === row); });
                    document.getElementById('of-extra').classList.remove('hidden');
                });
                row.appendChild(radio);
                const mid = el('div', 'min-w-0 flex-1 space-y-0.5');
                mid.appendChild(el('div', 'font-extrabold text-white break-words', p.driver.fullName));
                mid.appendChild(el('div', 'text-xs text-slate-400', [p.currentLocation, T(TRAILER_LABEL[p.trailerType] || ''), T('{0} kg', formatNumber(room))].filter(Boolean).join(' · ')));
                if (!fits) mid.appendChild(el('span', 'dp-chip !text-rose-300', T("Sig'maydi")));
                row.appendChild(mid);
                return row;
            }));
        }
        ofForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            hideAuthAlert(ofAlert);
            if (!ofState.picked) return showAuthAlert([T('Yukni tanlang.')], 'error', ofAlert);
            const body = { shipmentId: ofState.picked };
            if (ofState.post.driver && ofState.post.driver.penaltyPoints >= RISK_POINTS) {
                if (!(await confirmRisk(ofState.post.driver.penaltyPoints))) return;
                body.acknowledgeRisk = true;
            }
            const when = document.getElementById('of-when').value, note = document.getElementById('of-note').value.trim();
            if (when) body.pickupAt = new Date(when).toISOString();
            if (note) body.note = note;
            setLoading(ofForm, true);
            try {
                await authed('POST', '/driver-posts/' + ofState.post.id + '/offers', body);
                closeOfModal();
                showSuccessCheck('Taklif yuborildi!', T("Haydovchiga kabinetida va Telegram orqali xabar jo'natildi."), 'booking');
            } catch (err) {
                if (err.status === 401) return;
                showAuthAlert(err.status === 402 ? [T("Obuna muddati tugagan. Taklif yuborish uchun obunani uzaytiring.")] : (err.messages || ['Xatolik']), 'error', ofAlert);
            } finally { setLoading(ofForm, false); }
        });

        // Haydovchi kabineti: kelgan takliflar
        function buildOffersSection(offers, inLoads) {
            const box = el('div', 'space-y-3 mb-8');
            box.id = 'dp-offers';
            const unread = offers.filter(function (o) { return !o.readAt; }).length;
            const head = el('h4', 'text-sm font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-2');
            head.appendChild(el('span', '', '📦 ' + T('Kelgan yuk takliflari')));
            if (unread) head.appendChild(el('span', 'bg-amber-400 text-slate-950 rounded-full px-2 text-[11px] font-black', String(unread)));
            box.appendChild(head);
            offers.forEach(function (o) {
                const c = el('div', ['rounded-2xl border p-4 space-y-2', o.readAt ? 'border-white/10 bg-white/5' : 'border-amber-400/50 bg-amber-400/10'].join(' '));
                const top = el('div', 'flex items-start justify-between gap-3');
                const l = el('div', 'min-w-0');
                l.appendChild(el('div', 'font-extrabold text-white break-words', o.shipment.cargoName + ' · ' + T('{0} kg', formatNumber(o.shipment.weightKg))));
                l.appendChild(el('div', 'text-xs text-slate-300', o.shipment.origin.region + ', ' + o.shipment.origin.district + ' → ' + o.shipment.destination.region + ', ' + o.shipment.destination.district));
                l.appendChild(el('div', 'text-[11px] text-slate-400', T('Yuboruvchi: {0}', o.from.name) + ' · ' + formatDateTime(o.createdAt)));
                top.appendChild(l);
                top.appendChild(el('div', 'shrink-0 text-right text-sm font-black text-sky-300', o.shipment.price ? bdMoney(o.shipment.price) : '—'));
                c.appendChild(top);
                if (o.pickupAt) c.appendChild(el('div', 'text-xs font-semibold text-emerald-300', '🕒 ' + T('Olish vaqti: {0}', formatDateTime(o.pickupAt))));
                if (o.note) c.appendChild(el('div', 'text-xs text-slate-300 break-words', '💬 ' + o.note));
                const act = el('div', 'flex flex-wrap gap-2 pt-1');
                if (o.open && inLoads) act.appendChild(actionBtn('fa-hand', o.shipment.ready ? 'Yukni olish' : "To'lov kutilmoqda", true, async function () {
                    authed('POST', '/driver-posts/offers/' + o.id + '/read').catch(function () {});
                    const fake = el('button'); await shipmentAction({ id: o.shipment.id, status: 'OPEN', penalty: { farmer: o.from && o.from.penaltyPoints || 0, market: 0 } }, 'accept', fake);
                }));
                else if (o.open) act.appendChild(actionBtn('fa-truck-fast', "Mavjud yuklarda ochish", true, function () { authed('POST', '/driver-posts/offers/' + o.id + '/read').catch(function () {}); selectDashTab('loads'); }));
                else act.appendChild(el('span', 'dp-chip', T('Yuk band qilingan')));
                if (!o.readAt) act.appendChild(actionBtn('fa-check', "O'qildi", false, async function () { try { await authed('POST', '/driver-posts/offers/' + o.id + '/read'); loadDriverPosts(); } catch (e) {} }));
                c.appendChild(act);
                box.appendChild(c);
            });
            return box;
        }

        // ===== Yuk xaritasi: yon menyu va pastki navigatsiya uchun yagona kirish nuqtasi =====
        // Haydovchi: harakat jurnali (ELD); fermer/market: jonli xaritali yuklar; admin/dispetcher: yuklar. Kirmagan: haydovchi tanishtiruv sahifasi.
        function openEld() {
            if (sidebar.classList.contains('open')) toggleSidebar();
            const user = currentUser();
            if (!user) return openRolePage('DRIVER');
            const tab = { DRIVER: 'eld', FARMER: 'shipments', MARKET: 'shipments', ADMIN: 'adm-shipments', DISPATCHER: 'dispatch' }[user.role];
            openDashboard(tab);
        }

        // ===== Sticky header: 50px dan ko'p aylantirilsa kichrayadi, tepaga qaytsa asl holiga =====
        (function initStickyHeader() {
            const nav = document.getElementById('main-nav');
            if (!nav) return;
            const ON = 50, OFF = 8; // gisterezis: chegarada titramasligi uchun
            let shrunk = false, ticking = false, delta = 0;
            // Kichrayganda header past bo'lib qoladi: sahifa tarkibi sakramasligi uchun farqni margin bilan qoplaymiz
            const measure = function () {
                const was = shrunk;
                nav.classList.add('nav-measuring'); nav.classList.remove('nav-shrunk'); nav.style.marginBottom = '0px';
                const full = nav.offsetHeight;
                nav.classList.add('nav-shrunk');
                const small = nav.offsetHeight;
                nav.classList.toggle('nav-shrunk', was);
                nav.style.marginBottom = was ? Math.max(0, full - small) + 'px' : '0px';
                void nav.offsetHeight; nav.classList.remove('nav-measuring');
                delta = Math.max(0, full - small);
            };
            const apply = function (y) {
                const next = shrunk ? y > OFF : y > ON;
                if (next === shrunk) return;
                shrunk = next;
                nav.classList.toggle('nav-shrunk', shrunk);
                nav.style.marginBottom = shrunk ? delta + 'px' : '0px';
            };
            const onScroll = function () {
                if (ticking) return;
                ticking = true;
                requestAnimationFrame(function () { ticking = false; apply(window.scrollY || document.documentElement.scrollTop || 0); });
            };
            window.addEventListener('scroll', onScroll, { passive: true });
            window.addEventListener('resize', function () { clearTimeout(initStickyHeader.t); initStickyHeader.t = setTimeout(measure, 150); });
            measure();
            apply(window.scrollY || 0);
            window.addEventListener('load', measure); // shrift/rasmlar yuklangach o'lcham o'zgaradi
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
        })();

        // ===== Mavzu (qorong'i / yorug'): localStorage'da saqlanadi, sahifa chizilishidan oldin <head> skripti o'rnatadi =====
        const THEME_KEY = 'agrargo_theme';
        function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
        function setTheme(t, persist) {
            t = t === 'light' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', t);
            if (persist !== false) { try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* maxfiy rejim */ } }
            const btn = document.getElementById('theme-toggle'), icon = document.getElementById('theme-icon');
            if (btn) { btn.setAttribute('aria-pressed', String(t === 'light')); btn.setAttribute('aria-label', T(t === 'light' ? "Qorong'i rejimga o'tish" : "Yorug' rejimga o'tish")); btn.title = btn.getAttribute('aria-label'); }
            if (icon) icon.className = 'fa-solid text-lg ' + (t === 'light' ? 'fa-moon' : 'fa-sun');
            const meta = document.querySelector('meta[name="theme-color"]');
            if (meta) meta.setAttribute('content', t === 'light' ? '#F5F0EB' : '#064E3B');
            const cs = document.querySelector('meta[name="color-scheme"]');
            if (cs) cs.setAttribute('content', t === 'light' ? ['only', 'light'].join(' ') : 'dark');
            document.dispatchEvent(new CustomEvent('theme:change', { detail: { theme: t } }));
        }
        document.addEventListener('theme:change', function () { // diagrammalar yangi ranglar bilan qayta chiziladi
            try { if (dashboardView.classList.contains('open') && (dashTab === 'overview' || dashTab === 'adm-dashboard')) selectDashTab(dashTab); } catch (e) { /* kabinet yopiq */ }
        });
        (function initTheme() {
            const btn = document.getElementById('theme-toggle');
            if (btn) btn.addEventListener('click', function () { setTheme(currentTheme() === 'light' ? 'dark' : 'light'); });
            document.addEventListener('i18n:change', function () { setTheme(currentTheme(), false); }); // yorliq tilga mos yangilanadi
            document.addEventListener('i18n:change', function () { if (metroBlock) { const keep = metroBlock.value(); metroBlock = null; const slot = document.getElementById('metro-slot'); if (slot) slot.replaceChildren(); if (productModal.classList.contains('open') && window.Metrology) { const f = productForm; metroBlock = window.Metrology.formBlock({ onNet: function (n) { if (n !== null) { f.quantityKg.value = n; f.unit.value = 'kg'; f.unit.dispatchEvent(new Event('change', { bubbles: true })); f.quantityKg.dispatchEvent(new Event('input', { bubbles: true })); } } }); slot.replaceChildren(metroBlock); metroBlock.setValue(keep); } } });
            document.addEventListener('i18n:change', function () { const u = currentUser(); if (u) document.getElementById('auth-nav-avatar').replaceChildren(authInitialNode(u)); }); // kabinet tugmasidagi harf tilga mos
            setTheme(currentTheme(), false);
        })();

        // ===== Logotip havolasi: har doim asosiy sahifaga qaytaradi =====
        (function initLogoLink() {
            const a = document.getElementById('logo-link');
            if (!a) return;
            a.addEventListener('click', function (e) {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // yangi tabda ochish brauzerga qoldiriladi
                const atRoot = /(^|\/)(index\.html)?$/.test(location.pathname);
                if (!atRoot) return; // boshqa sahifada oddiy havola sifatida ishlaydi
                e.preventDefault();
                try { bnCloseOverlays(); } catch (err) { /* ba'zi oynalar hali yaratilmagan */ }
                try { [closeProductModal, closeBookingModal, closeWhModal].forEach(function (fn) { fn(); }); } catch (err) { /* */ }
                if (location.hash) history.replaceState(null, '', location.pathname + location.search);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        })();

        // ===== Interaktiv matematik kataklar: kursor atrofida "fonar" (CSS: .grid-fx, --x/--y) =====
        (function initGridFx() {
            if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
            const hosts = Array.prototype.slice.call(document.querySelectorAll('.grid-fx'));
            if (!hosts.length) return;
            const root = document.documentElement;
            let x = -999, y = -999, raf = 0, on = false;
            const paint = function () { raf = 0; hosts.forEach(function (h) { h.style.setProperty('--x', x + 'px'); h.style.setProperty('--y', y + 'px'); }); };
            window.addEventListener('mousemove', function (e) {
                x = e.clientX; y = e.clientY;
                if (!on) { on = true; root.classList.add('fx-on'); }
                if (!raf) raf = requestAnimationFrame(paint);
            }, { passive: true });
            const off = function () { on = false; root.classList.remove('fx-on'); };
            document.addEventListener('mouseleave', off);
            window.addEventListener('blur', off);
        })();

        // ===== Bosh sarlavha: har 30-40 soniyada shimmer + rang o'zgarishi + porlash =====
        (function initHeroShine() {
            const h = document.getElementById('hero-title');
            if (!h || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
            const grad = h.querySelector('.hero-grad');
            const play = function () {
                const r = h.getBoundingClientRect();
                if (document.hidden || r.bottom < 0 || r.top > window.innerHeight) return; // ko'rinmasa — navbatdagisiga
                h.classList.remove('shine'); void h.offsetWidth; h.classList.add('shine');
            };
            if (grad) grad.addEventListener('animationend', function (e) { if (e.target === grad) h.classList.remove('shine'); });
            const next = function () { setTimeout(function () { play(); next(); }, 30000 + Math.random() * 10000); };
            setTimeout(play, 2500); // yuklangach bir marta ko'rsatiladi
            next();
        })();


        // ===== Mobil header: yig'iladigan qidiruv =====
        (function () {
            const nav = document.getElementById('main-nav');
            const btn = document.getElementById('nav-search-toggle');
            const input = document.getElementById('market-search');
            const set = function (open) {
                nav.classList.toggle('search-open', open);
                btn.setAttribute('aria-expanded', String(open));
                if (open) setTimeout(function () { input.focus(); }, 60);
            };
            btn.addEventListener('click', function () { set(!nav.classList.contains('search-open')); });
            input.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !input.value) set(false); });
            document.getElementById('market-search-btn').addEventListener('click', function () { if (window.innerWidth <= 768 && input.value.trim()) nav.classList.add('search-open'); });
        })();
