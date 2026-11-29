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
exports.DriversController = exports.ShipmentController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const subscription_guard_1 = require("../subscription/subscription.guard");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const ebol_dto_1 = require("../ebol/dto/ebol.dto");
const chain_accept_dto_1 = require("./dto/chain-accept.dto");
const location_dto_1 = require("./dto/location.dto");
const location_service_1 = require("./tracking/location.service");
const confirm_pin_dto_1 = require("./dto/confirm-pin.dto");
const list_shipments_query_1 = require("./dto/list-shipments.query");
const shipment_service_1 = require("./shipment.service");
const bid_service_1 = require("./bid.service");
const bid_dto_1 = require("./dto/bid.dto");
let ShipmentController = class ShipmentController {
    constructor(shipments, locations, bids) {
        this.shipments = shipments;
        this.locations = locations;
        this.bids = bids;
    }
    viewer(user) {
        return { role: user.role, driverId: user.driver?.id, farmerId: user.farmer?.id, marketId: user.market?.id };
    }
    placeBid(user, id, dto) {
        return this.bids.place(this.viewer(user), id, dto.price, dto.note);
    }
    listBids(user, id) {
        return this.bids.list(this.viewer(user), id);
    }
    acceptBid(user, id, bidId, dto) {
        return this.bids.accept(this.viewer(user), id, bidId, dto.acknowledgeRisk);
    }
    openDispute(user, id, dto) {
        return this.shipments.openDispute(this.viewer(user), id, dto.reason);
    }
    resolveDispute(id) {
        return this.shipments.resolveDispute(id);
    }
    unassigned() {
        return this.shipments.listUnassigned();
    }
    disputes() {
        return this.shipments.listDisputed();
    }
    assignDriver(id, dto) {
        return this.shipments.assignDriver(id, dto.driverId, dto.acknowledgeRisk);
    }
    available(user, query) {
        return this.shipments.listAvailable(this.driver(user), query);
    }
    trihaulBatch(user) {
        return this.shipments.trihaulBatch(this.driver(user));
    }
    chainAccept(user, dto) {
        return this.shipments.acceptChain(this.driver(user), dto.firstId, dto.secondId);
    }
    deliver(user, id, dto) {
        return this.shipments.confirmDelivery(this.driver(user).id, id, dto.pin);
    }
    confirmPickup(user, id, dto) {
        if (!user.farmer)
            throw new common_1.ForbiddenException('Fermer profili topilmadi');
        return this.shipments.confirmPickup(user.farmer.id, id, dto.pin);
    }
    trihaul(user, id) {
        return this.shipments.trihaul(this.driver(user), id);
    }
    accept(user, id, body) {
        return this.shipments.accept(this.driver(user), id, body?.acknowledgeRisk);
    }
    ltlSuggestions(user, id) {
        return this.shipments.ltlSuggestions(this.driver(user).id, id);
    }
    release(user, id) {
        return this.shipments.release(this.driver(user).id, id);
    }
    advance(user, id) {
        return this.shipments.advance(this.driver(user).id, id);
    }
    arrived(user, id) {
        return this.shipments.arrived(this.driver(user).id, id);
    }
    sign(user, id, dto) {
        return this.shipments.sign(this.driver(user).id, id, dto.code);
    }
    eld(user, query) {
        return this.locations.eld(this.driver(user).id, query.days ?? 7);
    }
    sendLocation(user, id, dto) {
        return this.locations.record(this.driver(user).id, id, dto);
    }
    location(user, id) {
        return this.locations.current(user, id);
    }
    mine(user, query) {
        return this.shipments.listMine(user, query);
    }
    driver(user) {
        if (!user.driver)
            throw new common_1.ForbiddenException('Haydovchi profili topilmadi');
        return user.driver;
    }
};
exports.ShipmentController = ShipmentController;
__decorate([
    (0, common_1.Post)(':id/bids'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, bid_dto_1.PlaceBidDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "placeBid", null);
__decorate([
    (0, common_1.Get)(':id/bids'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "listBids", null);
__decorate([
    (0, common_1.Post)(':id/bids/:bidId/accept'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('bidId', common_1.ParseUUIDPipe)),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, bid_dto_1.AcceptBidDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "acceptBid", null);
__decorate([
    (0, common_1.Post)(':id/dispute'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.MARKET),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, bid_dto_1.OpenDisputeDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "openDispute", null);
__decorate([
    (0, common_1.Post)(':id/dispute/resolve'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "resolveDispute", null);
__decorate([
    (0, common_1.Get)('unassigned'),
    (0, roles_decorator_1.Roles)(client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.HUB_ADMIN),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "unassigned", null);
__decorate([
    (0, common_1.Get)('disputes'),
    (0, roles_decorator_1.Roles)(client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.HUB_ADMIN),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "disputes", null);
__decorate([
    (0, common_1.Post)(':id/assign-driver'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.HUB_ADMIN),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, list_shipments_query_1.AssignDriverDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "assignDriver", null);
__decorate([
    (0, common_1.Get)('available'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, list_shipments_query_1.AvailableShipmentsFilterQuery]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "available", null);
__decorate([
    (0, common_1.Get)('trihaul'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "trihaulBatch", null);
__decorate([
    (0, common_1.Post)('chain-accept'),
    (0, common_1.UseGuards)(subscription_guard_1.SubscriptionGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, chain_accept_dto_1.ChainAcceptDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "chainAccept", null);
__decorate([
    (0, common_1.Post)(':id/deliver'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, confirm_pin_dto_1.ConfirmPinDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "deliver", null);
__decorate([
    (0, common_1.Post)(':id/confirm-pickup'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, confirm_pin_dto_1.ConfirmPinDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "confirmPickup", null);
__decorate([
    (0, common_1.Get)(':id/trihaul'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "trihaul", null);
__decorate([
    (0, common_1.Post)(':id/accept'),
    (0, common_1.UseGuards)(subscription_guard_1.SubscriptionGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, list_shipments_query_1.AcknowledgeRiskDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "accept", null);
__decorate([
    (0, common_1.Get)(':id/ltl-suggestions'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "ltlSuggestions", null);
__decorate([
    (0, common_1.Post)(':id/release'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "release", null);
__decorate([
    (0, common_1.Patch)(':id/advance'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "advance", null);
__decorate([
    (0, common_1.Post)(':id/arrived'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "arrived", null);
__decorate([
    (0, common_1.Post)(':id/sign'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, ebol_dto_1.SignEBolDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "sign", null);
__decorate([
    (0, common_1.Get)('eld'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, location_dto_1.EldQuery]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "eld", null);
__decorate([
    (0, common_1.Post)(':id/location'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, throttle_profile_1.ThrottleProfile)('location'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, location_dto_1.SendLocationDto]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "sendLocation", null);
__decorate([
    (0, common_1.Get)(':id/location'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.ADMIN),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "location", null);
__decorate([
    (0, common_1.Get)('mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.FARMER, client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, list_shipments_query_1.ListShipmentsQuery]),
    __metadata("design:returntype", void 0)
], ShipmentController.prototype, "mine", null);
exports.ShipmentController = ShipmentController = __decorate([
    (0, common_1.Controller)('shipments'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [shipment_service_1.ShipmentService, location_service_1.LocationService, bid_service_1.BidService])
], ShipmentController);
let DriversController = class DriversController {
    constructor(shipments) {
        this.shipments = shipments;
    }
    available(query) {
        return this.shipments.availableDrivers(query);
    }
};
exports.DriversController = DriversController;
__decorate([
    (0, common_1.Get)('available'),
    (0, roles_decorator_1.Roles)(client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.HUB_ADMIN),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [list_shipments_query_1.AvailableDriversQuery]),
    __metadata("design:returntype", void 0)
], DriversController.prototype, "available", null);
exports.DriversController = DriversController = __decorate([
    (0, common_1.Controller)('drivers'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [shipment_service_1.ShipmentService])
], DriversController);
//# sourceMappingURL=shipment.controller.js.map