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
exports.OfferController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const subscription_guard_1 = require("../subscription/subscription.guard");
const offer_dto_1 = require("./dto/offer.dto");
const offer_service_1 = require("./offer.service");
let OfferController = class OfferController {
    constructor(offers) {
        this.offers = offers;
    }
    create(user, dto) {
        return this.offers.create(this.marketId(user), dto);
    }
    mine(user) {
        return this.offers.listForMarket(this.marketId(user));
    }
    acceptCounter(user, id) {
        return this.offers.marketAcceptCounter(this.marketId(user), id);
    }
    cancel(user, id) {
        return this.offers.marketCancel(this.marketId(user), id);
    }
    incoming(user) {
        return this.offers.listForFarmer(this.farmerId(user));
    }
    accept(user, id) {
        return this.offers.farmerAccept(this.farmerId(user), id);
    }
    reject(user, id) {
        return this.offers.farmerReject(this.farmerId(user), id);
    }
    counter(user, id, dto) {
        return this.offers.farmerCounter(this.farmerId(user), id, dto);
    }
    marketId(user) {
        if (!user.market)
            throw new common_1.ForbiddenException('Market profili topilmadi');
        return user.market.id;
    }
    farmerId(user) {
        if (!user.farmer)
            throw new common_1.ForbiddenException('Fermer profili topilmadi');
        return user.farmer.id;
    }
};
exports.OfferController = OfferController;
__decorate([
    (0, common_1.Post)(),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    (0, common_1.UseGuards)(subscription_guard_1.SubscriptionGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, offer_dto_1.CreateOfferDto]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "mine", null);
__decorate([
    (0, common_1.Post)(':id/accept-counter'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "acceptCounter", null);
__decorate([
    (0, common_1.Post)(':id/cancel'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "cancel", null);
__decorate([
    (0, common_1.Get)('incoming'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "incoming", null);
__decorate([
    (0, common_1.Post)(':id/accept'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "accept", null);
__decorate([
    (0, common_1.Post)(':id/reject'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "reject", null);
__decorate([
    (0, common_1.Post)(':id/counter'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, offer_dto_1.CounterOfferDto]),
    __metadata("design:returntype", void 0)
], OfferController.prototype, "counter", null);
exports.OfferController = OfferController = __decorate([
    (0, common_1.Controller)('offers'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [offer_service_1.OfferService])
], OfferController);
//# sourceMappingURL=offer.controller.js.map