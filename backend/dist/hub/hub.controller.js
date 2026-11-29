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
exports.HubOpsController = exports.HubsController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const hub_dto_1 = require("./dto/hub.dto");
const dock_dto_1 = require("./dto/dock.dto");
const dock_service_1 = require("./dock.service");
const hub_ops_service_1 = require("./hub-ops.service");
const hub_service_1 = require("./hub.service");
const STAFF = [client_1.Role.DISPATCHER, client_1.Role.ADMIN];
let HubsController = class HubsController {
    constructor(hubs, docks) {
        this.hubs = hubs;
        this.docks = docks;
    }
    list(user) { return this.hubs.list(user); }
    create(dto) { return this.hubs.create(dto); }
    update(id, dto) { return this.hubs.update(id, dto); }
    assign(id, dto) { return this.hubs.assignStaff(id, dto.userId); }
    unassign(id, userId) { return this.hubs.unassignStaff(id, userId); }
    docksOverview(id) { return this.docks.overview(id); }
    addDock(user, id, dto) { return this.docks.addDock(user, id, dto); }
    updateDock(user, id, dockId, dto) { return this.docks.updateDock(user, id, dockId, dto); }
    removeDock(user, id, dockId) { return this.docks.removeDock(user, id, dockId); }
    dockSettings(user, id, dto) { return this.docks.updateSettings(user, id, dto); }
    dockSlots(user, id, q) { return this.docks.slots(user, id, q.date); }
    dockSchedule(user, id, q) { return this.docks.schedule(user, id, q.date); }
};
exports.HubsController = HubsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [hub_dto_1.CreateHubDto]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hub_dto_1.UpdateHubDto]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/staff'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, hub_dto_1.AssignStaffDto]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "assign", null);
__decorate([
    (0, common_1.Delete)(':id/staff/:userId'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "unassign", null);
__decorate([
    (0, common_1.Get)(':id/docks'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, ...STAFF),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "docksOverview", null);
__decorate([
    (0, common_1.Post)(':id/docks'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dock_dto_1.CreateDockDto]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "addDock", null);
__decorate([
    (0, common_1.Patch)(':id/docks/:dockId'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('dockId', common_1.ParseUUIDPipe)),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, dock_dto_1.UpdateDockDto]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "updateDock", null);
__decorate([
    (0, common_1.Delete)(':id/docks/:dockId'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('dockId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "removeDock", null);
__decorate([
    (0, common_1.Patch)(':id/dock-settings'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dock_dto_1.DockSettingsDto]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "dockSettings", null);
__decorate([
    (0, common_1.Get)(':id/dock-slots'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, ...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dock_dto_1.DayQuery]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "dockSlots", null);
__decorate([
    (0, common_1.Get)(':id/dock-schedule'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dock_dto_1.DayQuery]),
    __metadata("design:returntype", void 0)
], HubsController.prototype, "dockSchedule", null);
exports.HubsController = HubsController = __decorate([
    (0, common_1.Controller)('hubs'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.HUB_ADMIN),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [hub_service_1.HubService, dock_service_1.DockService])
], HubsController);
let HubOpsController = class HubOpsController {
    constructor(hubs, docks, ops) {
        this.hubs = hubs;
        this.docks = docks;
        this.ops = ops;
    }
    book(user, dto) { return this.docks.book(user, dto); }
    myBookings(user) { return this.docks.mine(user); }
    cancelBooking(user, id, dto) { return this.docks.cancel(user, id, dto.reason); }
    arrive(user, id) { return this.docks.arrive(user, id); }
    complete(user, id) { return this.docks.complete(user, id); }
    noShow(user, id) { return this.docks.noShow(user, id); }
    overview(user) { return this.hubs.farmerOverview(user); }
    announce(user, dto) { return this.hubs.announce(user, dto); }
    cancel(user, id) { return this.hubs.cancelIntake(user, id); }
    setRetail(user, id, dto) { return this.hubs.setRetail(user, id, dto); }
    intakes(user, q) { return this.hubs.listIntakes(user, q); }
    receive(user, id, dto) { return this.hubs.receive(user, id, dto); }
    reject(user, id, dto) { return this.hubs.reject(user, id, dto); }
    masterQr(user, id, dto) { return this.ops.attachMasterQr(user, id, dto); }
    qrLookup(user, code) { return this.ops.lookup(user, code); }
    qrReceive(user, code, dto) { return this.ops.receiveByQr(user, code, dto); }
    osd(user, q) { return this.ops.osdReport(user, q); }
    packaging(user, hubId) { return this.ops.packagingQueue(user, hubId); }
    packaged(user, id) { return this.ops.markPackaged(user, id); }
    stock(user, hubId) { return this.hubs.stock(user, hubId); }
    adjust(user, id, dto) { return this.hubs.adjust(user, id, dto); }
};
exports.HubOpsController = HubOpsController;
__decorate([
    (0, common_1.Post)('dock-bookings'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, dock_dto_1.BookDockDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "book", null);
__decorate([
    (0, common_1.Get)('dock-bookings/mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "myBookings", null);
__decorate([
    (0, common_1.Post)('dock-bookings/:id/cancel'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, ...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, dock_dto_1.CancelDockDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "cancelBooking", null);
__decorate([
    (0, common_1.Post)('dock-bookings/:id/arrive'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "arrive", null);
__decorate([
    (0, common_1.Post)('dock-bookings/:id/complete'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "complete", null);
__decorate([
    (0, common_1.Post)('dock-bookings/:id/no-show'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "noShow", null);
__decorate([
    (0, common_1.Get)('retail'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "overview", null);
__decorate([
    (0, common_1.Post)('intakes'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, hub_dto_1.AnnounceIntakeDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "announce", null);
__decorate([
    (0, common_1.Post)('intakes/:id/cancel'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "cancel", null);
__decorate([
    (0, common_1.Patch)('retail/:productId'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('productId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, hub_dto_1.SetRetailDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "setRetail", null);
__decorate([
    (0, common_1.Get)('intakes'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, ...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, hub_dto_1.ListIntakesQuery]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "intakes", null);
__decorate([
    (0, common_1.Post)('intakes/:id/receive'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, hub_dto_1.ReceiveIntakeDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "receive", null);
__decorate([
    (0, common_1.Post)('intakes/:id/reject'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, hub_dto_1.RejectIntakeDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "reject", null);
__decorate([
    (0, common_1.Post)('intakes/:id/master-qr'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, ...STAFF),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, hub_dto_1.MasterQrDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "masterQr", null);
__decorate([
    (0, common_1.Get)('qr/:code'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "qrLookup", null);
__decorate([
    (0, common_1.Post)('qr/:code/receive'),
    (0, roles_decorator_1.Roles)(...STAFF),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('code')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, hub_dto_1.ScanReceiveDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "qrReceive", null);
__decorate([
    (0, common_1.Get)('osd'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, hub_dto_1.OsdQuery]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "osd", null);
__decorate([
    (0, common_1.Get)('packaging'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('hubId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "packaging", null);
__decorate([
    (0, common_1.Post)('packaging/:id/done'),
    (0, roles_decorator_1.Roles)(...STAFF),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "packaged", null);
__decorate([
    (0, common_1.Get)('stock'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('hubId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "stock", null);
__decorate([
    (0, common_1.Post)('stock/:id/adjust'),
    (0, roles_decorator_1.Roles)(...STAFF),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, hub_dto_1.AdjustStockDto]),
    __metadata("design:returntype", void 0)
], HubOpsController.prototype, "adjust", null);
exports.HubOpsController = HubOpsController = __decorate([
    (0, common_1.Controller)('hub'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.HUB_ADMIN),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [hub_service_1.HubService, dock_service_1.DockService, hub_ops_service_1.HubOpsService])
], HubOpsController);
//# sourceMappingURL=hub.controller.js.map