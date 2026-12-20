"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = exports.USER_WITH_PROFILES = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const client_1 = require("@prisma/client");
const bcrypt = __importStar(require("bcrypt"));
const crypto_1 = require("crypto");
const role_labels_1 = require("../common/role-labels");
const public_user_1 = require("../common/public-user");
const app_env_module_1 = require("../config/app-env.module");
const prisma_service_1 = require("../prisma/prisma.service");
const webapp_auth_1 = require("../telegram/webapp-auth");
const telegram_service_1 = require("../telegram/telegram.service");
const phone_otp_service_1 = require("./password/phone-otp.service");
const offer_1 = require("../offer/offer");
const subscription_logic_1 = require("../subscription/subscription.logic");
const TIMING_DUMMY_HASH = bcrypt.hashSync('timing-protection-dummy', 10);
const OFFER_REQUIRED_MESSAGE = "Ro'yxatdan o'tish uchun Ommaviy offerta shartlarini qabul qilishingiz kerak";
exports.USER_WITH_PROFILES = { farmer: true, driver: true, market: true, consumer: true };
let AuthService = class AuthService {
    constructor(prisma, jwt, phoneOtp, telegram, env) {
        this.prisma = prisma;
        this.jwt = jwt;
        this.phoneOtp = phoneOtp;
        this.telegram = telegram;
        this.env = env;
    }
    registerFarmer(dto, meta) {
        const { phone, password, fullName, otpToken, acceptOffer, farmName, region, district, ...rest } = dto;
        const base = this.withPassword(dto);
        return this.register(client_1.Role.FARMER, base, { farmer: { create: { ...rest, farmName: farmName?.trim() || fullName.trim(), region: region ?? '', district: district ?? '' } } }, meta);
    }
    withPassword(dto) {
        return { ...dto, password: dto.password ?? `Ag${(0, crypto_1.randomBytes)(12).toString('base64url')}9a` };
    }
    registerDriver(dto, meta) {
        const { phone, password, fullName, otpToken, acceptOffer, plateNumber, vehicleType, capacityKg, region, ...driver } = dto;
        const plate = plateNumber ? plateNumber.replace(/[\s-]/g, '').toUpperCase() : `NEW${(0, crypto_1.randomBytes)(6).toString('hex').toUpperCase()}`;
        return this.register(client_1.Role.DRIVER, this.withPassword(dto), {
            driver: { create: { ...driver, plateNumber: plate, vehicleType: vehicleType ?? '', capacityKg: capacityKg ?? 0, region: region ?? '' } },
        }, meta);
    }
    registerMarket(dto, meta) {
        const { phone, password, fullName, otpToken, acceptOffer, companyName, region, district, ...market } = dto;
        return this.register(client_1.Role.MARKET, this.withPassword(dto), { market: { create: { ...market, companyName: companyName?.trim() || fullName.trim(), region: region ?? '', district: district ?? '' } } }, meta);
    }
    registerConsumer(dto, meta) {
        const { phone, password, fullName, otpToken, acceptOffer, region, district, ...consumer } = dto;
        return this.register(client_1.Role.CONSUMER, this.withPassword(dto), { consumer: { create: { ...consumer, region: region ?? '', district: district ?? '' } } }, meta);
    }
    async login(dto) {
        const user = await this.prisma.user.findUnique({
            where: { phone: dto.phone },
            include: exports.USER_WITH_PROFILES,
        });
        const passwordMatches = await bcrypt.compare(dto.password, user?.passwordHash ?? TIMING_DUMMY_HASH);
        if (user && passwordMatches && user.bannedAt)
            throw new common_1.UnauthorizedException(`Akkauntingiz qizil yulduzchalar (${user.penaltyPoints}/5) sababli BANNED qilindi. Murojaat uchun platforma qo'llab-quvvatlashiga yozing`);
        if (!user || !user.isActive || !passwordMatches)
            throw new common_1.UnauthorizedException("Telefon raqam yoki parol noto'g'ri");
        if (dto.role && user.role !== dto.role) {
            throw new common_1.ConflictException(`${(0, role_labels_1.roleTakenMessage)(user.role)}. ${role_labels_1.ROLE_LABEL[dto.role]} sifatida kirib bo'lmaydi`);
        }
        return this.buildResponse(user);
    }
    async loginVerifiedPhone(phone) {
        const user = await this.prisma.user.findUnique({ where: { phone }, include: exports.USER_WITH_PROFILES });
        if (!user || !user.isActive)
            throw new common_1.UnauthorizedException("Kod noto'g'ri yoki muddati o'tgan. Yangi kod so'rang");
        if (user.bannedAt)
            throw new common_1.UnauthorizedException(`Akkauntingiz qizil yulduzchalar (${user.penaltyPoints}/5) sababli BANNED qilindi. Murojaat uchun platforma qo'llab-quvvatlashiga yozing`);
        return this.buildResponse(user);
    }
    async loginByTelegramInitData(initData) {
        if (!this.env.TELEGRAM_BOT_TOKEN)
            throw new common_1.ServiceUnavailableException('Telegram bot hozircha sozlanmagan');
        const r = (0, webapp_auth_1.verifyInitData)(initData, this.env.TELEGRAM_BOT_TOKEN, this.env.WEBAPP_AUTH_MAX_AGE_SEC);
        if (!r.ok)
            throw new common_1.UnauthorizedException('Telegram initData yaroqsiz yoki eskirgan');
        const user = await this.prisma.user.findUnique({ where: { telegramChatId: String(r.user.id) }, include: exports.USER_WITH_PROFILES });
        if (!user || !user.isActive) {
            return { linked: false, telegramUser: { id: r.user.id, firstName: r.user.first_name ?? '', languageCode: r.user.language_code ?? null }, botUsername: this.env.TELEGRAM_BOT_USERNAME };
        }
        if (user.bannedAt)
            throw new common_1.UnauthorizedException(`Akkauntingiz qizil yulduzchalar (${user.penaltyPoints}/5) sababli BANNED qilindi`);
        return { linked: true, ...this.buildResponse(user) };
    }
    async register(role, base, profile, meta) {
        if (this.env.OFFER_ENFORCE && base.acceptOffer !== true)
            throw new common_1.BadRequestException(OFFER_REQUIRED_MESSAGE);
        const offer = base.acceptOffer === true ? (0, offer_1.offerAcceptData)(meta?.ip) : null;
        const existing = await this.prisma.user.findUnique({
            where: { phone: base.phone },
            select: { role: true },
        });
        if (existing)
            throw new common_1.ConflictException((0, role_labels_1.roleTakenMessage)(existing.role));
        if ((this.env.REGISTER_OTP_ENFORCE || base.otpToken) && !(await this.phoneOtp.isValid(base.phone, base.otpToken)))
            throw new common_1.BadRequestException(phone_otp_service_1.OTP_REQUIRED_MESSAGE);
        const passwordHash = await bcrypt.hash(base.password, 10);
        try {
            const user = await this.prisma.user.create({
                data: { phone: base.phone, passwordHash, fullName: base.fullName, role, trialEndsAt: (0, subscription_logic_1.trialEndsFromNow)(), ...profile,
                    ...(offer ? { ...offer, offerAcceptances: { create: { version: offer.offerVersion, context: 'REGISTER', ip: offer.offerAcceptedIp, userAgent: meta?.userAgent?.slice(0, 300), acceptedAt: offer.offerAcceptedAt } } } : {}) },
                include: exports.USER_WITH_PROFILES,
            });
            await this.telegram.linkChatAfterRegister(user.id, base.otpToken);
            await this.phoneOtp.consume(base.otpToken);
            return this.buildResponse(user);
        }
        catch (e) {
            if (e instanceof client_1.Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
                const target = String(e.meta?.target ?? '');
                if (target.includes('stir'))
                    throw new common_1.ConflictException("Bu STIR allaqachon ro'yxatdan o'tgan");
                if (target.includes('plateNumber'))
                    throw new common_1.ConflictException("Bu davlat raqami allaqachon ro'yxatdan o'tgan");
                const again = await this.prisma.user.findUnique({ where: { phone: base.phone }, select: { role: true } });
                throw new common_1.ConflictException(again ? (0, role_labels_1.roleTakenMessage)(again.role) : "Bu telefon raqam allaqachon ro'yxatdan o'tgan");
            }
            throw e;
        }
    }
    signAccessToken(user) {
        return this.jwt.sign({ sub: user.id, role: user.role, tv: user.tokenVersion });
    }
    buildResponse(user) {
        return { accessToken: this.signAccessToken(user), user: (0, public_user_1.publicUser)(user) };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)(app_env_module_1.APP_ENV)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService,
        phone_otp_service_1.PhoneOtpService,
        telegram_service_1.TelegramService, Object])
], AuthService);
//# sourceMappingURL=auth.service.js.map