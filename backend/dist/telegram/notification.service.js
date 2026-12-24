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
exports.NotificationService = exports.NOTIFY_MAX_ATTEMPTS = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const partial_messages_1 = require("./partial-messages");
const telegram_api_1 = require("./telegram-api");
const num = (n) => Number(n).toLocaleString('ru-RU', { maximumFractionDigits: 2 });
exports.NOTIFY_MAX_ATTEMPTS = 3;
const NOTIFY_STALE_MS = 5 * 60_000;
const som = (n) => `${num(n)} so'm`;
let NotificationService = class NotificationService {
    constructor(prisma, api, env) {
        this.prisma = prisma;
        this.api = api;
        this.env = env;
        this.logger = new common_1.Logger('Notify');
        this.pending = new Set();
    }
    miniApp(label = '🗺 AgrarGo ilovasini ochish') {
        return /^https:\/\//.test(this.env.WEBAPP_URL) ? [[{ text: label, webApp: this.env.WEBAPP_URL }]] : [];
    }
    web(label = '📲 Kabinetni ochish') {
        return /^https:\/\//.test(this.env.TELEGRAM_WEB_URL) ? [[{ text: label, url: this.env.TELEGRAM_WEB_URL }]] : [];
    }
    async flush() {
        while (this.pending.size)
            await Promise.allSettled([...this.pending]);
    }
    run(job) {
        if (!this.api)
            return;
        const p = job()
            .catch((e) => this.logger.warn(`xabarnoma yuborilmadi: ${String(e?.message ?? e).slice(0, 200)}`))
            .finally(() => this.pending.delete(p));
        this.pending.add(p);
    }
    async sendTo(userIds, text, keyboard, reply) {
        const ids = [...new Set(userIds.filter((x) => !!x))];
        if (!ids.length)
            return;
        const users = await this.prisma.user.findMany({ where: { id: { in: ids }, isActive: true, telegramChatId: { not: null } }, select: { id: true, telegramChatId: true } });
        const results = await Promise.allSettled(users.map(async (u) => {
            try {
                await this.api.sendMessage(u.telegramChatId, text, keyboard?.length ? keyboard : undefined, reply);
            }
            catch (e) {
                if (e instanceof telegram_api_1.TelegramApiError && (e.code === 403 || (e.code === 400 && /chat not found/i.test(e.description)))) {
                    await this.prisma.user.updateMany({ where: { id: u.id, telegramChatId: u.telegramChatId }, data: { telegramChatId: null, telegramLinkedAt: null } });
                }
                else
                    throw e;
            }
        }));
        const failed = results.find((r) => r.status === 'rejected');
        if (failed)
            throw failed.reason;
    }
    async sendOnce(entityType, entityId, event, userIds, text, keyboard) {
        if (!this.api)
            return 0;
        const ids = [...new Set(userIds.filter((x) => !!x))];
        let sent = 0;
        const payload = { text, ...(keyboard?.length ? { keyboard } : {}) };
        await Promise.allSettled(ids.map(async (recipientId) => {
            const idempotencyKey = `${entityType}:${entityId}:${event}:${recipientId}`;
            try {
                await this.prisma.notificationLog.create({ data: { idempotencyKey, entityType, entityId, event, recipientId, status: client_1.NotificationStatus.PENDING, payload } });
            }
            catch (e) {
                if (!(e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002'))
                    throw e;
                const claimed = await this.prisma.notificationLog.updateMany({
                    where: { idempotencyKey, OR: [
                            { status: client_1.NotificationStatus.FAILED, attempts: { lt: exports.NOTIFY_MAX_ATTEMPTS } },
                            { status: client_1.NotificationStatus.PENDING, updatedAt: { lt: new Date(Date.now() - NOTIFY_STALE_MS) } },
                        ] },
                    data: { status: client_1.NotificationStatus.PENDING, payload },
                });
                if (claimed.count === 0)
                    return;
            }
            if (await this.deliver(idempotencyKey, [recipientId], text, keyboard))
                sent++;
        }));
        return sent;
    }
    async deliver(idempotencyKey, userIds, text, keyboard) {
        try {
            await this.sendTo(userIds, text, keyboard);
            await this.prisma.notificationLog.updateMany({ where: { idempotencyKey }, data: { status: client_1.NotificationStatus.SENT, sentAt: new Date(), lastError: null } });
            return true;
        }
        catch (e) {
            const msg = String(e?.message ?? e).slice(0, 500);
            await this.prisma.notificationLog.updateMany({ where: { idempotencyKey }, data: { status: client_1.NotificationStatus.FAILED, attempts: { increment: 1 }, lastError: msg } }).catch(() => undefined);
            this.logger.warn(`notification ${idempotencyKey} FAILED: ${msg}`);
            return false;
        }
    }
    async retryFailed(opts = {}) {
        const limit = Math.min(Math.max(opts.limit ?? 100, 1), 500);
        const rows = await this.prisma.notificationLog.findMany({
            where: { status: client_1.NotificationStatus.FAILED, ...(opts.ids?.length && { id: { in: opts.ids } }), ...(!opts.force && { attempts: { lt: exports.NOTIFY_MAX_ATTEMPTS } }) },
            orderBy: { createdAt: 'asc' }, take: limit,
        });
        const out = { retried: 0, sent: 0, failed: 0, skipped: 0 };
        for (const r of rows) {
            const pl = r.payload;
            if (!pl?.text) {
                out.skipped++;
                continue;
            }
            const claimed = await this.prisma.notificationLog.updateMany({ where: { id: r.id, status: client_1.NotificationStatus.FAILED }, data: { status: client_1.NotificationStatus.PENDING, ...(opts.force && { attempts: 0 }) } });
            if (claimed.count === 0) {
                out.skipped++;
                continue;
            }
            out.retried++;
            if (await this.deliver(r.idempotencyKey, [r.recipientId], pl.text, pl.keyboard))
                out.sent++;
            else
                out.failed++;
        }
        return out;
    }
    failedList(limit = 100) {
        return this.prisma.notificationLog.findMany({ where: { status: client_1.NotificationStatus.FAILED }, orderBy: { updatedAt: 'desc' }, take: Math.min(limit, 500),
            select: { id: true, idempotencyKey: true, entityType: true, entityId: true, event: true, recipientId: true, attempts: true, lastError: true, createdAt: true, updatedAt: true } });
    }
    dealEvent(dealId, event, extra = {}) {
        this.run(async () => {
            const d = await this.prisma.booking.findUnique({ where: { id: dealId }, select: { quantityKg: true, product: { select: { name: true, farmer: { select: { userId: true } } } }, market: { select: { userId: true } } } });
            if (!d)
                return;
            const f = d.product.farmer.userId, m = d.market.userId, p = `«${(0, telegram_api_1.escapeHtml)(d.product.name)}» — ${num(d.quantityKg)} kg`;
            const note = extra.note ? `
Sabab: ${(0, telegram_api_1.escapeHtml)(extra.note)}` : '';
            switch (event) {
                case 'DEPOSIT_APPROVED':
                    await this.sendOnce('booking', dealId, event, [f, m], `✅ <b>Bo'nak tasdiqlandi</b>
${p}
Fermer yukni yuklab, dalil rasmlarini yuboradi.`);
                    break;
                case 'DEAL_CANCELLED':
                    await this.sendOnce('booking', dealId, event, [f, m], `🚫 <b>Bitim bekor qilindi</b>
${p}${note}${extra.refund ? `
Xaridor to'lagan ${som(extra.refund)} operator tomonidan qo'lda qaytariladi.` : ''}`);
                    break;
                case 'BOOKING_EXPIRED':
                    await this.sendOnce('booking', dealId, event, [f, m], `⏱ <b>Bron avtomatik bekor qilindi</b>
${p}
Fermer ${extra.hours ?? 12} soat ichida javob bermagani uchun bron avtomatik bekor qilindi.`);
                    break;
                case 'MANUAL_REFUND_DONE':
                    await this.sendOnce('booking', dealId, event, [m], `💸 <b>Mablag' qaytarildi</b>
${p}
Qaytarilgan summa: ${som(extra.refund ?? 0)}.${note}`);
                    break;
                case 'FINAL_APPROVED':
                    await this.sendOnce('booking', dealId, event, [f, m], `✅ <b>Qoldiq to'lov tasdiqlandi — bitim yakunlandi</b>
${p}`);
                    break;
                case 'LOADING_UPLOADED':
                    await this.sendOnce('booking', dealId, event, [m, f], `📸 <b>Yuklash dalili yuborildi</b>
${p}
Yuk yo'lga chiqishi mumkin.`);
                    break;
                case 'DISPUTE_OPENED':
                    await this.sendOnce('booking', dealId, event, [f], `⚠️ <b>Sifat bo'yicha e'tiroz ochildi</b>
${p}
Operator ko'rib chiqadi.`);
                    break;
                case 'PAYMENT_REJECTED':
                    await this.sendOnce('dealpayment', extra.paymentId ?? dealId, event, [m], `❌ <b>Chek tasdiqlanmadi</b>
${p}${note}
Iltimos, chekni qayta yuboring.`);
                    break;
                case 'DISPUTE_RESOLVED_FULL':
                    await this.sendOnce('booking', dealId, event, [f, m], `⚖️ <b>Nizo hal qilindi: fermer foydasiga</b>
${p}${note}`);
                    break;
                case 'DISPUTE_RESOLVED_PARTIAL':
                    await this.sendOnce('booking', dealId, event, [f, m], `⚖️ <b>Nizo qisman hal qilindi</b>
${p}
Xaridorga qaytariladigan summa: ${som(extra.refund ?? 0)}${note}`);
                    break;
            }
        });
    }
    async staff() {
        const rows = await this.prisma.user.findMany({
            where: { isActive: true, telegramChatId: { not: null }, OR: [{ role: client_1.Role.DISPATCHER }, { role: client_1.Role.ADMIN, adminRole: { in: ['SUPER_ADMIN', 'SAFETY_ADMIN'] } }] },
            select: { id: true },
        });
        return rows.map((r) => r.id);
    }
    async dispatchers() {
        const rows = await this.prisma.user.findMany({ where: { role: client_1.Role.DISPATCHER, isActive: true, telegramChatId: { not: null } }, select: { id: true } });
        return rows.map((r) => r.id);
    }
    productPosted(productId) {
        this.run(async () => {
            const p = await this.prisma.product.findUnique({ where: { id: productId }, select: { name: true, farmer: { select: { userId: true } } } });
            if (!p)
                return;
            await this.sendTo([p.farmer.userId], `✅ <b>E'loningiz joylandi!</b>\n«${(0, telegram_api_1.escapeHtml)(p.name)}» — xaridorlar narx taklif qilsa yoki bog'lansa, shu yerga xabar keladi. E'lon tagida takliflar soni va eng yuqori narx ko'rinadi.`, this.web("📋 E'lonlarimni ochish"));
        });
    }
    bookingCreated(bookingId) {
        this.run(async () => {
            const b = await this.prisma.booking.findUnique({
                where: { id: bookingId },
                select: { quantityKg: true, pricePerKg: true, product: { select: { name: true, farmer: { select: { userId: true } } } }, market: { select: { companyName: true } } },
            });
            if (!b)
                return;
            await this.sendTo([b.product.farmer.userId], `🛒 <b>Yangi bron</b>\n${(0, telegram_api_1.escapeHtml)(b.market.companyName)} «${(0, telegram_api_1.escapeHtml)(b.product.name)}» e'loningizdan <b>${num(b.quantityKg)} kg</b> bron qildi (${som(b.quantityKg.mul(b.pricePerKg))}).\nShu yerning o'zida tasdiqlang yoki rad eting:`, [[{ text: '✅ Tasdiqlash', callback: `bk:a:${bookingId}` }, { text: '❌ Rad etish', callback: `bk:r:${bookingId}` }], ...this.web()]);
        });
    }
    bookingRejected(bookingId) {
        this.run(async () => {
            const b = await this.prisma.booking.findUnique({ where: { id: bookingId }, select: { quantityKg: true, product: { select: { name: true, farmer: { select: { farmName: true } } } }, market: { select: { userId: true } } } });
            if (!b)
                return;
            await this.sendTo([b.market.userId], `❌ <b>Bron rad etildi</b>\n${(0, telegram_api_1.escapeHtml)(b.product.farmer.farmName)} «${(0, telegram_api_1.escapeHtml)(b.product.name)}» (${num(b.quantityKg)} kg) bronini rad etdi. Katalogdan boshqa e'lon tanlashingiz mumkin.`, this.web('🛒 Katalogni ochish'));
        });
    }
    priceOffer(offerId, event) {
        this.run(async () => {
            const o = await this.prisma.priceOffer.findUnique({
                where: { id: offerId },
                select: {
                    quantityKg: true, pricePerKg: true, counterPricePerKg: true, counterQuantityKg: true,
                    product: { select: { name: true, farmer: { select: { userId: true, farmName: true } } } }, market: { select: { userId: true, companyName: true } },
                },
            });
            if (!o)
                return;
            const what = `«${(0, telegram_api_1.escapeHtml)(o.product.name)}» — ${num(o.quantityKg)} kg, ${som(o.pricePerKg)}/kg`;
            if (event === 'CREATED')
                await this.sendTo([o.product.farmer.userId], `💬 <b>Yangi narx taklifi</b>\n${(0, telegram_api_1.escapeHtml)(o.market.companyName)}: ${what}.\nTasdiqlang, rad eting yoki kabinetda qarshi taklif yuboring:`, [[{ text: '✅ Tasdiqlash', callback: `of:a:${offerId}` }, { text: '❌ Rad etish', callback: `of:r:${offerId}` }], ...this.web('↔️ Qarshi taklif yuborish')]);
            else if (event === 'CANCELLED')
                await this.sendTo([o.product.farmer.userId], `↩️ <b>Taklif bekor qilindi</b>
${(0, telegram_api_1.escapeHtml)(o.market.companyName)}: ${what}.`);
            else if (event === 'COUNTERED')
                await this.sendTo([o.market.userId], `💬 <b>Fermerdan qarshi taklif</b>
${(0, telegram_api_1.escapeHtml)(o.product.farmer.farmName)} «${(0, telegram_api_1.escapeHtml)(o.product.name)}» uchun ${num(o.counterQuantityKg ?? o.quantityKg)} kg, ${som(o.counterPricePerKg ?? o.pricePerKg)}/kg taklif qildi.
Qabul qiling yoki rad eting:`, [[{ text: '✅ Qabul qilish', callback: `oc:a:${offerId}` }, { text: '❌ Rad etish', callback: `oc:r:${offerId}` }], ...this.web()]);
            else if (event === 'ACCEPTED')
                await this.sendTo([o.market.userId, o.product.farmer.userId], `✅ <b>Narx kelishildi</b>
«${(0, telegram_api_1.escapeHtml)(o.product.name)}»: bron tasdiqlandi. Xaridor to'lovni (Escrow) amalga oshirgach yuk tashish boshlanadi.`);
            else
                await this.sendTo([o.market.userId], `❌ <b>Taklif rad etildi</b>
${(0, telegram_api_1.escapeHtml)(o.product.farmer.farmName)} «${(0, telegram_api_1.escapeHtml)(o.product.name)}» bo'yicha taklifingizni rad etdi.`);
        });
    }
    leaderboardWinner(userId, category, rank, month, proUntil) {
        this.run(async () => {
            const what = category === 'DRIVER' ? 'TOP Haydovchilar' : category === 'FARMER' ? 'TOP Fermerlar' : 'TOP Marketlar';
            await this.sendTo([userId], `🏆 <b>Oylik reyting g'olibi!</b>\n${(0, telegram_api_1.escapeHtml)(month)} oyida «${what}» bo'yicha ${rank}-o'rin.\nSizga 1 oylik bepul PRO obuna berildi (${proUntil.toISOString().slice(0, 10)} gacha).`);
        });
    }
    bookingApproved(bookingId) {
        this.run(async () => {
            const b = await this.prisma.booking.findUnique({
                where: { id: bookingId },
                select: { quantityKg: true, pricePerKg: true, product: { select: { name: true, farmer: { select: { userId: true, farmName: true } } } }, market: { select: { userId: true, companyName: true } } },
            });
            if (!b)
                return;
            const total = som(b.quantityKg.mul(b.pricePerKg));
            const what = `«${(0, telegram_api_1.escapeHtml)(b.product.name)}» — ${num(b.quantityKg)} kg, ${total}`;
            await this.sendTo([b.market.userId], `✅ <b>Bron tasdiqlandi</b>\n${(0, telegram_api_1.escapeHtml)(b.product.farmer.farmName)} bronni tasdiqladi: ${what}.\nEndi to'lovni (Escrow) amalga oshiring: pul yuk yetkazilguncha xavfsiz saqlanadi.`);
            await this.sendTo([b.product.farmer.userId], `✅ <b>Bronni tasdiqladingiz</b>\n${(0, telegram_api_1.escapeHtml)(b.market.companyName)}: ${what}.\nYuk tashish buyurtmasi yaratildi. Xaridor to'lovi kutilmoqda.`);
        });
    }
    manualPaymentApproved(paymentId) {
        this.run(async () => {
            const p = await this.prisma.payment.findUnique({
                where: { id: paymentId },
                select: { orderNo: true, amount: true, booking: { select: { product: { select: { name: true, farmer: { select: { userId: true } } } }, market: { select: { userId: true, companyName: true } } } } },
            });
            if (!p?.booking)
                return;
            const b = p.booking;
            await this.sendTo([b.market.userId], `✅ <b>To'lov tasdiqlandi #ARG-${p.orderNo}</b>\n«${(0, telegram_api_1.escapeHtml)(b.product.name)}» uchun pulingiz kafolatda. Yuk yetib kelgach dehqonga o'tadi.`);
            await this.sendTo([b.product.farmer.userId], `✅ <b>To'lov tasdiqlandi #ARG-${p.orderNo}</b>\n${(0, telegram_api_1.escapeHtml)(b.market.companyName)} «${(0, telegram_api_1.escapeHtml)(b.product.name)}» uchun to'lovni amalga oshirdi. Yukni topshirish mumkin.`);
        });
    }
    manualPaymentRejected(paymentId) {
        this.run(async () => {
            const p = await this.prisma.payment.findUnique({ where: { id: paymentId }, select: { orderNo: true, booking: { select: { product: { select: { name: true } }, market: { select: { userId: true } } } } } });
            if (!p?.booking)
                return;
            await this.sendTo([p.booking.market.userId], `❌ <b>To'lov tasdiqlanmadi #ARG-${p.orderNo}</b>\nIltimos, chekni qayta tekshirib yuboring («${(0, telegram_api_1.escapeHtml)(p.booking.product.name)}»).`);
        });
    }
    escrowHeld(source) {
        this.run(async () => {
            if ('bookingId' in source) {
                const p = await this.prisma.payment.findUnique({
                    where: { bookingId: source.bookingId },
                    select: { amount: true, booking: { select: { product: { select: { name: true, farmer: { select: { userId: true } } } }, market: { select: { userId: true, companyName: true } } } } },
                });
                if (!p?.booking)
                    return;
                const b = p.booking;
                await this.sendTo([b.market.userId], `🔒 <b>Mablag' escrow'da</b>\n«${(0, telegram_api_1.escapeHtml)(b.product.name)}» uchun ${som(p.amount)} xavfsiz muzlatildi. Yuk yetkazilgach fermerga o'tadi.`);
                await this.sendTo([b.product.farmer.userId], `🔒 <b>Xaridor to'lovi escrow'ga o'tdi</b>\n${(0, telegram_api_1.escapeHtml)(b.market.companyName)} «${(0, telegram_api_1.escapeHtml)(b.product.name)}» uchun ${som(p.amount)} muzlatdi. Yukni yetkazing — pul hisobingizga o'tadi.`);
                return;
            }
            const p = await this.prisma.payment.findUnique({
                where: { warehouseOrderId: source.warehouseOrderId },
                select: { amount: true, feeAmount: true, warehouseOrder: { select: { item: { select: { name: true, farmer: { select: { userId: true } } } }, market: { select: { userId: true, companyName: true } } } } },
            });
            if (!p?.warehouseOrder)
                return;
            const o = p.warehouseOrder;
            await this.sendTo([o.market.userId], `🔒 <b>Ombor buyurtmasi: mablag' escrow'da</b>\n«${(0, telegram_api_1.escapeHtml)(o.item.name)}» uchun ${som(p.amount)} muzlatildi. Yetkazilib tasdiqlangach fermerga o'tadi.`);
            await this.sendTo([o.item.farmer.userId], `🔒 <b>Omboringizdagi mahsulotga buyurtma</b>\n${(0, telegram_api_1.escapeHtml)(o.market.companyName)} «${(0, telegram_api_1.escapeHtml)(o.item.name)}» uchun ${som(p.amount)} muzlatdi. Sizga o'tadigan summa: ${som(p.amount.sub(p.feeAmount))}.`);
        });
    }
    shipmentStatus(shipmentId, status) {
        if (status !== client_1.ShipmentStatus.IN_TRANSIT && status !== client_1.ShipmentStatus.DELIVERED)
            return;
        this.run(async () => {
            const s = await this.prisma.shipment.findUnique({
                where: { id: shipmentId },
                select: {
                    cargoName: true, weightKg: true, destRegion: true, destDistrict: true, warehouseOrderId: true, bookingId: true, deliveryPin: true,
                    farmer: { select: { userId: true, farmName: true } }, market: { select: { userId: true, companyName: true } },
                    driver: { select: { plateNumber: true, user: { select: { fullName: true } } } },
                },
            });
            if (!s)
                return;
            const cargo = `«${(0, telegram_api_1.escapeHtml)(s.cargoName)}» — ${num(s.weightKg)} kg`;
            const drv = s.driver ? `\nHaydovchi: ${(0, telegram_api_1.escapeHtml)(s.driver.user.fullName)} (${(0, telegram_api_1.escapeHtml)(s.driver.plateNumber)})` : '';
            const wh = s.warehouseOrderId ? ' (omborxona buyurtmasi)' : '';
            const dispatchers = s.warehouseOrderId ? await this.dispatchers() : [];
            if (status === client_1.ShipmentStatus.IN_TRANSIT) {
                await this.departureGuide(shipmentId, s.cargoName).catch((e) => this.logger.warn(`departureGuide: ${String(e?.message ?? e).slice(0, 120)}`));
                const base = `🚚 <b>Yuk yo'lga chiqdi</b>${wh}\n${cargo}. Manzil: ${(0, telegram_api_1.escapeHtml)(s.destRegion)}.${drv}`;
                const pin = s.bookingId && s.deliveryPin ? `\n\n🔑 <b>Qabul PIN-kodingiz: ${s.deliveryPin}</b>\nYuk yetib kelganda shu kodni haydovchiga ayting. Boshqa hech kimga bermang.` : '';
                await this.sendOnce('shipment', shipmentId, `${status}:MARKET`, [s.market.userId], `${base}${pin}\nJonli xaritani kabinetda kuzating.`, this.web('🗺 Xaritada kuzatish'));
                await this.sendOnce('shipment', shipmentId, `${status}:FARMER`, [s.farmer.userId, ...dispatchers], `${base}\nJonli xaritani kabinetda kuzating.`);
            }
            else {
                await this.sendOnce('shipment', shipmentId, `${status}:MARKET`, [s.market.userId], `📍 <b>Yuk manzilga yetib keldi</b>${wh}\n${cargo}. ${(0, telegram_api_1.escapeHtml)(s.destRegion)}${s.destDistrict ? ', ' + (0, telegram_api_1.escapeHtml)(s.destDistrict) : ''}.${drv}\nYuk yetkazildi: iltimos, qabul qiling; to'lov (Escrow) fermer va haydovchiga o'tkaziladi.`, this.web());
                await this.sendOnce('shipment', shipmentId, `${status}:FARMER`, [s.farmer.userId, ...dispatchers], `📦 <b>Yuk yetkazildi</b>${wh}\n${cargo}.${drv}`);
            }
        });
    }
    async departureGuide(shipmentId, cargoName) {
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, select: { destRegion: true, destDistrict: true, driver: { select: { userId: true } } } });
        if (!s?.driver)
            return;
        const to = `${(0, telegram_api_1.escapeHtml)(s.destRegion)}${s.destDistrict ? ', ' + (0, telegram_api_1.escapeHtml)(s.destDistrict) : ''}`;
        const text = [
            `📍 <b>Jonli joylashuvni ulashing</b>`,
            `«${(0, telegram_api_1.escapeHtml)(cargoName)}» yo'lga chiqdi → ${to}.`,
            '',
            'Mijoz sizni xaritada kuzatishi uchun:',
            '1) 📎 (qisqich) → <b>Joylashuv</b> (Location)',
            '2) <b>Jonli joylashuvni ulashish</b> (Share My Live Location)',
            '3) Muddat: <b>8 soat</b>',
            '',
            `Quyidagi tugma joriy nuqtani bir marta yuboradi. Joylashuv ${this.env.TRACKING_SIGNAL_LOST_MINUTES} daqiqa yangilanmasa, "aloqa uzildi" deb belgilanadi.`,
        ].join('\n');
        await this.sendTo([s.driver.userId], text, undefined, [[{ text: '📍 Jonli joylashuvni ulashish (Live Location)', requestLocation: true }]]);
    }
    signalLost(shipmentId) {
        this.run(async () => {
            const s = await this.prisma.shipment.findUnique({
                where: { id: shipmentId },
                select: { cargoName: true, farmer: { select: { userId: true } }, market: { select: { userId: true } }, driver: { select: { userId: true } } },
            });
            if (!s)
                return;
            const note = [`⚠️ <b>Aloqa vaqtincha uzildi, oxirgi nuqta saqlandi</b>`, `«${(0, telegram_api_1.escapeHtml)(s.cargoName)}» yuki bo'yicha jonli joylashuv ${this.env.TRACKING_SIGNAL_LOST_MINUTES} daqiqadan beri yangilanmadi.`].join('\n');
            await this.sendTo([s.market.userId, s.farmer.userId], note, this.web("🗺 Oxirgi nuqtani ko'rish"));
            await this.sendTo([s.driver?.userId], `${note}\nInternetni tekshiring va jonli joylashuvni qayta ulashing: 📎 → Joylashuv → Jonli joylashuvni ulashish.`, this.miniApp());
        });
    }
    partialEvent(shipmentId, event) {
        this.run(async () => {
            const s = await this.prisma.shipment.findUnique({
                where: { id: shipmentId },
                select: {
                    cargoName: true, weightKg: true, acceptedQuantity: true, rejectedQuantity: true, rejectionReason: true, rejectionComment: true, evidencePhotos: true, adminFarmerPercent: true, partialResolvedBy: true,
                    fermerPayout: true, buyerRefund: true, driverPayout: true, driverHoldAmount: true, driverHoldStatus: true,
                    farmer: { select: { farmName: true, user: { select: { id: true, language: true } } } }, market: { select: { companyName: true, user: { select: { id: true, language: true } } } },
                    driver: { select: { user: { select: { id: true, fullName: true, language: true } } } }, booking: { select: { payment: { select: { currency: true } } } },
                },
            });
            if (!s)
                return;
            const d = {
                cargo: s.cargoName, total: s.weightKg.toString(), accepted: (s.acceptedQuantity ?? 0).toString(), rejected: (s.rejectedQuantity ?? 0).toString(), reason: s.rejectionReason, comment: s.rejectionComment,
                farmer: s.farmer.farmName, buyer: s.market.companyName, driver: s.driver?.user.fullName ?? '', photos: s.evidencePhotos.length, percent: s.adminFarmerPercent, resolvedBy: s.partialResolvedBy,
                holdAmount: s.driverHoldAmount ? s.driverHoldAmount.toString() : null, holdStatus: s.driverHoldStatus, cur: s.booking?.payment?.currency ?? 'UZS',
            };
            const amounts = s.fermerPayout && s.buyerRefund && s.driverPayout ? { fermerPayout: s.fermerPayout.toString(), buyerRefund: s.buyerRefund.toString(), driverPayout: s.driverPayout.toString() } : null;
            const staff = event === 'DISPUTED' || event === 'EXPIRED' || event === 'RESOLVED' || event === 'HOLD_RESOLVED' ? await this.disputeStaff() : [];
            const targets = [];
            targets.push({ id: s.farmer.user.id, lang: s.farmer.user.language, aud: 'FARMER' });
            if (event !== 'EVIDENCE') {
                targets.push({ id: s.market.user.id, lang: s.market.user.language, aud: 'MARKET' });
                if (s.driver)
                    targets.push({ id: s.driver.user.id, lang: s.driver.user.language, aud: 'DRIVER' });
                staff.forEach((u) => targets.push({ id: u.id, lang: u.language, aud: 'STAFF' }));
            }
            for (const tg of targets) {
                const lang = (0, partial_messages_1.normLang)(tg.lang);
                const text = (0, partial_messages_1.buildPartialMessage)(lang, event, tg.aud, d, amounts, telegram_api_1.escapeHtml);
                const kb = event === 'PROPOSED' && tg.aud === 'FARMER'
                    ? [[{ text: (0, partial_messages_1.partialButtons)(lang).yes, callback: `pa:y:${shipmentId}` }], [{ text: (0, partial_messages_1.partialButtons)(lang).no, callback: `pa:n:${shipmentId}` }], ...this.web((0, partial_messages_1.partialButtons)(lang).open)]
                    : tg.aud === 'STAFF' ? undefined : this.web((0, partial_messages_1.partialButtons)(lang).open);
                await this.sendTo([tg.id], text, kb);
            }
            if (event === 'PROPOSED' && d.photos > 0) {
                const lang = (0, partial_messages_1.normLang)(s.farmer.user.language);
                await this.sendTo([s.farmer.user.id], (0, partial_messages_1.buildPartialMessage)(lang, 'EVIDENCE', 'FARMER', d, amounts, telegram_api_1.escapeHtml), this.web((0, partial_messages_1.partialButtons)(lang).open));
            }
        });
    }
    async disputeStaff() {
        return this.prisma.user.findMany({
            where: { isActive: true, telegramChatId: { not: null }, OR: [{ role: client_1.Role.DISPATCHER }, { role: client_1.Role.ADMIN, adminRole: { in: ['SUPER_ADMIN', 'FINANCE_ADMIN', 'SAFETY_ADMIN'] } }] },
            select: { id: true, language: true },
        });
    }
    driverAssigned(shipmentId) {
        this.run(async () => {
            const s = await this.prisma.shipment.findUnique({
                where: { id: shipmentId },
                select: {
                    cargoName: true, weightKg: true, bookingId: true, deliveryPin: true,
                    farmer: { select: { userId: true } }, market: { select: { userId: true } },
                    driver: { select: { plateNumber: true, vehicleType: true, user: { select: { fullName: true } } } },
                },
            });
            if (!s?.driver)
                return;
            const cargo = `«${(0, telegram_api_1.escapeHtml)(s.cargoName)}» — ${num(s.weightKg)} kg`;
            const drv = `${(0, telegram_api_1.escapeHtml)(s.driver.user.fullName)} (${(0, telegram_api_1.escapeHtml)(s.driver.vehicleType)}, ${(0, telegram_api_1.escapeHtml)(s.driver.plateNumber)})`;
            const pin = s.bookingId && s.deliveryPin ? `\n\n🔑 <b>Qabul PIN-kodingiz: ${s.deliveryPin}</b>\nYuk yetib kelganda shu kodni haydovchiga ayting. Boshqa hech kimga bermang.` : '';
            await this.sendTo([s.market.userId], `🚛 <b>Yukingizga haydovchi biriktirildi</b>\n${cargo}\nHaydovchi: ${drv}.${pin}`, this.web());
            await this.sendTo([s.farmer.userId], `🚛 <b>Yukka haydovchi biriktirildi</b>\n${cargo}\nHaydovchi: ${drv}. U yetib kelgach sizga xabar beramiz.`, this.web());
        });
    }
    driverArrived(shipmentId) {
        this.run(async () => {
            const s = await this.prisma.shipment.findUnique({
                where: { id: shipmentId },
                select: { cargoName: true, weightKg: true, farmer: { select: { userId: true } }, driver: { select: { plateNumber: true, user: { select: { fullName: true } } } } },
            });
            if (!s?.driver)
                return;
            await this.sendTo([s.farmer.userId], `📍 <b>Haydovchi yuklash uchun yetib keldi</b>\n«${(0, telegram_api_1.escapeHtml)(s.cargoName)}» — ${num(s.weightKg)} kg.\nHaydovchi: ${(0, telegram_api_1.escapeHtml)(s.driver.user.fullName)} (${(0, telegram_api_1.escapeHtml)(s.driver.plateNumber)}).\n\n🔑 Yuklashdan oldin haydovchidan <b>4 xonali yuklash PIN-kodini</b> so'rang va kabinetdagi «Haydovchining PIN-kodi» maydoniga kiriting.`, this.web('🔑 PIN-kodni kiritish'));
        });
    }
    complaintFiled(complaintId) {
        this.run(async () => {
            const c = await this.prisma.complaint.findUnique({
                where: { id: complaintId },
                select: { reason: true, reporter: { select: { fullName: true, role: true } }, accused: { select: { fullName: true, role: true, penaltyPoints: true } } },
            });
            if (!c)
                return;
            const reason = c.reason.length > 300 ? c.reason.slice(0, 300) + '…' : c.reason;
            await this.sendTo(await this.staff(), `🚩 <b>Yangi shikoyat / spam</b>\nShikoyatchi: ${(0, telegram_api_1.escapeHtml)(c.reporter.fullName)} (${c.reporter.role})\nAybdor: <b>${(0, telegram_api_1.escapeHtml)(c.accused.fullName)}</b> (${c.accused.role}), hozirgi qizil yulduz: ${c.accused.penaltyPoints}/5\n\n«${(0, telegram_api_1.escapeHtml)(reason)}»\n\nQaror qabul qiling:`, [[{ text: "✅ To'liq asosli (+1★)", callback: `cp:u:${complaintId}` }], [{ text: '◐ Qisman asosli (+0.5★)', callback: `cp:p:${complaintId}` }, { text: '🚫 Asossiz', callback: `cp:r:${complaintId}` }], ...this.web('📋 Shikoyatlar paneli')]);
        });
    }
    userBanned(userId) {
        this.run(async () => {
            const u = await this.prisma.user.findUnique({ where: { id: userId }, select: { fullName: true, role: true, penaltyPoints: true, phone: true } });
            if (!u)
                return;
            await this.sendTo(await this.staff(), `🚫 <b>Avtomatik BAN</b>\n${(0, telegram_api_1.escapeHtml)(u.fullName)} (${u.role}, ${(0, telegram_api_1.escapeHtml)(u.phone)}) ${u.penaltyPoints}/5 qizil yulduzga yetdi.\nAkkaunt bloklandi, e'lonlari muzlatildi.`, this.web('📋 Shikoyatlar paneli'));
        });
    }
    shipmentAssigned(shipmentId) {
        this.run(async () => {
            const s = await this.prisma.shipment.findUnique({
                where: { id: shipmentId },
                select: { cargoName: true, weightKg: true, originRegion: true, originDistrict: true, destRegion: true, destDistrict: true, pickupPin: true, driver: { select: { userId: true } } },
            });
            if (!s?.driver)
                return;
            const lines = [
                `📦 <b>Sizga yuk biriktirildi</b>`,
                `• Mahsulot: <b>${(0, telegram_api_1.escapeHtml)(s.cargoName)}</b>`,
                `• Hajmi: <b>${num(s.weightKg)} kg</b>`,
                `• Qayerdan: ${(0, telegram_api_1.escapeHtml)(s.originRegion)}, ${(0, telegram_api_1.escapeHtml)(s.originDistrict)}`,
                `• Qayerga: ${(0, telegram_api_1.escapeHtml)(s.destRegion)}, ${(0, telegram_api_1.escapeHtml)(s.destDistrict)}`,
                s.pickupPin ? `🔑 <b>Yuklash PIN-kodingiz: ${s.pickupPin}</b> — yuk ortilganda fermerga ayting.` : null,
                `Manzil va aloqa ma'lumotlari kabinetdagi «Mening zakazlarim» bo'limida.`,
            ].filter(Boolean);
            await this.sendTo([s.driver.userId], lines.join('\n'), this.web('📲 Kabinetni ochish'));
        });
    }
    driverOffer(offerId) {
        this.run(async () => {
            const o = await this.prisma.driverOffer.findUnique({
                where: { id: offerId },
                select: {
                    pickupAt: true, note: true,
                    post: { select: { routes: true, driver: { select: { userId: true } } } },
                    fromUser: { select: { fullName: true, farmer: { select: { farmName: true } }, market: { select: { companyName: true } } } },
                    shipment: {
                        select: {
                            cargoName: true, weightKg: true, originRegion: true, originDistrict: true, destRegion: true, destDistrict: true,
                            booking: { select: { payment: { select: { deliveryFee: true } } } }, warehouseOrder: { select: { payment: { select: { deliveryFee: true } } } },
                        },
                    },
                },
            });
            if (!o)
                return;
            const s = o.shipment, fee = s.booking?.payment?.deliveryFee ?? s.warehouseOrder?.payment?.deliveryFee;
            const from = o.fromUser.farmer?.farmName ?? o.fromUser.market?.companyName ?? o.fromUser.fullName;
            const when = o.pickupAt ? o.pickupAt.toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : null;
            const lines = [
                `📦 <b>Sizga yuk taklif qilindi</b>`,
                `${(0, telegram_api_1.escapeHtml)(from)} «${(0, telegram_api_1.escapeHtml)(o.post.routes[0] ?? "e'loningiz")}» e'loningiz bo'yicha taklif yubordi:`,
                `• Mahsulot: <b>${(0, telegram_api_1.escapeHtml)(s.cargoName)}</b>`,
                `• Hajmi: <b>${num(s.weightKg)} kg</b>`,
                `• Qayerdan: ${(0, telegram_api_1.escapeHtml)(s.originRegion)}, ${(0, telegram_api_1.escapeHtml)(s.originDistrict)}`,
                `• Qayerga: ${(0, telegram_api_1.escapeHtml)(s.destRegion)}, ${(0, telegram_api_1.escapeHtml)(s.destDistrict)}`,
                when ? `• Olish vaqti: ${when}` : null,
                fee ? `• Yo'l haqi: <b>${som(fee)}</b>` : null,
                o.note ? `• Izoh: ${(0, telegram_api_1.escapeHtml)(o.note)}` : null,
                `Aniq manzil yukni biriktirgandan keyin ochiladi. Kabinetda «Mavjud yuklar» bo'limidan oling.`,
            ].filter(Boolean);
            await this.sendTo([o.post.driver.userId], lines.join('\n'), this.web('📦 Mavjud yuklarni ochish'));
        });
    }
    localOrder(orderId, event) {
        this.run(async () => {
            const o = await this.prisma.localOrder.findUnique({
                where: { id: orderId },
                select: {
                    quantityKg: true, productAmount: true, totalPrice: true, deliveryCode: true, deliveryDistrict: true, cancelReason: true, hubId: true,
                    product: { select: { name: true, farmer: { select: { userId: true } } } }, hub: { select: { name: true } },
                    consumer: { select: { userId: true } }, courier: { select: { user: { select: { fullName: true, phone: true } } } },
                },
            });
            if (!o)
                return;
            const what = `«${(0, telegram_api_1.escapeHtml)(o.product.name)}» — ${num(o.quantityKg)} kg`;
            const staff = async () => (await this.prisma.user.findMany({ where: { role: { in: [client_1.Role.DISPATCHER] }, isActive: true, telegramChatId: { not: null }, OR: [{ hubId: o.hubId }, { hubId: null }] }, select: { id: true } })).map((u) => u.id);
            if (event === 'CREATED') {
                await this.sendTo([o.consumer.userId], `🛒 <b>Buyurtma qabul qilindi</b>
${what}. To'lov ${som(o.totalPrice)} escrow'da saqlanmoqda.
Topshirish kodi: <b>${o.deliveryCode}</b> — buni faqat kuryer yetkazganda ayting.`);
                await this.sendTo([o.product.farmer.userId], `🧺 <b>Mahsulotingiz chakana sotildi</b>
${what}. Yetkazilgach hisobingizga ${som(o.productAmount)} o'tadi.`);
                await this.sendTo(await staff(), `📦 <b>Yangi chakana buyurtma</b> (${(0, telegram_api_1.escapeHtml)(o.hub.name)})
${what}, ${(0, telegram_api_1.escapeHtml)(o.deliveryDistrict)}. Qadoqlashni boshlang.`);
            }
            else if (event === 'PACKING') {
                await this.sendTo([o.consumer.userId], `📦 <b>Buyurtmangiz qadoqlanmoqda</b>
${what}. Tez orada kuryer olib chiqadi.`);
            }
            else if (event === 'DELIVERING') {
                const c = o.courier ? `
Kuryer: ${(0, telegram_api_1.escapeHtml)(o.courier.user.fullName)}, ${(0, telegram_api_1.escapeHtml)(o.courier.user.phone)}` : '';
                await this.sendTo([o.consumer.userId], `🛵 <b>Kuryer yo'lga chiqdi</b>
${what}.${c}
Kod: <b>${o.deliveryCode}</b>`);
            }
            else if (event === 'COMPLETED') {
                await this.sendTo([o.consumer.userId], `✅ <b>Buyurtma yetkazildi</b>
${what}. Rahmat!`);
                await this.sendTo([o.product.farmer.userId], `💰 <b>Chakana savdo yakunlandi</b>
${what}: hisobingizga ${som(o.productAmount)} o'tkazildi.`);
            }
            else {
                await this.sendTo([o.consumer.userId], `↩️ <b>Buyurtma bekor qilindi</b>
${what}. Jami ${som(o.totalPrice)} to'liq qaytarildi.${o.cancelReason ? `
Sabab: ${(0, telegram_api_1.escapeHtml)(o.cancelReason)}` : ''}`);
                await this.sendTo([o.product.farmer.userId], `ℹ️ Chakana buyurtma bekor qilindi (${what}). Qoldiq Hub omborida saqlanmoqda.`);
            }
        });
    }
};
exports.NotificationService = NotificationService;
exports.NotificationService = NotificationService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(telegram_api_1.TELEGRAM_API)),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object])
], NotificationService);
//# sourceMappingURL=notification.service.js.map