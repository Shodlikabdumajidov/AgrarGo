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
exports.OfferController = exports.AcceptOfferDto = void 0;
const common_1 = require("@nestjs/common");
const class_validator_1 = require("class-validator");
const throttle_profile_1 = require("../security/throttle-profile");
const current_user_decorator_1 = require("../common/current-user.decorator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const offer_service_1 = require("./offer.service");
const offer_1 = require("./offer");
class AcceptOfferDto {
}
exports.AcceptOfferDto = AcceptOfferDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], AcceptOfferDto.prototype, "version", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AcceptOfferDto.prototype, "accept", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['LOGIN', 'RE_ACCEPT', 'ACTION']),
    __metadata("design:type", Object)
], AcceptOfferDto.prototype, "context", void 0);
let OfferController = class OfferController {
    constructor(offers) {
        this.offers = offers;
    }
    current() { return { version: offer_1.CURRENT_OFFER_VERSION, effectiveFrom: offer_1.OFFER_EFFECTIVE_FROM }; }
    status(user) { return this.offers.status(user.id); }
    accept(user, dto, ip, ua) {
        if (!dto.accept)
            throw new common_1.BadRequestException("Ommaviy offertani qabul qilish tasdiqlanmadi");
        return this.offers.accept(user.id, dto.version, dto.context ?? 'RE_ACCEPT', ip, ua);
    }
};
exports.OfferController = OfferController;
__decorate([
    (0, common_1.Get)('current'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "current", null);
__decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Get)('status'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "status", null);
__decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, throttle_profile_1.ThrottleProfile)('pwchange'),
    (0, common_1.Post)('accept'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Ip)()),
    __param(3, (0, common_1.Headers)('user-agent')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, AcceptOfferDto, String, String]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "accept", null);
exports.OfferController = OfferController = __decorate([
    (0, common_1.Controller)('offer'),
    __metadata("design:paramtypes", [offer_service_1.OfferService])
], OfferController);
//# sourceMappingURL=offer.controller.js.map