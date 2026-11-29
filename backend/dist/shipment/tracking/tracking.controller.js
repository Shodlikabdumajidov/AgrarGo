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
exports.TrackingController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const throttler_1 = require("@nestjs/throttler");
const rxjs_1 = require("rxjs");
const jwt_auth_guard_1 = require("../../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../../common/current-user.decorator");
const roles_decorator_1 = require("../../common/roles.decorator");
const roles_guard_1 = require("../../common/roles.guard");
const tracking_hub_1 = require("./tracking.hub");
const tracking_service_1 = require("./tracking.service");
const HEARTBEAT_MS = 25_000;
let TrackingController = class TrackingController {
    constructor(tracking, hub) {
        this.tracking = tracking;
        this.hub = hub;
    }
    active(user) { return this.tracking.activeFor(user); }
    snapshot(user, id) { return this.tracking.snapshot(user, id); }
    async stream(user, id) {
        await this.tracking.assertAccess(user, id);
        return new rxjs_1.Observable((sub) => {
            const send = (e) => sub.next({ type: e.type, data: e });
            const off = this.hub.subscribe(id, send);
            const beat = setInterval(() => sub.next({ type: 'ping', data: { t: Date.now() } }), HEARTBEAT_MS);
            sub.next({ type: 'ping', data: { t: Date.now() } });
            return () => { off(); clearInterval(beat); };
        });
    }
};
exports.TrackingController = TrackingController;
__decorate([
    (0, common_1.Get)('active'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], TrackingController.prototype, "active", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], TrackingController.prototype, "snapshot", null);
__decorate([
    (0, common_1.Sse)(':id/stream'),
    (0, throttler_1.SkipThrottle)(),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    (0, common_1.Header)('X-Accel-Buffering', 'no'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], TrackingController.prototype, "stream", null);
exports.TrackingController = TrackingController = __decorate([
    (0, common_1.Controller)('tracking'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.ADMIN),
    __metadata("design:paramtypes", [tracking_service_1.TrackingService, tracking_hub_1.TrackingHub])
], TrackingController);
//# sourceMappingURL=tracking.controller.js.map