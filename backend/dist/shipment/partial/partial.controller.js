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
exports.AdminDisputesController = exports.PartialController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const client_1 = require("@prisma/client");
const multer_1 = require("multer");
const audit_service_1 = require("../../admin/audit.service");
const jwt_auth_guard_1 = require("../../auth/guards/jwt-auth.guard");
const admin_roles_decorator_1 = require("../../common/admin-roles.decorator");
const current_user_decorator_1 = require("../../common/current-user.decorator");
const roles_decorator_1 = require("../../common/roles.decorator");
const roles_guard_1 = require("../../common/roles.guard");
const throttle_profile_1 = require("../../security/throttle-profile");
const partial_dto_1 = require("./partial.dto");
const partial_service_1 = require("./partial.service");
let PartialController = class PartialController {
    constructor(partial) {
        this.partial = partial;
    }
    view(user, id) { return this.partial.view(user, id); }
    preview(user, id, q) { return this.partial.preview(user, id, q.acceptedQuantity, q.rejectionReason); }
    accept(user, id, dto, files) {
        return this.partial.accept(user, id, dto, files ?? []);
    }
    confirm(user, id) { return this.partial.confirm(user, id); }
    dispute(user, id, dto) { return this.partial.dispute(user, id, dto.note); }
};
exports.PartialController = PartialController;
__decorate([
    (0, common_1.Get)(':id/partial'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PartialController.prototype, "view", null);
__decorate([
    (0, common_1.Get)(':id/partial-preview'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, partial_dto_1.PartialPreviewQuery]),
    __metadata("design:returntype", void 0)
], PartialController.prototype, "preview", null);
__decorate([
    (0, common_1.Post)(':id/partial-accept'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    (0, throttle_profile_1.ThrottleProfile)('verify'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FilesInterceptor)('photos', 10, { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: partial_service_1.MAX_EVIDENCE_BYTES, files: 10 } })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, common_1.UploadedFiles)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, partial_dto_1.PartialAcceptDto, Array]),
    __metadata("design:returntype", void 0)
], PartialController.prototype, "accept", null);
__decorate([
    (0, common_1.Post)(':id/partial-confirm'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PartialController.prototype, "confirm", null);
__decorate([
    (0, common_1.Post)(':id/partial-dispute'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, partial_dto_1.PartialDisputeDto]),
    __metadata("design:returntype", void 0)
], PartialController.prototype, "dispute", null);
exports.PartialController = PartialController = __decorate([
    (0, common_1.Controller)('orders'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [partial_service_1.PartialService])
], PartialController);
let AdminDisputesController = class AdminDisputesController {
    constructor(partial) {
        this.partial = partial;
    }
    queue() { return this.partial.queue(); }
    resolve(user, id, dto) { return this.partial.resolve(user, id, dto); }
};
exports.AdminDisputesController = AdminDisputesController;
__decorate([
    (0, common_1.Get)(),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminDisputesController.prototype, "queue", null);
__decorate([
    (0, common_1.Post)(':id/resolve'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, partial_dto_1.ResolveDisputeDto]),
    __metadata("design:returntype", void 0)
], AdminDisputesController.prototype, "resolve", null);
exports.AdminDisputesController = AdminDisputesController = __decorate([
    (0, common_1.Controller)('admin/disputes'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN, client_1.Role.DISPATCHER),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.FINANCE_ADMIN, client_1.AdminRole.SAFETY_ADMIN),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [partial_service_1.PartialService])
], AdminDisputesController);
//# sourceMappingURL=partial.controller.js.map