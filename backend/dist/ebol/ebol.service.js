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
exports.EBolService = exports.EBOL_RESEND_COOLDOWN_SEC = exports.EBOL_MAX_ATTEMPTS = void 0;
const common_1 = require("@nestjs/common");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const sms_provider_1 = require("../sms/sms-provider");
const ebol_otp_1 = require("./ebol-otp");
exports.EBOL_MAX_ATTEMPTS = 5;
exports.EBOL_RESEND_COOLDOWN_SEC = 60;
const logger = new common_1.Logger('EBOL');
let EBolService = class EBolService {
    constructor(prisma, sms, env) {
        this.prisma = prisma;
        this.sms = sms;
        this.env = env;
    }
    get enforced() { return this.env.EBOL_ENFORCE; }
    table(kind, db = this.prisma) {
        return kind === 'SHIPMENT' ? db.shipment : db.localOrder;
    }
    async issue(kind, id, farmerPhone) {
        const ttlMs = this.env.EBOL_OTP_TTL_MIN * 60_000;
        const row = await this.table(kind).findUnique({ where: { id }, select: { isSigned: true, pickupOtpExpiresAt: true } });
        if (!row)
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (row.isSigned)
            throw new common_1.ConflictException('Yuk allaqachon imzolangan');
        const now = Date.now();
        if (row.pickupOtpExpiresAt) {
            const wait = row.pickupOtpExpiresAt.getTime() - ttlMs + exports.EBOL_RESEND_COOLDOWN_SEC * 1000 - now;
            if (wait > 0)
                throw new common_1.HttpException(`Kod yaqinda yuborilgan. ${Math.ceil(wait / 1000)} soniyadan keyin qayta urinib ko'ring`, common_1.HttpStatus.TOO_MANY_REQUESTS);
        }
        const code = (0, ebol_otp_1.generatePickupCode)();
        const expiresAt = new Date(now + ttlMs);
        const saved = await this.table(kind).updateMany({
            where: { id, isSigned: false },
            data: { pickupOtp: (0, ebol_otp_1.hashPickupCode)(this.env.JWT_SECRET, kind, id, code), pickupOtpExpiresAt: expiresAt, pickupOtpAttempts: 0 },
        });
        if (saved.count === 0)
            throw new common_1.ConflictException('Yuk allaqachon imzolangan');
        try {
            const sent = await this.sms.send(farmerPhone, `AgrarGo e-BOL: yukni topshirish kodi ${code}. Faqat haydovchi yukni olayotganda ayting. ${this.env.EBOL_OTP_TTL_MIN} daqiqa amal qiladi.`);
            if (sent && sent.delivered === false) {
                await this.table(kind).updateMany({ where: { id }, data: { pickupOtp: null, pickupOtpExpiresAt: null } });
                throw new common_1.ConflictException({ statusCode: 409, code: 'TELEGRAM_NOT_LINKED', message: "Fermer Telegram botni ulamagan, kod yuborilmadi. Fermer botda «Start» ni bosib raqamini ulashi kerak", botLink: `https://t.me/${this.env.TELEGRAM_BOT_USERNAME}` });
            }
        }
        catch (e) {
            if (e instanceof common_1.HttpException)
                throw e;
            logger.error(`e-BOL SMS yuborilmadi (${kind} ${id}): ${e.message}`);
            await this.table(kind).updateMany({ where: { id }, data: { pickupOtp: null, pickupOtpExpiresAt: null } });
            throw new common_1.ServiceUnavailableException("SMS yuborib bo'lmadi. Birozdan keyin qayta urinib ko'ring");
        }
        return { sent: true, phone: (0, ebol_otp_1.maskPhone)(farmerPhone), expiresAt, resendAfterSeconds: exports.EBOL_RESEND_COOLDOWN_SEC };
    }
    async verify(kind, id, code) {
        const row = await this.table(kind).findUnique({ where: { id }, select: { isSigned: true, pickupOtp: true, pickupOtpExpiresAt: true } });
        if (!row)
            throw new common_1.NotFoundException('Yuk topilmadi');
        if (row.isSigned)
            throw new common_1.ConflictException('Yuk allaqachon imzolangan');
        if (!row.pickupOtp || !row.pickupOtpExpiresAt)
            throw new common_1.BadRequestException('Avval kodni yuborish kerak');
        if (row.pickupOtpExpiresAt.getTime() < Date.now())
            throw new common_1.BadRequestException("Kod muddati tugagan. Yangi kod so'rang");
        const reserved = await this.table(kind).updateMany({ where: { id, isSigned: false, pickupOtpAttempts: { lt: exports.EBOL_MAX_ATTEMPTS } }, data: { pickupOtpAttempts: { increment: 1 } } });
        if (reserved.count === 0)
            throw new common_1.HttpException("Urinishlar tugadi. Yangi kod so'rang", common_1.HttpStatus.TOO_MANY_REQUESTS);
        if (!(0, ebol_otp_1.pickupCodeMatches)(this.env.JWT_SECRET, kind, id, code, row.pickupOtp))
            throw new common_1.BadRequestException("Kod noto'g'ri");
    }
    async finalize(tx, p) {
        const claimed = await this.table(p.kind, tx).updateMany({
            where: { id: p.id, isSigned: false },
            data: { isSigned: true, pickupOtp: null, pickupOtpExpiresAt: null, pickupOtpAttempts: 0 },
        });
        if (claimed.count === 0)
            throw new common_1.ConflictException('Yuk allaqachon imzolangan');
        const signedAt = new Date();
        return tx.eBolContract.create({
            data: {
                ...(p.kind === 'SHIPMENT' ? { shipmentId: p.id } : { localOrderId: p.id }),
                driverId: p.driverId, farmerId: p.farmerId, signedAt,
                contractHash: (0, ebol_otp_1.contractFingerprint)({ kind: p.kind, refId: p.id, driverId: p.driverId, farmerId: p.farmerId, signedAt }),
            },
        });
    }
};
exports.EBolService = EBolService;
exports.EBolService = EBolService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(sms_provider_1.SMS_PROVIDER)),
    __param(2, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object, Object])
], EBolService);
//# sourceMappingURL=ebol.service.js.map