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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DocumentsService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const qrcode_1 = __importDefault(require("qrcode"));
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const pricing_1 = require("../pricing/pricing");
const bol_layout_1 = require("./bol-layout");
const pdf_layout_1 = require("./pdf-layout");
const STATUS_UZ = {
    OPEN: 'Haydovchi kutilmoqda', ASSIGNED: 'Haydovchi biriktirilgan', LOADING: 'Yuklanmoqda', IN_TRANSIT: "Yo'lda", DELIVERED: 'Yetkazilgan', CANCELLED: 'Bekor qilingan',
};
const PAY_UZ = {
    PENDING: "To'lov kutilmoqda", HELD: "Escrow'da (ushlab turilibdi)", RELEASED: "Fermerga o'tkazilgan", REFUNDED: 'Qaytarilgan', CANCELLED: "Bekor qilingan",
};
const STATUS_RU = {
    OPEN: 'Ожидается водитель', ASSIGNED: 'Водитель назначен', LOADING: 'Погрузка', IN_TRANSIT: 'В пути', DELIVERED: 'Доставлено', CANCELLED: 'Отменено',
};
const STATUS_EN = {
    OPEN: 'Awaiting driver', ASSIGNED: 'Driver assigned', LOADING: 'Loading', IN_TRANSIT: 'In transit', DELIVERED: 'Delivered', CANCELLED: 'Cancelled',
};
const PAY_RU = { PENDING: 'Ожидает оплаты', HELD: 'В эскроу (удерживается)', RELEASED: 'Переведено фермеру', REFUNDED: 'Возвращено', CANCELLED: 'Отменено' };
const PAY_EN = { PENDING: 'Awaiting payment', HELD: 'Held in escrow', RELEASED: 'Released to farmer', REFUNDED: 'Refunded', CANCELLED: 'Cancelled' };
const SHIPMENT_DOC_INCLUDE = {
    farmer: { include: { user: { select: { fullName: true, phone: true } } } },
    market: { include: { user: { select: { fullName: true, phone: true } } } },
    driver: { include: { user: { select: { fullName: true, phone: true } } } },
    booking: { include: { payment: true } },
    warehouseOrder: { include: { payment: true } },
    events: { orderBy: { createdAt: 'asc' } },
};
let DocumentsService = class DocumentsService {
    constructor(prisma, env) {
        this.prisma = prisma;
        this.env = env;
        this.pretty = (code) => code.match(/.{1,5}/g).join('-');
    }
    sign(kind, shipment, amount) {
        const msg = [kind, shipment.id, Number(shipment.weightKg).toFixed(2), amount === null ? '' : Number(amount).toFixed(2)].join('|');
        return (0, crypto_1.createHmac)('sha256', this.env.JWT_SECRET).update('doc-v1:' + msg).digest('hex').slice(0, 20).toUpperCase();
    }
    async load(shipmentId) {
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, include: SHIPMENT_DOC_INCLUDE });
        if (!s)
            throw new common_1.NotFoundException('Yuk topilmadi');
        const payment = s.booking?.payment ?? s.warehouseOrder?.payment ?? null;
        return { s, payment };
    }
    assertAccess(viewer, s) {
        const ok = viewer.role === client_1.Role.ADMIN || viewer.role === client_1.Role.DISPATCHER
            || (viewer.role === client_1.Role.FARMER && viewer.farmer?.id === s.farmerId)
            || (viewer.role === client_1.Role.MARKET && viewer.market?.id === s.marketId)
            || (viewer.role === client_1.Role.DRIVER && !!s.driverId && viewer.driver?.id === s.driverId);
        if (!ok)
            throw new common_1.ForbiddenException("Bu yuk hujjatiga kirish huquqingiz yo'q");
    }
    async qr(kind, id, code) {
        const base = (process.env.PUBLIC_API_URL || 'https://agrargo-backend.onrender.com').replace(/\/$/, '');
        return qrcode_1.default.toBuffer(`${base}/documents/verify/${kind}/${id}/${code}`, { margin: 1, width: 240, errorCorrectionLevel: 'M' });
    }
    collect(doc) {
        return new Promise((resolve, reject) => {
            const chunks = [];
            doc.on('data', (c) => chunks.push(c));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);
            doc.end();
        });
    }
    async ttn(viewer, shipmentId, lang = 'uz') {
        const { s, payment } = await this.load(shipmentId);
        this.assertAccess(viewer, s);
        const code = this.sign('ttn', s, payment?.amount ?? null);
        const no = s.id.slice(0, 8).toUpperCase();
        const doc = (0, pdf_layout_1.newDoc)(`TTN ${no}`, lang);
        const t = (uz, ru, en) => (0, pdf_layout_1.tl)(doc, uz, ru, en);
        const st = (x) => (lang === 'uz' ? STATUS_UZ[x] : lang === 'ru' ? STATUS_RU[x] : STATUS_EN[x]) ?? x;
        const ps = (x) => (lang === 'uz' ? PAY_UZ[x] : lang === 'ru' ? PAY_RU[x] : PAY_EN[x]) ?? x;
        (0, pdf_layout_1.header)(doc, t('YUK XATI (TTN)', 'ТОВАРНО-ТРАНСПОРТНАЯ НАКЛАДНАЯ (ТТН)', 'CONSIGNMENT NOTE (TTN)'), `№ ${no}  •  ${(0, pdf_layout_1.dt)(s.createdAt)}`);
        (0, pdf_layout_1.sectionTitle)(doc, t('Tomonlar', 'Стороны', 'Parties'));
        (0, pdf_layout_1.partyBoxes)(doc, [
            { title: t('Yuboruvchi (Fermer)', 'Отправитель (фермер)', 'Shipper (Farmer)'), lines: [s.farmer.farmName, s.farmer.user.fullName, s.farmer.user.phone, [s.originRegion, s.originDistrict].filter(Boolean).join(', '), s.originAddress ?? ''] },
            { title: t('Qabul qiluvchi (Market)', 'Получатель (магазин)', 'Consignee (Market)'), lines: [s.market.companyName, s.market.user.fullName, s.market.user.phone, [s.destRegion, s.destDistrict].filter(Boolean).join(', '), s.destAddress ?? ''] },
            { title: t('Tashuvchi (Haydovchi)', 'Перевозчик (водитель)', 'Carrier (Driver)'), lines: s.driver
                    ? [s.driver.user.fullName, s.driver.user.phone, `${s.driver.vehicleType}, ${s.driver.plateNumber}`, `${t("Sig'im", 'Вместимость', 'Capacity')}: ${(0, pdf_layout_1.kg)(String(s.driver.capacityKg))}`]
                    : [t('Biriktirilmagan', 'Не назначен', 'Not assigned'), t('Haydovchi hali tanlanmagan', 'Водитель ещё не выбран', 'No driver selected yet')] },
        ]);
        (0, pdf_layout_1.sectionTitle)(doc, t('Yuk', 'Груз', 'Cargo'));
        (0, pdf_layout_1.rows)(doc, [
            [t('Yuk ID', 'ID груза', 'Cargo ID'), s.id],
            [t('Yuk turi', 'Вид груза', 'Cargo type'), `${s.cargoName} (${s.category})`],
            [t('Vazni', 'Вес', 'Weight'), (0, pdf_layout_1.kg)(String(s.weightKg))],
            [t('Manba', 'Источник', 'Source'), s.bookingId ? t("Bron (fermerdan to'g'ridan-to'g'ri)", 'Бронь (напрямую от фермера)', 'Booking (direct from farmer)') : t('Omborxona buyurtmasi', 'Заказ со склада', 'Warehouse order')],
        ]);
        (0, pdf_layout_1.sectionTitle)(doc, t('Marshrut', 'Маршрут', 'Route'));
        (0, pdf_layout_1.rows)(doc, [
            [t('Qayerdan', 'Откуда', 'From'), [s.originRegion, s.originDistrict, s.originAddress].filter(Boolean).join(', ')],
            [t('Qayerga', 'Куда', 'To'), [s.destRegion, s.destDistrict, s.destAddress].filter(Boolean).join(', ')],
            [t('Holati', 'Статус', 'Status'), st(s.status)],
            [t('Haydovchi biriktirilgan', 'Водитель назначен', 'Driver assigned'), (0, pdf_layout_1.dt)(s.assignedAt)],
            [t('Yetkazilgan', 'Доставлено', 'Delivered'), (0, pdf_layout_1.dt)(s.deliveredAt)],
        ]);
        (0, pdf_layout_1.sectionTitle)(doc, t("To'lov", 'Оплата', 'Payment'));
        (0, pdf_layout_1.rows)(doc, [
            [t('Mahsulot summasi (fermerga)', 'Стоимость товара (фермеру)', 'Product amount (to farmer)'), payment ? (0, pdf_layout_1.som)(String(payment.amount)) : null],
            ...(payment && Number(payment.deliveryFee) > 0 ? [
                [t('Yetkazib berish haqi (haydovchiga)', 'Стоимость доставки (водителю)', 'Delivery fee (to driver)'), (0, pdf_layout_1.som)(String(payment.deliveryFee))],
                [t('Xizmat haqi (platforma)', 'Сервисный сбор (платформа)', 'Service fee (platform)'), (0, pdf_layout_1.som)(String(payment.serviceFee))],
                [t("Jami (market to'laydi)", 'Итого (платит магазин)', 'Total (paid by market)'), (0, pdf_layout_1.som)(String(Number(payment.amount) + Number(payment.deliveryFee) + Number(payment.serviceFee)))],
            ] : []),
            [t("To'lov holati", 'Статус оплаты', 'Payment status'), payment ? ps(payment.status) : t("To'lov hali boshlanmagan", 'Оплата ещё не начата', 'Payment not started')],
        ]);
        doc.moveDown(0.8);
        const y = doc.y, w = (0, pdf_layout_1.pageWidth)(doc) / 3;
        [t('Yuboruvchi imzosi', 'Подпись отправителя', 'Shipper signature'), t('Haydovchi imzosi', 'Подпись водителя', 'Driver signature'), t('Qabul qiluvchi imzosi', 'Подпись получателя', 'Consignee signature')].forEach((t, i) => {
            doc.moveTo(pdf_layout_1.MARGIN + i * w + 6, y + 22).lineTo(pdf_layout_1.MARGIN + (i + 1) * w - 14, y + 22).lineWidth(0.6).strokeColor(pdf_layout_1.C.muted).stroke();
            doc.font('r').fontSize(8).fillColor(pdf_layout_1.C.muted).text(t, pdf_layout_1.MARGIN + i * w + 6, y + 26, { width: w - 20 });
        });
        doc.y = y + 44;
        (0, pdf_layout_1.securityBlock)(doc, await this.qr('ttn', s.id, code), this.pretty(code), t("QR-kodni skanerlang yoki kodni AgrarGo orqali tekshiring. Hujjat elektron shaklda shakllantirilgan; yuk og'irligi va summasi o'zgartirilsa kod mos kelmaydi.", 'Отсканируйте QR-код или проверьте код в AgrarGo. Документ сформирован в электронном виде; при изменении веса или суммы код перестанет совпадать.', 'Scan the QR code or verify the code in AgrarGo. The document is generated electronically; the code will not match if weight or amount is altered.'));
        return this.collect(doc);
    }
    async loadBolShipment(id) {
        return (await this.prisma.shipment.findUnique({ where: { id }, include: SHIPMENT_DOC_INCLUDE }))
            ?? (await this.prisma.shipment.findFirst({ where: { OR: [{ bookingId: id }, { warehouseOrderId: id }] }, include: SHIPMENT_DOC_INCLUDE }));
    }
    async bol(viewer, id, lang = 'en') {
        const s = await this.loadBolShipment(id);
        if (!s)
            throw new common_1.NotFoundException('Buyurtma yoki yuk topilmadi');
        this.assertAccess(viewer, s);
        return this.renderBolPdf(s, lang);
    }
    async publicBol(shipmentId, rawCode, lang = 'en') {
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, include: SHIPMENT_DOC_INCLUDE });
        if (!s)
            return null;
        const payment = s.booking?.payment ?? s.warehouseOrder?.payment ?? null;
        const expected = Buffer.from(this.sign('bol', s, payment?.amount ?? null));
        const given = Buffer.from(rawCode.replace(/-/g, '').toUpperCase());
        if (expected.length !== given.length || !(0, crypto_1.timingSafeEqual)(expected, given))
            return null;
        return this.renderBolPdf(s, lang);
    }
    async renderBolPdf(s, lang) {
        const L = (uz, ru, en) => (lang === 'uz' ? uz : lang === 'ru' ? ru : en);
        const payment = s.booking?.payment ?? s.warehouseOrder?.payment ?? null;
        const code = this.sign('bol', s, payment?.amount ?? null);
        const when = s.createdAt;
        const payer = (payment?.deliveryPayer ?? 'BUYER');
        const inc = (0, bol_layout_1.incotermOf)(payer, lang === 'en' ? 'bi' : lang);
        const weight = Number(s.weightKg);
        const pk = (0, bol_layout_1.packagingFor)(s.category, weight);
        const unit = Number(s.booking?.pricePerKg ?? s.warehouseOrder?.pricePerKg ?? 0);
        const bd = payment ? (0, pricing_1.paymentBreakdown)({ productPrice: payment.amount, deliveryFee: payment.deliveryFee, serviceFee: payment.serviceFee, distanceKm: payment.distanceKm, deliveryPayer: payment.deliveryPayer }) : null;
        const product = bd ? bd.productPrice : weight * unit;
        const freight = bd ? bd.deliveryFee : 0, service = bd ? bd.serviceFee : 0;
        const total = bd ? bd.totalPrice : product;
        const party = (name, user, region, district, address, stir) => ({ name, address: address ?? '—', cityStateZip: [district, region].filter(Boolean).join(', '), phone: user.phone, stir, contact: user.fullName });
        const shipFrom = party(`${s.farmer.farmName} (${s.farmer.user.fullName})`, s.farmer.user, s.originRegion, s.originDistrict, s.originAddress ?? s.farmer.address, s.farmer.stir);
        const shipTo = party(`${s.market.companyName} (${s.market.user.fullName})`, s.market.user, s.destRegion, s.destDistrict, s.destAddress ?? s.market.address, s.market.stir);
        const eventAt = (st) => s.events.find((e) => e.status === st)?.createdAt ?? null;
        const orderRef = s.bookingId ? `BK-${s.bookingId.slice(0, 8).toUpperCase()}` : s.warehouseOrderId ? `WH-${s.warehouseOrderId.slice(0, 8).toUpperCase()}` : '—';
        const data = {
            bolNumber: (0, bol_layout_1.bolNumber)(s.bolNo, when),
            printDate: new Date(), issuedAt: when, verifyCode: this.pretty(code), qr: await this.qr('bol', s.id, code),
            shipFrom, shipTo, billTo: { ...shipTo, name: s.market.companyName },
            billingInstructions: payment
                ? L(`AgrarGo Escrow orqali to'lov (${payment.provider}). Escrow holati: ${(PAY_UZ[payment.status] ?? payment.status)}. ${payer === 'FARMER' ? "Yo'l haqi fermer oladigan summadan ushlanadi; xaridor mahsulot + xizmat haqini to'laydi." : "Xaridor mahsulot + yo'l haqi + xizmat haqini to'laydi."}`, `Оплата через эскроу AgrarGo (${payment.provider}). Статус эскроу: ${(PAY_RU[payment.status] ?? payment.status)}. ${payer === 'FARMER' ? 'Стоимость доставки удерживается из выплаты фермеру; покупатель оплачивает товар + сервисный сбор.' : 'Покупатель оплачивает товар + доставку + сервисный сбор.'}`, `Pay via AgrarGo Escrow (${payment.provider}). Escrow: ${payment.status}. ${payer === 'FARMER' ? "Freight is deducted from the farmer's proceeds; buyer pays product + service fee." : 'Buyer pays product + freight + service fee.'}`)
                : L("To'lov hali boshlanmagan.", 'Оплата ещё не начата.', 'Payment has not been initiated yet.'),
            carrier: s.driver
                ? { name: s.driver.user.fullName, license: s.driver.licenseNumber, vehicle: s.driver.vehicleType, plate: s.driver.plateNumber, phone: s.driver.user.phone }
                : { name: L('Biriktirilmagan', 'Не назначен', 'Not assigned yet / Biriktirilmagan'), license: null, vehicle: '—', plate: '—', phone: '—' },
            ids: { shipmentId: s.id.slice(0, 8).toUpperCase(), orderRef, pickupAt: eventAt('IN_TRANSIT'), deliveredAt: s.deliveredAt, status: (lang === 'ru' ? STATUS_RU : lang === 'uz' ? STATUS_UZ : STATUS_UZ)[s.status] ?? s.status, source: s.bookingId ? L('B2B bron', 'B2B-бронь', 'B2B booking') : L('Omborxona buyurtmasi', 'Заказ со склада', 'Warehouse order'), custRef: s.id },
            incoterm: { code: inc.code, label: inc.label, payer, terms: inc.terms },
            instructions: [
                L(`Marshrut: ${s.originRegion}, ${s.originDistrict} → ${s.destRegion}, ${s.destDistrict}${payment?.distanceKm ? ` (${payment.distanceKm} km)` : ''}.`, `Маршрут: ${s.originRegion}, ${s.originDistrict} → ${s.destRegion}, ${s.destDistrict}${payment?.distanceKm ? ` (${payment.distanceKm} км)` : ''}.`, `Route: ${s.originRegion}, ${s.originDistrict} → ${s.destRegion}, ${s.destDistrict}${payment?.distanceKm ? ` (${payment.distanceKm} km)` : ''}.`),
                L("PIN-kod: yuklashda PIN'ni fermer, topshirishda haydovchi kiritadi — ikkalasi ham elektron imzo hisoblanadi.", 'PIN-код: при погрузке PIN вводит фермер, при доставке — водитель; оба служат электронной подписью.', 'Delivery PIN: pickup PIN is entered by the shipper, delivery PIN by the carrier — both act as e-signatures.'),
                L(`Qadoqlar soni toifaning standart qadog'idan hisoblangan (${pk.type}${pk.unitKg < 1000 ? ', ' + pk.unitKg + ' kg' : ''}).`, `Количество мест рассчитано по стандартной упаковке категории (${pk.type}${pk.unitKg < 1000 ? ', ' + pk.unitKg + ' кг' : ''}).`, `Package count is estimated from the standard pack size of the category (${pk.type}${pk.unitKg < 1000 ? ', ' + pk.unitKg + ' kg' : ''}).`),
            ],
            summary: { packages: pk.qty, totalWeightKg: weight, commodity: s.cargoName, category: s.category },
            items: [{ orderNo: orderRef, itemNo: (s.bookingId ?? s.warehouseOrderId ?? s.id).slice(0, 8).toUpperCase(), qty: pk.qty, uom: pk.uom, packageType: pk.type, description: `${s.cargoName} — ${Number(weight).toLocaleString('ru-RU')} kg`, unitPrice: unit || (weight ? product / weight : 0), amount: product }],
            totals: { product, freight, service, total, farmerNet: payer === 'FARMER' && bd ? Number(payment.amount) : null, freightPaidBy: payer === 'FARMER' ? L("Fermer (oldindan)", 'Фермер (предоплата)', 'Farmer (Prepaid)') : L("Xaridor (qabulda)", 'Покупатель (при получении)', 'Buyer (Collect)') },
            escrow: (0, bol_layout_1.escrowStamp)(payment?.status, lang === 'en' ? 'bi' : lang),
            signatures: {
                shipper: (0, bol_layout_1.signatureOf)(s.farmer.user.fullName, s.pickupPinVerifiedAt, eventAt('IN_TRANSIT'), 'CONFIRMED (status)'),
                carrier: (0, bol_layout_1.signatureOf)(s.driver?.user.fullName ?? '—', s.pickupPinVerifiedAt, eventAt('LOADING'), 'ASSIGNED (status)'),
                consignee: (0, bol_layout_1.signatureOf)(s.market.user.fullName, s.deliveryPinVerifiedAt, s.deliveredAt, 'CONFIRMED (status)'),
            },
        };
        const doc = (0, pdf_layout_1.newDoc)(`BOL ${data.bolNumber}`, lang);
        (0, bol_layout_1.renderBol)(doc, data);
        return this.collect(doc);
    }
    async receipt(viewer, shipmentId, lang = 'uz') {
        const { s, payment } = await this.load(shipmentId);
        this.assertAccess(viewer, s);
        if (!payment)
            throw new common_1.NotFoundException("Bu yuk uchun to'lov hali boshlanmagan");
        const code = this.sign('receipt', s, payment.amount);
        const no = payment.id.slice(0, 8).toUpperCase();
        const doc = (0, pdf_layout_1.newDoc)(`Chek ${no}`, lang);
        const t = (uz, ru, en) => (0, pdf_layout_1.tl)(doc, uz, ru, en);
        const ps = (x) => (lang === 'uz' ? PAY_UZ[x] : lang === 'ru' ? PAY_RU[x] : PAY_EN[x]) ?? x;
        (0, pdf_layout_1.header)(doc, t("TO'LOV CHEKI", 'ЧЕК ОБ ОПЛАТЕ', 'PAYMENT RECEIPT'), `№ ${no}  •  ${(0, pdf_layout_1.dt)(payment.createdAt)}`);
        (0, pdf_layout_1.sectionTitle)(doc, t("To'lov", 'Оплата', 'Payment'));
        (0, pdf_layout_1.rows)(doc, [
            [t("To'lov ID", 'ID платежа', 'Payment ID'), payment.id],
            ['Mahsulot summasi (fermerga)', (0, pdf_layout_1.som)(String(payment.amount))],
            ...(Number(payment.deliveryFee) > 0 ? [
                [t('Yetkazib berish haqi (haydovchiga)', 'Стоимость доставки (водителю)', 'Delivery fee (to driver)'), (0, pdf_layout_1.som)(String(payment.deliveryFee))],
                [t('Xizmat haqi (platforma)', 'Сервисный сбор (платформа)', 'Service fee (platform)'), (0, pdf_layout_1.som)(String(payment.serviceFee))],
            ] : []),
            [t("Jami (market to'ladi)", 'Итого (оплатил магазин)', 'Total (paid by market)'), (0, pdf_layout_1.som)(String(Number(payment.amount) + Number(payment.deliveryFee) + Number(payment.serviceFee)))],
            ...(Number(payment.feeAmount) > 0 ? [[t('Omborxona xizmat haqi (summaga kiradi)', 'Складской сбор (входит в сумму)', 'Warehouse fee (included in amount)'), (0, pdf_layout_1.som)(String(payment.feeAmount))]] : []),
            [t('Holati', 'Статус', 'Status'), ps(payment.status)],
            [t('Provayder', 'Провайдер', 'Provider'), payment.provider + (payment.providerRef ? ` (${payment.providerRef})` : '')],
            [t("Escrow'ga o'tgan", 'Поступило в эскроу', 'Held in escrow'), (0, pdf_layout_1.dt)(payment.heldAt)],
            [t("Fermerga o'tkazilgan", 'Переведено фермеру', 'Released to farmer'), (0, pdf_layout_1.dt)(payment.releasedAt)],
            [t('Qaytarilgan', 'Возвращено', 'Refunded'), (0, pdf_layout_1.dt)(payment.refundedAt)],
        ]);
        (0, pdf_layout_1.sectionTitle)(doc, t('Tomonlar', 'Стороны', 'Parties'));
        (0, pdf_layout_1.partyBoxes)(doc, [
            { title: t("To'lovchi (Market)", 'Плательщик (магазин)', 'Payer (Market)'), lines: [s.market.companyName, s.market.user.fullName, s.market.user.phone] },
            { title: t('Oluvchi (Fermer)', 'Получатель (фермер)', 'Payee (Farmer)'), lines: [s.farmer.farmName, s.farmer.user.fullName, s.farmer.user.phone] },
        ]);
        (0, pdf_layout_1.sectionTitle)(doc, t('Yuk', 'Груз', 'Cargo'));
        (0, pdf_layout_1.rows)(doc, [
            [t('Yuk ID', 'ID груза', 'Cargo ID'), s.id],
            [t('Mahsulot', 'Товар', 'Product'), `${s.cargoName} (${s.category})`],
            [t('Vazni', 'Вес', 'Weight'), (0, pdf_layout_1.kg)(String(s.weightKg))],
            [t('Marshrut', 'Маршрут', 'Route'), `${s.originRegion}, ${s.originDistrict} → ${s.destRegion}, ${s.destDistrict}`],
        ]);
        (0, pdf_layout_1.securityBlock)(doc, await this.qr('receipt', s.id, code), this.pretty(code), t("Bu chek AgrarGo tomonidan avtomatik shakllantirilgan. QR-kod yoki kod orqali haqiqiyligini tekshirish mumkin.", 'Этот чек сформирован AgrarGo автоматически. Подлинность можно проверить по QR-коду или коду.', 'This receipt was generated automatically by AgrarGo. Authenticity can be verified via the QR code or code.'));
        return this.collect(doc);
    }
    async verify(kind, shipmentId, rawCode) {
        const s = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, include: { booking: { include: { payment: true } }, warehouseOrder: { include: { payment: true } } } });
        if (!s)
            return { valid: false };
        const payment = s.booking?.payment ?? s.warehouseOrder?.payment ?? null;
        const expected = Buffer.from(this.sign(kind, s, payment?.amount ?? null));
        const given = Buffer.from(rawCode.replace(/-/g, '').toUpperCase());
        const valid = expected.length === given.length && (0, crypto_1.timingSafeEqual)(expected, given);
        if (!valid)
            return { valid: false };
        return { valid: true, kind, cargoName: s.cargoName, weightKg: Number(s.weightKg), status: s.status, issuedAt: s.createdAt };
    }
};
exports.DocumentsService = DocumentsService;
exports.DocumentsService = DocumentsService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], DocumentsService);
//# sourceMappingURL=documents.service.js.map