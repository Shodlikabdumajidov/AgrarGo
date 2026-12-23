"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramBotService = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const client_1 = require("@prisma/client");
const booking_service_1 = require("../booking/booking.service");
const offer_service_1 = require("../booking/offer.service");
const complaint_service_1 = require("../complaint/complaint.service");
const prisma_service_1 = require("../prisma/prisma.service");
const app_env_module_1 = require("../config/app-env.module");
const manual_payment_service_1 = require("../payment/manual-payment.service");
const deal_service_1 = require("../deal/deal.service");
const partial_service_1 = require("../shipment/partial/partial.service");
const tracking_service_1 = require("../shipment/tracking/tracking.service");
const partial_messages_1 = require("./partial-messages");
const telegram_api_1 = require("./telegram-api");
const telegram_service_1 = require("./telegram.service");
const HELP = "🌾 <b>AgrarGo botiga xush kelibsiz!</b>\n\nXabarnomalarni olish uchun saytdagi <b>Profil → Telegram botni ulash</b> tugmasini bosing va chiqqan havola orqali botga qaytib keling.\n\n"
    + "/unlink — akkauntni bu chatdan uzish\n/help — yordam";
let TelegramBotService = class TelegramBotService {
    constructor(env, api, telegram, prisma, moduleRef) {
        this.env = env;
        this.api = api;
        this.telegram = telegram;
        this.prisma = prisma;
        this.moduleRef = moduleRef;
        this.logger = new common_1.Logger('TelegramBot');
        this.running = false;
        this.abort = new AbortController();
        this.loopDone = Promise.resolve();
    }
    onApplicationBootstrap() {
        if (this.api?.setMenuButton && /^https:\/\//.test(this.env.WEBAPP_URL)) {
            this.api.setMenuButton('AgrarGo', this.env.WEBAPP_URL).catch((e) => this.logger.warn(`setMenuButton: ${e.message}`));
        }
        if (this.api && this.env.TELEGRAM_WEBHOOK_URL) {
            this.api.setWebhook(this.env.TELEGRAM_WEBHOOK_URL, this.env.TELEGRAM_WEBHOOK_SECRET)
                .then(() => this.logger.log('Telegram webhook o\'rnatildi'))
                .catch((e) => this.logger.warn(`setWebhook: ${e.message}`));
            return;
        }
        if (!this.api || !this.env.TELEGRAM_POLLING)
            return;
        this.running = true;
        this.loopDone = this.loop();
        this.logger.log('Telegram bot ishga tushdi (long polling)');
    }
    async onModuleDestroy() {
        this.running = false;
        this.abort.abort();
        await this.loopDone;
    }
    async loop() {
        const api = this.api;
        let offset = 0;
        let backoff = 1000;
        await api.deleteWebhook().catch((e) => this.logger.warn(`deleteWebhook: ${e.message}`));
        while (this.running) {
            try {
                const updates = await api.getUpdates(offset, 25, this.abort.signal);
                backoff = 1000;
                for (const u of updates) {
                    offset = Math.max(offset, u.update_id + 1);
                    await this.handleUpdate(u).catch((e) => this.logger.warn(`update ${u.update_id}: ${e.message}`));
                }
            }
            catch (e) {
                if (!this.running)
                    break;
                this.logger.warn(e instanceof telegram_api_1.TelegramApiError && e.code === 409
                    ? 'Telegram 409: boshqa nusxa ham polling qilmoqda (TELEGRAM_POLLING ni bittasida qoldiring)'
                    : String(e.message ?? e));
                await new Promise((r) => setTimeout(r, backoff));
                backoff = Math.min(backoff * 2, 30_000);
            }
        }
    }
    async handleUpdate(u) {
        if (u.callback_query)
            return this.handleCallback(u.callback_query);
        const live = u.edited_message ?? u.message;
        if (live?.location && live.chat.type === 'private' && this.api)
            return this.handleLocation(live, !!u.edited_message);
        const m = u.message;
        if (!m || m.chat.type !== 'private' || !this.api)
            return;
        if (m.contact)
            return this.handleContact(m);
        if (!m.text)
            return;
        const chatId = String(m.chat.id);
        const match = /^\/([A-Za-z_]+)(?:@\w+)?(?:\s+(\S+))?\s*$/.exec(m.text.trim().slice(0, 200));
        if (!match)
            return this.reply(chatId, HELP);
        const [, cmd, arg] = match;
        switch (cmd.toLowerCase()) {
            case 'start': {
                if (!arg)
                    return this.welcome(chatId);
                if (arg.startsWith(telegram_service_1.OTP_START_PREFIX))
                    return this.otpStart(chatId, arg.slice(telegram_service_1.OTP_START_PREFIX.length));
                const r = await this.telegram.linkByToken(chatId, arg);
                if (r.status === 'linked') {
                    return this.replyWithApp(chatId, `✅ <b>Ulandi!</b>\n${(0, telegram_api_1.escapeHtml)(r.fullName)}, endi bron, to'lov va yuk holati haqidagi xabarlar shu yerga keladi.\n\nUzish: /unlink`);
                }
                if (r.status === 'chat_taken')
                    return this.reply(chatId, "⚠️ Bu Telegram boshqa AgrarGo akkauntiga ulangan. Avval o'sha akkauntdan uzing (/unlink).");
                return this.reply(chatId, "❌ Havola yaroqsiz yoki muddati o'tgan. Saytdagi Profil bo'limidan yangi havola oling.");
            }
            case 'unlink':
            case 'stop':
                return this.reply(chatId, (await this.telegram.unlinkByChat(chatId)) ? '🔕 Akkaunt uzildi. Xabarnomalar kelmaydi.' : "Bu chat hech qanday akkauntga ulanmagan.", undefined, 'remove');
            default:
                return this.reply(chatId, HELP);
        }
    }
    async replyWithApp(chatId, html) {
        const kb = this.miniAppKeyboard();
        await this.reply(chatId, html, undefined, 'remove');
        if (kb)
            await this.reply(chatId, '👇 Ilovani oching:', kb);
    }
    miniAppKeyboard() {
        return /^https:\/\//.test(this.env.WEBAPP_URL) ? [[{ text: '🌾 AgrarGo Ilovasini Ochish', webApp: this.env.WEBAPP_URL }]] : undefined;
    }
    appUrl(hash = '') {
        return /^https:\/\//.test(this.env.WEBAPP_URL) ? this.env.WEBAPP_URL.replace(/#.*$/, '') + hash : null;
    }
    mainMenu() {
        const web = (text, hash = '') => { const u = this.appUrl(hash); return u ? [{ text, webApp: u }] : []; };
        const rows = [
            web('🌾 AgrarGo Ilovasini Ochish'),
            [{ text: '🔐 Kod olish / Raqamni ulash', callback: 'lk:c' }],
        ];
        const market = web('🛒 Mahsulotlar bozori', '#market'), add = web("➕ E'lon joylash", '#add');
        if (market.length || add.length)
            rows.push([...market, ...add]);
        const orders = web('📦 Buyurtmalarim', '#orders');
        if (orders.length)
            rows.push(orders);
        rows.push([{ text: "📞 Qo'llab-quvvatlash", callback: 'sp:h' }]);
        return rows.filter((r) => r.length);
    }
    async welcome(chatId) {
        const user = await this.prisma.user.findFirst({ where: { telegramChatId: chatId, isActive: true }, select: { fullName: true } });
        const text = user
            ? `🌾 <b>Xush kelibsiz, ${(0, telegram_api_1.escapeHtml)(user.fullName)}!</b>\nAkkauntingiz ulangan: bron, to'lov va yuk xabarlari shu yerga keladi. Quyidagi tugmalardan foydalaning 👇`
            : "🌾 <b>AgrarGo botiga xush kelibsiz!</b>\nO'zbekiston fermerlari, marketlar va haydovchilari uchun agro-logistika platformasi.\n\n🔐 Ro'yxatdan o'tishda tasdiqlash kodini shu yerdan olasiz, akkauntingiz ulangach esa xabarnomalar ham keladi. Quyidagi tugmalardan boshlang 👇";
        await this.reply(chatId, text, this.mainMenu(), 'remove');
    }
    async askContact(chatId) {
        const ask = [[{ text: '📱 Raqamni yuborish', requestContact: true }]];
        await this.reply(chatId, "📱 Telefon raqamingizni tasdiqlash uchun pastdagi <b>«Raqamni yuborish»</b> tugmasini bosing.\n\nRo'yxatdan o'tayotgan bo'lsangiz, avval saytda raqamingizni kiriting va <b>«📲 Telegram botdan kod olish»</b> tugmasi orqali shu botga keling.", undefined, ask);
    }
    async otpStart(chatId, token) {
        const r = await this.telegram.otpStart(chatId, token);
        switch (r.status) {
            case 'sent': return this.reply(chatId, "✅ Kod yuborildi. Uni saytdagi oynaga kiriting.", undefined, 'remove');
            case 'need_contact': return this.askContact(chatId);
            case 'cooldown': return this.reply(chatId, "⏳ Kod hozirgina yuborilgan: yuqoridagi xabarni qarang yoki 15 soniyadan so'ng qayta urining.");
            default: return this.reply(chatId, "❌ Havola yaroqsiz yoki muddati o'tgan. Saytda «Kodni qayta yuborish»ni bosing va yangi havoladan foydalaning.");
        }
    }
    async handleContact(m) {
        const chatId = String(m.chat.id);
        const o = await this.telegram.otpByContact(chatId, m.from?.id, m.contact);
        if (o.status === 'sent')
            return this.reply(chatId, "✅ Raqam tasdiqlandi, kod yuborildi. Uni saytdagi oynaga kiriting.", undefined, 'remove');
        if (o.status === 'not_own')
            return this.reply(chatId, "⚠️ Faqat o'zingizning raqamingizni yuborishingiz mumkin (pastdagi tugma orqali).");
        if (o.status === 'phone_mismatch')
            return this.reply(chatId, "⚠️ Bu raqam saytda kiritilgan raqamga mos kelmadi. Saytda to'g'ri raqamni kiriting va yangi havoladan foydalaning.", undefined, 'remove');
        if (o.status === 'cooldown')
            return this.reply(chatId, "⏳ Kod hozirgina yuborilgan: yuqoridagi xabarni qarang.");
        const r = await this.telegram.linkByContact(chatId, m.from?.id, m.contact);
        switch (r.status) {
            case 'linked': return this.replyWithApp(chatId, `✅ <b>Ulandi!</b>\n${(0, telegram_api_1.escapeHtml)(r.fullName)}, endi xabarlar shu yerga keladi.`);
            case 'not_own': return this.reply(chatId, "⚠️ Faqat o'zingizning raqamingizni ulashishingiz mumkin (pastdagi tugma orqali).");
            case 'chat_taken': return this.reply(chatId, "⚠️ Bu Telegram boshqa AgrarGo akkauntiga ulangan. Avval /unlink qiling.");
            default: return this.reply(chatId, "❌ Bu raqam AgrarGo'da topilmadi. Avval saytda ro'yxatdan o'ting, so'ng qayta urinib ko'ring.", undefined, 'remove');
        }
    }
    async handleLocation(m, isEdit) {
        const chatId = String(m.chat.id);
        const loc = m.location;
        const user = await this.prisma.user.findFirst({ where: { telegramChatId: chatId, isActive: true, role: client_1.Role.DRIVER }, select: { driver: { select: { id: true } } } });
        if (!user?.driver) {
            if (!isEdit)
                await this.reply(chatId, "Joylashuv faqat ulangan haydovchi akkauntlari uchun qabul qilinadi. /start orqali akkauntni ulang.");
            return;
        }
        const tracking = this.moduleRef.get(tracking_service_1.TrackingService, { strict: false });
        const ts = (m.edit_date ?? m.date ?? Math.floor(Date.now() / 1000)) * 1000;
        const r = await tracking.ingestTelegram(user.driver.id, loc, new Date(ts));
        if (isEdit)
            return;
        if (r.reason === 'no_active_shipment')
            return this.reply(chatId, "Hozir yo'ldagi (YO'LDA) yukingiz yo'q: joylashuv saqlanmadi. Yukni yuklab yo'lga chiqqach qayta ulashing.");
        if (r.reason === 'rejected')
            return this.reply(chatId, "⚠️ Joylashuv qabul qilinmadi (eski nuqta yoki GPS sakrashi). Telefon GPS'ini tekshirib qayta yuboring.");
        await this.reply(chatId, loc.live_period ? `✅ <b>Jonli joylashuv ulandi</b> (${Math.round(loc.live_period / 3600 * 10) / 10} soat). Mijozlar sizni xaritada ko'rmoqda.` : "✅ Joylashuv saqlandi. Jonli kuzatuv uchun 📎 → Joylashuv → <b>Jonli joylashuvni ulashish</b> ni tanlang.");
    }
    async handleCallback(q) {
        const api = this.api;
        if (!api)
            return;
        const answer = (text, alert = true) => api.answerCallbackQuery(q.id, text, alert).catch((e) => this.logger.warn(`answerCallback: ${e.message}`));
        const chat = q.message?.chat;
        if (chat?.type === 'private' && (q.data === 'lk:c' || q.data === 'sp:h')) {
            await answer('', false);
            if (q.data === 'lk:c')
                return this.askContact(String(chat.id));
            const web = this.env.TELEGRAM_WEB_URL;
            return this.reply(String(chat.id), `📞 <b>Qo'llab-quvvatlash</b>\nSavol yoki muammo bo'lsa saytimizdagi «Profil» bo'limidan murojaat yuboring${web ? `: ${(0, telegram_api_1.escapeHtml)(web)}` : ''}.\n\n/unlink — akkauntni bu chatdan uzish\n/help — yordam`);
        }
        const mp = manual_payment_service_1.MANUAL_CALLBACK.exec(q.data ?? '');
        if (mp) {
            if (!chat)
                return void (await answer("Noma'lum amal"));
            try {
                const manual = this.moduleRef.get(manual_payment_service_1.ManualPaymentService, { strict: false });
                await answer(await manual.decideFromTelegram(String(chat.id), q.from?.id, mp[1] === 'y', mp[2]), false);
            }
            catch (e) {
                const msg = e instanceof common_1.HttpException ? String(e.getResponse()?.message ?? e.message) : null;
                if (!msg)
                    this.logger.warn(`callback ${q.data}: ${e?.message}`);
                await answer((msg ?? "Xatolik yuz berdi. Keyinroq urinib ko'ring.").slice(0, 190));
            }
            return;
        }
        const dp = deal_service_1.DEAL_CALLBACK.exec(q.data ?? '');
        if (dp) {
            if (!chat)
                return void (await answer("Noma'lum amal"));
            try {
                const deals = this.moduleRef.get(deal_service_1.DealService, { strict: false });
                await answer(await deals.decideFromTelegram(String(chat.id), q.from?.id, dp[1] === 'y', dp[2]), false);
            }
            catch (e) {
                const msg = e instanceof common_1.HttpException ? String(e.getResponse()?.message ?? e.message) : null;
                if (!msg)
                    this.logger.warn(`callback ${q.data}: ${e?.message}`);
                await answer((msg ?? "Xatolik yuz berdi. Keyinroq urinib ko'ring.").slice(0, 190));
            }
            return;
        }
        const m = /^(bk|of|oc|cp|pa):([a-z]):([0-9a-f-]{36})$/.exec(q.data ?? '');
        if (!chat || chat.type !== 'private' || !m)
            return void (await answer("Noma'lum amal"));
        const chatId = String(chat.id);
        const user = await this.prisma.user.findFirst({ where: { telegramChatId: chatId, isActive: true }, include: { farmer: true, market: true } });
        if (!user)
            return void (await answer("Bu chat AgrarGo akkauntiga ulanmagan. Profil → Telegram botni ulash."));
        const [, kind, act, id] = m;
        try {
            let done = '';
            if (kind === 'bk' && user.farmer) {
                const bookings = this.moduleRef.get(booking_service_1.BookingService, { strict: false });
                if (act === 'a') {
                    await bookings.approve(user.farmer.id, id);
                    done = '✅ Bron tasdiqlandi';
                }
                else {
                    await bookings.reject(user.farmer.id, id);
                    done = '❌ Bron rad etildi';
                }
            }
            else if (kind === 'of' && user.farmer) {
                const offers = this.moduleRef.get(offer_service_1.OfferService, { strict: false });
                if (act === 'a') {
                    await offers.farmerAccept(user.farmer.id, id);
                    done = '✅ Taklif tasdiqlandi: bron yaratildi';
                }
                else {
                    await offers.farmerReject(user.farmer.id, id);
                    done = '❌ Taklif rad etildi';
                }
            }
            else if (kind === 'oc' && user.market) {
                const offers = this.moduleRef.get(offer_service_1.OfferService, { strict: false });
                if (act === 'a') {
                    await offers.marketAcceptCounter(user.market.id, id);
                    done = '✅ Qarshi taklif qabul qilindi: bron yaratildi';
                }
                else {
                    await offers.marketCancel(user.market.id, id);
                    done = '❌ Taklif bekor qilindi';
                }
            }
            else if (kind === 'pa' && user.farmer) {
                const partial = this.moduleRef.get(partial_service_1.PartialService, { strict: false });
                const msgs = partial_messages_1.PARTIAL_CALLBACK[(0, partial_messages_1.normLang)(user.language)];
                if (act === 'y') {
                    await partial.confirm({ id: user.id, role: user.role, farmer: user.farmer }, id);
                    done = msgs.confirmed;
                }
                else {
                    await partial.dispute({ id: user.id, role: user.role, farmer: user.farmer }, id);
                    done = msgs.disputed;
                }
            }
            else if (kind === 'cp' && (user.role === client_1.Role.DISPATCHER || (user.role === client_1.Role.ADMIN && ['SUPER_ADMIN', 'SAFETY_ADMIN'].includes(user.adminRole)))) {
                const complaints = this.moduleRef.get(complaint_service_1.ComplaintService, { strict: false });
                const decision = act === 'u' ? 'UPHELD' : act === 'p' ? 'PARTIAL' : 'REJECTED';
                await complaints.decide({ id: user.id, role: user.role }, id, decision);
                done = decision === 'UPHELD' ? "✅ To'liq asosli: +1 ★" : decision === 'PARTIAL' ? '✅ Qisman asosli: +0.5 ★' : '✅ Asossiz: rad etildi';
            }
            else
                throw new common_1.ForbiddenException("Bu amal sizning rolingiz uchun emas");
            if (q.message)
                await api.clearKeyboard(chatId, q.message.message_id).catch(() => undefined);
            await answer(done, false);
            await this.reply(chatId, `<b>${(0, telegram_api_1.escapeHtml)(done)}</b>`);
        }
        catch (e) {
            const msg = e instanceof common_1.HttpException ? String(e.getResponse()?.message ?? e.message) : null;
            if (!msg)
                this.logger.warn(`callback ${q.data}: ${e?.message}`);
            if (e instanceof common_1.ConflictException || e instanceof common_1.NotFoundException)
                if (q.message)
                    await api.clearKeyboard(chatId, q.message.message_id).catch(() => undefined);
            await answer((msg ?? 'Xatolik yuz berdi. Keyinroq urinib ko\'ring.').slice(0, 190));
        }
    }
    async reply(chatId, html, keyboard, replyKeyboard) {
        await this.api.sendMessage(chatId, html, keyboard, replyKeyboard).catch((e) => this.logger.warn(`reply: ${e.message}`));
    }
};
exports.TelegramBotService = TelegramBotService;
exports.TelegramBotService = TelegramBotService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __param(1, (0, common_1.Inject)(telegram_api_1.TELEGRAM_API)),
    __metadata("design:paramtypes", [Object, Object, telegram_service_1.TelegramService,
        prisma_service_1.PrismaService,
        core_1.ModuleRef])
], TelegramBotService);
//# sourceMappingURL=telegram-bot.service.js.map