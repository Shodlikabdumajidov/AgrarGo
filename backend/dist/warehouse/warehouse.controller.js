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
exports.WarehouseController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const client_1 = require("@prisma/client");
const multer_1 = require("multer");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const subscription_guard_1 = require("../subscription/subscription.guard");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const warehouse_dto_1 = require("./dto/warehouse.dto");
const warehouse_order_service_1 = require("./warehouse-order.service");
const warehouse_service_1 = require("./warehouse.service");
const STAFF = [client_1.Role.DISPATCHER, client_1.Role.ADMIN];
const uuid = new common_1.ParseUUIDPipe();
let WarehouseController = class WarehouseController {
    constructor(items, orders) {
        this.items = items;
        this.orders = orders;
    }
    announce(user, dto) {
        return this.items.announce(user.farmer.id, dto);
    }
    cancelAnnouncement(user, id) {
        return this.items.cancelAnnouncement(user.farmer.id, id);
    }
    mine(user, q) {
        return this.items.listMine(user.farmer.id, q);
    }
    feed(q) {
        return this.items.feed(q);
    }
    all(q) {
        return this.items.listAll(q);
    }
    scan(code) {
        return this.items.scan(code);
    }
    one(user, id) {
        return this.items.getOne(user, id);
    }
    receive(user, id, dto) {
        return this.items.receive(user.id, id, dto);
    }
    inspect(user, id, dto) {
        return this.items.inspect(user.id, id, dto);
    }
    move(user, id, dto) {
        return this.items.move(user.id, id, dto);
    }
    sort(user, id, dto) {
        return this.items.sort(user.id, id, dto);
    }
    count(user, id, dto) {
        return this.items.count(user.id, id, dto);
    }
    photo(user, id, file) {
        return this.items.setPhoto(user, id, file);
    }
    units() {
        return this.items.listUnits();
    }
    createUnit(dto) {
        return this.items.createUnit(dto);
    }
    defaults() {
        return this.items.createDefaultUnits();
    }
    reading(id, dto) {
        return this.items.recordReading(id, dto);
    }
    inventory() {
        return this.items.inventory();
    }
    createOrder(user, dto) {
        return this.orders.create(user.market.id, dto);
    }
    myOrders(user, q) {
        return this.orders.listMine(user, q);
    }
    allOrders(q) {
        return this.orders.listAll(q);
    }
    drivers() {
        return this.orders.drivers();
    }
    picking(id) {
        return this.orders.startPicking(id);
    }
    picked(id) {
        return this.orders.picked(id);
    }
    assign(id, dto) {
        return this.orders.assign(id, dto);
    }
    dispatch(user, id) {
        return this.orders.dispatch(user.id, id);
    }
    cancel(user, id) {
        return this.orders.cancel(user, id);
    }
    deliver(user, id) {
        return this.orders.deliver(user, id);
    }
};
exports.WarehouseController = WarehouseController;
__decorate([
    (0, common_1.Post)('items'),
    (0, common_1.UseGuards)(subscription_guard_1.SubscriptionGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, warehouse_dto_1.AnnounceItemDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "announce", null);
__decorate([
    (0, common_1.Delete)('items/:id'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "cancelAnnouncement", null);
__decorate([
    (0, common_1.Get)('items/mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, warehouse_dto_1.ItemsQuery]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "mine", null);
__decorate([
    (0, common_1.Get)('feed'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, ...STAFF),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [warehouse_dto_1.FeedQuery]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "feed", null);
__decorate([
    (0, common_1.Get)('items'),
    (0, roles_decorator_1.Roles)(...STAFF),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [warehouse_dto_1.ItemsQuery]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "all", null);
__decorate([
    (0, common_1.Get)('scan/:code'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, common_1.Param)('code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "scan", null);
__decorate([
    (0, common_1.Get)('items/:id'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.MARKET, ...STAFF),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "one", null);
__decorate([
    (0, common_1.Post)('items/:id/receive'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, warehouse_dto_1.ReceiveDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "receive", null);
__decorate([
    (0, common_1.Post)('items/:id/inspect'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, warehouse_dto_1.InspectDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "inspect", null);
__decorate([
    (0, common_1.Post)('items/:id/move'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, warehouse_dto_1.MoveDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "move", null);
__decorate([
    (0, common_1.Post)('items/:id/sort'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, warehouse_dto_1.SortDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "sort", null);
__decorate([
    (0, common_1.Post)('items/:id/count'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, warehouse_dto_1.CountDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "count", null);
__decorate([
    (0, common_1.Post)('items/:id/photo'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, ...STAFF),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: warehouse_service_1.MAX_ITEM_PHOTO_BYTES, files: 1 } })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "photo", null);
__decorate([
    (0, common_1.Get)('units'),
    (0, roles_decorator_1.Roles)(...STAFF),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "units", null);
__decorate([
    (0, common_1.Post)('units'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [warehouse_dto_1.CreateUnitDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "createUnit", null);
__decorate([
    (0, common_1.Post)('units/defaults'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "defaults", null);
__decorate([
    (0, common_1.Post)('units/:id/readings'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, common_1.Param)('id', uuid)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, warehouse_dto_1.ReadingDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "reading", null);
__decorate([
    (0, common_1.Get)('inventory'),
    (0, roles_decorator_1.Roles)(...STAFF),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "inventory", null);
__decorate([
    (0, common_1.Post)('orders'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, warehouse_dto_1.CreateOrderDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "createOrder", null);
__decorate([
    (0, common_1.Get)('orders/mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.DRIVER),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, warehouse_dto_1.OrdersQuery]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "myOrders", null);
__decorate([
    (0, common_1.Get)('orders'),
    (0, roles_decorator_1.Roles)(...STAFF),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [warehouse_dto_1.OrdersQuery]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "allOrders", null);
__decorate([
    (0, common_1.Get)('drivers'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "drivers", null);
__decorate([
    (0, common_1.Patch)('orders/:id/picking'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "picking", null);
__decorate([
    (0, common_1.Patch)('orders/:id/picked'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "picked", null);
__decorate([
    (0, common_1.Patch)('orders/:id/assign'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, common_1.Param)('id', uuid)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, warehouse_dto_1.DispatchDto]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "assign", null);
__decorate([
    (0, common_1.Patch)('orders/:id/dispatch'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "dispatch", null);
__decorate([
    (0, common_1.Patch)('orders/:id/cancel'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, ...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "cancel", null);
__decorate([
    (0, common_1.Patch)('orders/:id/deliver'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, ...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], WarehouseController.prototype, "deliver", null);
exports.WarehouseController = WarehouseController = __decorate([
    (0, common_1.Controller)('warehouse'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [warehouse_service_1.WarehouseService, warehouse_order_service_1.WarehouseOrderService])
], WarehouseController);
//# sourceMappingURL=warehouse.controller.js.map