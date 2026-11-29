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
exports.LocalOrdersController = exports.LocalMarketController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const subscription_guard_1 = require("../subscription/subscription.guard");
const ebol_dto_1 = require("../ebol/dto/ebol.dto");
const local_dto_1 = require("./dto/local.dto");
const local_order_service_1 = require("./local-order.service");
const STAFF = [client_1.Role.DISPATCHER, client_1.Role.ADMIN];
let LocalMarketController = class LocalMarketController {
    constructor(local) {
        this.local = local;
    }
    market(q) { return this.local.market(q); }
    quote(q) { return this.local.quote(q.productId, q.quantityKg); }
    cartQuote(dto) { return this.local.cartQuote(dto.items); }
};
exports.LocalMarketController = LocalMarketController;
__decorate([
    (0, common_1.Get)('market'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [local_dto_1.LocalMarketQuery]),
    __metadata("design:returntype", void 0)
], LocalMarketController.prototype, "market", null);
__decorate([
    (0, common_1.Get)('quote'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [local_dto_1.QuoteQuery]),
    __metadata("design:returntype", void 0)
], LocalMarketController.prototype, "quote", null);
__decorate([
    (0, common_1.Post)('cart/quote'),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [local_dto_1.CartQuoteDto]),
    __metadata("design:returntype", void 0)
], LocalMarketController.prototype, "cartQuote", null);
exports.LocalMarketController = LocalMarketController = __decorate([
    (0, common_1.Controller)('local'),
    __metadata("design:paramtypes", [local_order_service_1.LocalOrderService])
], LocalMarketController);
let LocalOrdersController = class LocalOrdersController {
    constructor(local) {
        this.local = local;
    }
    create(user, dto) { return this.local.create(user, dto); }
    checkoutBulk(user, dto) { return this.local.checkoutBulk(user, dto); }
    checkout(user, id) { return this.local.checkoutView(user, id); }
    mine(user, q) { return this.local.mine(user, q); }
    confirm(user, id) { return this.local.consumerConfirm(user, id); }
    farmer(user, q) { return this.local.farmerSales(user, q); }
    hub(user, q) { return this.local.hubOrders(user, q); }
    packStart(user, id) { return this.local.startPacking(user, id); }
    packed(user, id) { return this.local.markPacked(user, id); }
    packGroup(user, id, dto) { return this.local.packGroup(user, id, !!dto?.ready); }
    damage(user, id, dto) { return this.local.reportDamage(user, id, dto); }
    cancel(user, id, dto) { return this.local.cancel(user, id, dto); }
    courierMe(user) { return this.local.courierMe(user.id); }
    courierMode(user, dto) { return this.local.setCourierMode(user, dto); }
    courierAvailable(user) { return this.local.courierAvailable(user); }
    courierMine(user, q) { return this.local.courierMine(user, q); }
    accept(user, id, dto) { return this.local.courierAccept(user, id, dto?.appointmentId); }
    deliver(user, id, dto) { return this.local.courierDeliver(user, id, dto.code); }
    ebolOtp(user, id) { return this.local.ebolRequest(user, id); }
    ebolSign(user, id, dto) { return this.local.ebolSign(user, id, dto.code); }
    one(user, id) { return this.local.get(user, id); }
};
exports.LocalOrdersController = LocalOrdersController;
__decorate([
    (0, common_1.Post)('orders'),
    (0, roles_decorator_1.Roles)(client_1.Role.CONSUMER, client_1.Role.MARKET),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, local_dto_1.CreateLocalOrderDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "create", null);
__decorate([
    (0, common_1.Post)('orders/checkout-bulk'),
    (0, roles_decorator_1.Roles)(client_1.Role.CONSUMER, client_1.Role.MARKET),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, local_dto_1.BulkCheckoutDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "checkoutBulk", null);
__decorate([
    (0, common_1.Get)('checkouts/:id'),
    (0, roles_decorator_1.Roles)(client_1.Role.CONSUMER, client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "checkout", null);
__decorate([
    (0, common_1.Get)('orders/mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.CONSUMER, client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, local_dto_1.ListLocalOrdersQuery]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "mine", null);
__decorate([
    (0, common_1.Post)('orders/:id/confirm'),
    (0, roles_decorator_1.Roles)(client_1.Role.CONSUMER, client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "confirm", null);
__decorate([
    (0, common_1.Get)('farmer/orders'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, local_dto_1.ListLocalOrdersQuery]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "farmer", null);
__decorate([
    (0, common_1.Get)('hub/orders'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, local_dto_1.ListLocalOrdersQuery]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "hub", null);
__decorate([
    (0, common_1.Post)('orders/:id/pack-start'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "packStart", null);
__decorate([
    (0, common_1.Post)('orders/:id/packed'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "packed", null);
__decorate([
    (0, common_1.Post)('orders/:id/pack-group'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, local_dto_1.PackGroupDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "packGroup", null);
__decorate([
    (0, common_1.Post)('orders/:id/damage'),
    (0, roles_decorator_1.Roles)(...STAFF),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, local_dto_1.DamageReportDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "damage", null);
__decorate([
    (0, common_1.Post)('orders/:id/cancel'),
    (0, roles_decorator_1.Roles)(client_1.Role.CONSUMER, client_1.Role.MARKET, ...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, local_dto_1.CancelOrderDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "cancel", null);
__decorate([
    (0, common_1.Get)('courier/me'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "courierMe", null);
__decorate([
    (0, common_1.Patch)('courier/mode'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, local_dto_1.CourierModeDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "courierMode", null);
__decorate([
    (0, common_1.Get)('courier/available'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "courierAvailable", null);
__decorate([
    (0, common_1.Get)('courier/mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, local_dto_1.ListLocalOrdersQuery]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "courierMine", null);
__decorate([
    (0, common_1.Post)('orders/:id/accept'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, common_1.UseGuards)(subscription_guard_1.SubscriptionGuard),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, local_dto_1.AcceptOrderDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "accept", null);
__decorate([
    (0, common_1.Post)('orders/:id/deliver'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, local_dto_1.DeliverDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "deliver", null);
__decorate([
    (0, common_1.Post)('orders/:id/ebol/otp'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "ebolOtp", null);
__decorate([
    (0, common_1.Post)('orders/:id/ebol/sign'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, ebol_dto_1.SignEBolDto]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "ebolSign", null);
__decorate([
    (0, common_1.Get)('orders/:id'),
    (0, roles_decorator_1.Roles)(client_1.Role.CONSUMER, client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.DRIVER, ...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], LocalOrdersController.prototype, "one", null);
exports.LocalOrdersController = LocalOrdersController = __decorate([
    (0, common_1.Controller)('local'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.HUB_ADMIN),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [local_order_service_1.LocalOrderService])
], LocalOrdersController);
//# sourceMappingURL=local.controller.js.map