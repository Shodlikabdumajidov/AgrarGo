import { ConflictException, ForbiddenException, HttpException, Inject, Injectable, Logger, NotFoundException, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { Role } from '@prisma/client';
import { BookingService } from '../booking/booking.service';
import { OfferService } from '../booking/offer.service';
import { ComplaintService } from '../complaint/complaint.service';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { MANUAL_CALLBACK, ManualPaymentService } from '../payment/manual-payment.service';
import { DEAL_CALLBACK, DealService } from '../deal/deal.service';
import { PartialService } from '../shipment/partial/partial.service';
import { TrackingService } from '../shipment/tracking/tracking.service';
import { normLang, PARTIAL_CALLBACK } from './partial-messages';
import { escapeHtml, TELEGRAM_API, TelegramApi, TelegramApiError, TelegramButton, TelegramCallbackQuery, TelegramKeyboard, TelegramMessage, TelegramReplyKeyboard, TelegramUpdate } from './telegram-api';
import { OTP_START_PREFIX, TelegramService } from './telegram.service';

const HELP =
  "🌾 <b>AgrarGo botiga xush kelibsiz!</b>\n\nXabarnomalarni olish uchun saytdagi <b>Profil → Telegram botni ulash</b> tugmasini bosing va chiqqan havola orqali botga qaytib keling.\n\n"
  + "/unlink — akkauntni bu chatdan uzish\n/help — yordam";

/** Bot buyruqlari: `/start <token>`, `/unlink`, `/help`. Faqat shaxsiy (private) chatlar. */
@Injectable()
export class TelegramBotService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('TelegramBot');
  private running = false;
  private abort = new AbortController();
  private loopDone: Promise<void> = Promise.resolve();

  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    @Inject(TELEGRAM_API) private readonly api: TelegramApi | null,
    private readonly telegram: TelegramService,
    private readonly prisma: PrismaService,
    private readonly moduleRef: ModuleRef,
  ) {}

  onApplicationBootstrap() {
    // Chap pastki menyu tugmasi Mini App'ni ochadi (https bo'lsa)
    if (this.api?.setMenuButton && /^https:\/\//.test(this.env.WEBAPP_URL)) {
      this.api.setMenuButton('AgrarGo', this.env.WEBAPP_URL).catch((e) => this.logger.warn(`setMenuButton: ${e.message}`));
    }
    if (this.api && this.env.TELEGRAM_WEBHOOK_URL) {
      // Webhook rejimi: polling yo'q; Telegram yangilanishlarni POST /telegram/webhook ga yuboradi
      this.api.setWebhook(this.env.TELEGRAM_WEBHOOK_URL, this.env.TELEGRAM_WEBHOOK_SECRET)
        .then(() => this.logger.log('Telegram webhook o\'rnatildi'))
        .catch((e) => this.logger.warn(`setWebhook: ${e.message}`));
      return;
    }
    if (!this.api || !this.env.TELEGRAM_POLLING) return;
    this.running = true;
    this.loopDone = this.loop();
    this.logger.log('Telegram bot ishga tushdi (long polling)');
  }

  async onModuleDestroy() {
    this.running = false;
    this.abort.abort();
    await this.loopDone;
  }

  private async loop() {
    const api = this.api!;
    let offset = 0;
    let backoff = 1000;
    // Webhook o'rnatilgan bo'lsa getUpdates 409 qaytaradi: polling rejimiga o'tishdan oldin olib tashlanadi
    await api.deleteWebhook().catch((e) => this.logger.warn(`deleteWebhook: ${e.message}`));
    while (this.running) {
      try {
        const updates = await api.getUpdates(offset, 25, this.abort.signal);
        backoff = 1000;
        for (const u of updates) {
          offset = Math.max(offset, u.update_id + 1);
          await this.handleUpdate(u).catch((e) => this.logger.warn(`update ${u.update_id}: ${e.message}`));
        }
      } catch (e: any) {
        if (!this.running) break;
        this.logger.warn(e instanceof TelegramApiError && e.code === 409
          ? 'Telegram 409: boshqa nusxa ham polling qilmoqda (TELEGRAM_POLLING ni bittasida qoldiring)'
          : String(e.message ?? e));
        await new Promise((r) => setTimeout(r, backoff));
        backoff = Math.min(backoff * 2, 30_000);
      }
    }
  }

  async handleUpdate(u: TelegramUpdate): Promise<void> {
    if (u.callback_query) return this.handleCallback(u.callback_query);
    // Jonli joylashuv: dastlabki xabar (message.location) va keyingi har bir yangilanish (edited_message.location, har 5–15 soniyada)
    const live = u.edited_message ?? u.message;
    if (live?.location && live.chat.type === 'private' && this.api) return this.handleLocation(live, !!u.edited_message);
    const m = u.message;
    if (!m || m.chat.type !== 'private' || !this.api) return;
    if (m.contact) return this.handleContact(m);
    if (!m.text) return;
    const chatId = String(m.chat.id);
    const match = /^\/([A-Za-z_]+)(?:@\w+)?(?:\s+(\S+))?\s*$/.exec(m.text.trim().slice(0, 200));
    if (!match) return this.reply(chatId, HELP);
    const [, cmd, arg] = match;
    switch (cmd.toLowerCase()) {
      case 'start': {
        if (!arg) return this.welcome(chatId);
        if (arg.startsWith(OTP_START_PREFIX)) return this.otpStart(chatId, arg.slice(OTP_START_PREFIX.length));
        const r = await this.telegram.linkByToken(chatId, arg);
        if (r.status === 'linked') {
          return this.replyWithApp(chatId, `✅ <b>Ulandi!</b>\n${escapeHtml(r.fullName)}, endi bron, to'lov va yuk holati haqidagi xabarlar shu yerga keladi.\n\nUzish: /unlink`);
        }
        if (r.status === 'chat_taken') return this.reply(chatId, "⚠️ Bu Telegram boshqa AgrarGo akkauntiga ulangan. Avval o'sha akkauntdan uzing (/unlink).");
        return this.reply(chatId, "❌ Havola yaroqsiz yoki muddati o'tgan. Saytdagi Profil bo'limidan yangi havola oling.");
      }
      case 'unlink':
      case 'stop':
        return this.reply(chatId, (await this.telegram.unlinkByChat(chatId)) ? '🔕 Akkaunt uzildi. Xabarnomalar kelmaydi.' : "Bu chat hech qanday akkauntga ulanmagan.", undefined, 'remove');
      default:
        return this.reply(chatId, HELP);
    }
  }

  /** Xabar + (bor bo'lsa) pastki klaviaturani olib tashlash, so'ng alohida xabarda Mini App tugmasi (Telegram bitta xabarga bitta klaviatura beradi) */
  private async replyWithApp(chatId: string, html: string) {
    const kb = this.miniAppKeyboard();
    await this.reply(chatId, html, undefined, 'remove');
    if (kb) await this.reply(chatId, '👇 Ilovani oching:', kb);
  }

  /** Mini App'ni ochuvchi inline tugma (WEBAPP_URL https bo'lsagina) */
  private miniAppKeyboard(): TelegramKeyboard | undefined {
    return /^https:\/\//.test(this.env.WEBAPP_URL) ? [[{ text: '🌾 AgrarGo Ilovasini Ochish', webApp: this.env.WEBAPP_URL }]] : undefined;
  }

  /** Mini App ichidagi bo'limga (`#market`, `#add`, `#orders`) olib boruvchi web_app tugmasi (faqat https) */
  private appUrl(hash = ''): string | null {
    return /^https:\/\//.test(this.env.WEBAPP_URL) ? this.env.WEBAPP_URL.replace(/#.*$/, '') + hash : null;
  }

  /** Asosiy menyu (Inline Keyboard): Mini App bo'limlari, kod olish/raqamni ulash va qo'llab-quvvatlash */
  private mainMenu(): TelegramKeyboard {
    const web = (text: string, hash = ''): TelegramButton[] => { const u = this.appUrl(hash); return u ? [{ text, webApp: u }] : []; };
    const rows: TelegramKeyboard = [
      web('🌾 AgrarGo Ilovasini Ochish'),
      [{ text: '🔐 Kod olish / Raqamni ulash', callback: 'lk:c' }],
    ];
    const market = web('🛒 Mahsulotlar bozori', '#market'), add = web("➕ E'lon joylash", '#add');
    if (market.length || add.length) rows.push([...market, ...add]);
    const orders = web('📦 Buyurtmalarim', '#orders');
    if (orders.length) rows.push(orders);
    rows.push([{ text: "📞 Qo'llab-quvvatlash", callback: 'sp:h' }]);
    return rows.filter((r) => r.length);
  }

  /** `/start` (parametrsiz): bitta xush kelibsiz xabari + Inline Keyboard tugmalari */
  private async welcome(chatId: string) {
    const user = await this.prisma.user.findFirst({ where: { telegramChatId: chatId, isActive: true }, select: { fullName: true } });
    const text = user
      ? `🌾 <b>Xush kelibsiz, ${escapeHtml(user.fullName)}!</b>\nAkkauntingiz ulangan: bron, to'lov va yuk xabarlari shu yerga keladi. Quyidagi tugmalardan foydalaning 👇`
      : "🌾 <b>AgrarGo botiga xush kelibsiz!</b>\nO'zbekiston fermerlari, marketlar va haydovchilari uchun agro-logistika platformasi.\n\n🔐 Ro'yxatdan o'tishda tasdiqlash kodini shu yerdan olasiz, akkauntingiz ulangach esa xabarnomalar ham keladi. Quyidagi tugmalardan boshlang 👇";
    await this.reply(chatId, text, this.mainMenu(), 'remove');
  }

  /** `🔐 Kod olish / Raqamni ulash` tugmasi: kontakt so'rash klaviaturasi */
  private async askContact(chatId: string) {
    const ask: TelegramReplyKeyboard = [[{ text: '📱 Raqamni yuborish', requestContact: true }]];
    await this.reply(chatId, "📱 Telefon raqamingizni tasdiqlash uchun pastdagi <b>«Raqamni yuborish»</b> tugmasini bosing.\n\nRo'yxatdan o'tayotgan bo'lsangiz, avval saytda raqamingizni kiriting va <b>«📲 Telegram botdan kod olish»</b> tugmasi orqali shu botga keling.", undefined, ask);
  }

  /** Saytdagi `📲 Telegram botdan kod olish` havolasi (`/start otp_<token>`) */
  private async otpStart(chatId: string, token: string) {
    const r = await this.telegram.otpStart(chatId, token);
    switch (r.status) {
      case 'sent': return this.reply(chatId, "✅ Kod yuborildi. Uni saytdagi oynaga kiriting.", undefined, 'remove');
      case 'need_contact': return this.askContact(chatId);
      case 'cooldown': return this.reply(chatId, "⏳ Kod hozirgina yuborilgan: yuqoridagi xabarni qarang yoki 15 soniyadan so'ng qayta urining.");
      default: return this.reply(chatId, "❌ Havola yaroqsiz yoki muddati o'tgan. Saytda «Kodni qayta yuborish»ni bosing va yangi havoladan foydalaning.");
    }
  }

  /** Telefon raqamni ulashish (request_contact): faqat o'z kontakti qabul qilinadi */
  private async handleContact(m: TelegramMessage) {
    const chatId = String(m.chat.id);
    // Ro'yxatdan o'tish kodi kutilayotgan bo'lsa: avval shu oqim (raqam saytdagi bilan solishtiriladi), kod chatga yuboriladi
    const o = await this.telegram.otpByContact(chatId, m.from?.id, m.contact!);
    if (o.status === 'sent') return this.reply(chatId, "✅ Raqam tasdiqlandi, kod yuborildi. Uni saytdagi oynaga kiriting.", undefined, 'remove');
    if (o.status === 'not_own') return this.reply(chatId, "⚠️ Faqat o'zingizning raqamingizni yuborishingiz mumkin (pastdagi tugma orqali).");
    if (o.status === 'phone_mismatch') return this.reply(chatId, "⚠️ Bu raqam saytda kiritilgan raqamga mos kelmadi. Saytda to'g'ri raqamni kiriting va yangi havoladan foydalaning.", undefined, 'remove');
    if (o.status === 'cooldown') return this.reply(chatId, "⏳ Kod hozirgina yuborilgan: yuqoridagi xabarni qarang.");
    const r = await this.telegram.linkByContact(chatId, m.from?.id, m.contact!);
    switch (r.status) {
      case 'linked': return this.replyWithApp(chatId, `✅ <b>Ulandi!</b>\n${escapeHtml(r.fullName)}, endi xabarlar shu yerga keladi.`);
      case 'not_own': return this.reply(chatId, "⚠️ Faqat o'zingizning raqamingizni ulashishingiz mumkin (pastdagi tugma orqali).");
      case 'chat_taken': return this.reply(chatId, "⚠️ Bu Telegram boshqa AgrarGo akkauntiga ulangan. Avval /unlink qiling.");
      default: return this.reply(chatId, "❌ Bu raqam AgrarGo'da topilmadi. Avval saytda ro'yxatdan o'ting, so'ng qayta urinib ko'ring.", undefined, 'remove');
    }
  }

  /**
   * Haydovchining joylashuvi: message.location (dastlabki / bir martalik) va edited_message.location (jonli yangilanish).
   * Faqat ulangan HAYDOVCHI akkauntidan; koordinata uning yo'ldagi yuklariga yoziladi va real vaqtda tarqatiladi.
   */
  private async handleLocation(m: TelegramMessage, isEdit: boolean) {
    const chatId = String(m.chat.id);
    const loc = m.location!;
    const user = await this.prisma.user.findFirst({ where: { telegramChatId: chatId, isActive: true, role: Role.DRIVER }, select: { driver: { select: { id: true } } } });
    if (!user?.driver) {
      if (!isEdit) await this.reply(chatId, "Joylashuv faqat ulangan haydovchi akkauntlari uchun qabul qilinadi. /start orqali akkauntni ulang.");
      return;
    }
    const tracking = this.moduleRef.get(TrackingService, { strict: false });
    const ts = (m.edit_date ?? m.date ?? Math.floor(Date.now() / 1000)) * 1000;
    const r = await tracking.ingestTelegram(user.driver.id, loc, new Date(ts));
    if (isEdit) return; // jonli yangilanishlarga javob yozilmaydi (spam bo'lmasin)
    if (r.reason === 'no_active_shipment') return this.reply(chatId, "Hozir yo'ldagi (YO'LDA) yukingiz yo'q: joylashuv saqlanmadi. Yukni yuklab yo'lga chiqqach qayta ulashing.");
    if (r.reason === 'rejected') return this.reply(chatId, "⚠️ Joylashuv qabul qilinmadi (eski nuqta yoki GPS sakrashi). Telefon GPS'ini tekshirib qayta yuboring.");
    await this.reply(chatId, loc.live_period ? `✅ <b>Jonli joylashuv ulandi</b> (${Math.round(loc.live_period / 3600 * 10) / 10} soat). Mijozlar sizni xaritada ko'rmoqda.` : "✅ Joylashuv saqlandi. Jonli kuzatuv uchun 📎 → Joylashuv → <b>Jonli joylashuvni ulashish</b> ni tanlang.");
  }

  // ---------- Inline tugmalar (tezkor amallar) ----------

  /**
   * callback_data: `<amal>:<qaror>:<id>`
   *   bk:a|r  — fermer: bronni tasdiqlash / rad etish
   *   of:a|r  — fermer: narx taklifini tasdiqlash / rad etish
   *   oc:a|r  — market: fermerning qarshi taklifini qabul qilish / rad etish
   *   cp:u|p|r — dispetcher/admin: shikoyat qarori (to'liq asosli / qisman / asossiz)
   * Amal faqat shu chat ulangan faol foydalanuvchi nomidan va xizmatlarning o'z huquq tekshiruvlari bilan bajariladi.
   */
  async handleCallback(q: TelegramCallbackQuery): Promise<void> {
    const api = this.api;
    if (!api) return;
    const answer = (text: string, alert = true) => api.answerCallbackQuery(q.id, text, alert).catch((e) => this.logger.warn(`answerCallback: ${e.message}`));
    const chat = q.message?.chat;
    if (chat?.type === 'private' && (q.data === 'lk:c' || q.data === 'sp:h')) {
      await answer('', false);
      if (q.data === 'lk:c') return this.askContact(String(chat.id));
      const web = this.env.TELEGRAM_WEB_URL;
      return this.reply(String(chat.id), `📞 <b>Qo'llab-quvvatlash</b>\nSavol yoki muammo bo'lsa saytimizdagi «Profil» bo'limidan murojaat yuboring${web ? `: ${escapeHtml(web)}` : ''}.\n\n/unlink — akkauntni bu chatdan uzish\n/help — yordam`);
    }
    // Qo'lda to'lov cheki: faqat administratorlar guruhi/kanalidan (ADMIN_PAYMENTS_CHAT_ID) tasdiqlanadi yoki rad etiladi
    const mp = MANUAL_CALLBACK.exec(q.data ?? '');
    if (mp) {
      if (!chat) return void (await answer("Noma'lum amal"));
      try {
        const manual = this.moduleRef.get(ManualPaymentService, { strict: false });
        await answer(await manual.decideFromTelegram(String(chat.id), q.from?.id, mp[1] === 'y', mp[2]), false);
      } catch (e: any) {
        const msg = e instanceof HttpException ? String((e.getResponse() as any)?.message ?? e.message) : null;
        if (!msg) this.logger.warn(`callback ${q.data}: ${e?.message}`);
        await answer((msg ?? "Xatolik yuz berdi. Keyinroq urinib ko'ring.").slice(0, 190));
      }
      return;
    }
    const dp = DEAL_CALLBACK.exec(q.data ?? '');
    if (dp) {
      if (!chat) return void (await answer("Noma'lum amal"));
      try {
        const deals = this.moduleRef.get(DealService, { strict: false });
        await answer(await deals.decideFromTelegram(String(chat.id), q.from?.id, dp[1] === 'y', dp[2]), false);
      } catch (e: any) {
        const msg = e instanceof HttpException ? String((e.getResponse() as any)?.message ?? e.message) : null;
        if (!msg) this.logger.warn(`callback ${q.data}: ${e?.message}`);
        await answer((msg ?? "Xatolik yuz berdi. Keyinroq urinib ko'ring.").slice(0, 190));
      }
      return;
    }
    const m = /^(bk|of|oc|cp|pa):([a-z]):([0-9a-f-]{36})$/.exec(q.data ?? '');
    if (!chat || chat.type !== 'private' || !m) return void (await answer("Noma'lum amal"));
    const chatId = String(chat.id);
    const user = await this.prisma.user.findFirst({ where: { telegramChatId: chatId, isActive: true }, include: { farmer: true, market: true } });
    if (!user) return void (await answer("Bu chat AgrarGo akkauntiga ulanmagan. Profil → Telegram botni ulash."));
    const [, kind, act, id] = m;
    try {
      let done = '';
      if (kind === 'bk' && user.farmer) {
        const bookings = this.moduleRef.get(BookingService, { strict: false });
        if (act === 'a') { await bookings.approve(user.farmer.id, id); done = '✅ Bron tasdiqlandi'; }
        else { await bookings.reject(user.farmer.id, id); done = '❌ Bron rad etildi'; }
      } else if (kind === 'of' && user.farmer) {
        const offers = this.moduleRef.get(OfferService, { strict: false });
        if (act === 'a') { await offers.farmerAccept(user.farmer.id, id); done = '✅ Taklif tasdiqlandi: bron yaratildi'; }
        else { await offers.farmerReject(user.farmer.id, id); done = '❌ Taklif rad etildi'; }
      } else if (kind === 'oc' && user.market) {
        const offers = this.moduleRef.get(OfferService, { strict: false });
        if (act === 'a') { await offers.marketAcceptCounter(user.market.id, id); done = '✅ Qarshi taklif qabul qilindi: bron yaratildi'; }
        else { await offers.marketCancel(user.market.id, id); done = '❌ Taklif bekor qilindi'; }
      } else if (kind === 'pa' && user.farmer) {
        // Qisman qabul: fermer chatning o'zida «Roziman» yoki «E'tiroz» bosadi
        const partial = this.moduleRef.get(PartialService, { strict: false });
        const msgs = PARTIAL_CALLBACK[normLang(user.language)];
        if (act === 'y') { await partial.confirm({ id: user.id, role: user.role, farmer: user.farmer }, id); done = msgs.confirmed; }
        else { await partial.dispute({ id: user.id, role: user.role, farmer: user.farmer }, id); done = msgs.disputed; }
      } else if (kind === 'cp' && (user.role === Role.DISPATCHER || (user.role === Role.ADMIN && ['SUPER_ADMIN', 'SAFETY_ADMIN'].includes(user.adminRole)))) {
        const complaints = this.moduleRef.get(ComplaintService, { strict: false });
        const decision = act === 'u' ? 'UPHELD' : act === 'p' ? 'PARTIAL' : 'REJECTED';
        await complaints.decide({ id: user.id, role: user.role }, id, decision);
        done = decision === 'UPHELD' ? "✅ To'liq asosli: +1 ★" : decision === 'PARTIAL' ? '✅ Qisman asosli: +0.5 ★' : '✅ Asossiz: rad etildi';
      } else throw new ForbiddenException("Bu amal sizning rolingiz uchun emas");
      if (q.message) await api.clearKeyboard(chatId, q.message.message_id).catch(() => undefined);
      await answer(done, false);
      await this.reply(chatId, `<b>${escapeHtml(done)}</b>`);
    } catch (e: any) {
      // Biznes qoidasi xatosi (allaqachon ko'rib chiqilgan, topilmadi va h.k.) foydalanuvchiga qisqa ko'rsatiladi; boshqa xatolar jurnalga
      const msg = e instanceof HttpException ? String((e.getResponse() as any)?.message ?? e.message) : null;
      if (!msg) this.logger.warn(`callback ${q.data}: ${e?.message}`);
      if (e instanceof ConflictException || e instanceof NotFoundException) if (q.message) await api.clearKeyboard(chatId, q.message.message_id).catch(() => undefined);
      await answer((msg ?? 'Xatolik yuz berdi. Keyinroq urinib ko\'ring.').slice(0, 190));
    }
  }

  private async reply(chatId: string, html: string, keyboard?: TelegramKeyboard, replyKeyboard?: TelegramReplyKeyboard) {
    await this.api!.sendMessage(chatId, html, keyboard, replyKeyboard).catch((e) => this.logger.warn(`reply: ${e.message}`));
  }
}
