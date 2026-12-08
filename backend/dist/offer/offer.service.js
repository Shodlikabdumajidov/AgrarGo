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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OfferService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const offer_1 = require("./offer");
let OfferService = class OfferService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async status(userId) {
        const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { offerAccepted: true, offerVersion: true, offerAcceptedAt: true } });
        return { currentVersion: offer_1.CURRENT_OFFER_VERSION, accepted: u.offerAccepted, acceptedVersion: u.offerVersion, acceptedAt: u.offerAcceptedAt, required: !(0, offer_1.hasAcceptedCurrentOffer)(u) };
    }
    async accept(userId, version, context, ip, userAgent) {
        if (version !== offer_1.CURRENT_OFFER_VERSION) {
            throw new common_1.ConflictException({ statusCode: 409, code: 'OFFER_VERSION_STALE', currentVersion: offer_1.CURRENT_OFFER_VERSION, message: "Offerta yangilangan: joriy versiyani ko'rib chiqing va qayta tasdiqlang" });
        }
        const data = (0, offer_1.offerAcceptData)(ip);
        await this.prisma.$transaction([
            this.prisma.user.update({ where: { id: userId }, data }),
            this.prisma.offerAcceptance.create({ data: { userId, version: offer_1.CURRENT_OFFER_VERSION, context, ip: data.offerAcceptedIp, userAgent: userAgent?.slice(0, 300), acceptedAt: data.offerAcceptedAt } }),
        ]);
        return { accepted: true, version: offer_1.CURRENT_OFFER_VERSION, acceptedAt: data.offerAcceptedAt };
    }
};
exports.OfferService = OfferService;
exports.OfferService = OfferService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], OfferService);
//# sourceMappingURL=offer.service.js.map