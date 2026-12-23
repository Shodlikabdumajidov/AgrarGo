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
exports.AdminController = void 0;
const common_1 = require("@nestjs/common");
const class_validator_1 = require("class-validator");
const client_1 = require("@prisma/client");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const review_dto_1 = require("../reviews/dto/review.dto");
const notification_service_1 = require("../telegram/notification.service");
const reviews_service_1 = require("../reviews/reviews.service");
const settings_service_1 = require("../settings/settings.service");
const settings_dto_1 = require("../settings/settings.dto");
const admin_service_1 = require("./admin.service");
const audit_service_1 = require("./audit.service");
const admin_dto_1 = require("./dto/admin.dto");
const uuid = new common_1.ParseUUIDPipe();
class RetryNotificationsDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(500),
    (0, class_validator_1.IsUUID)('4', { each: true }),
    __metadata("design:type", Array)
], RetryNotificationsDto.prototype, "ids", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(500),
    __metadata("design:type", Number)
], RetryNotificationsDto.prototype, "limit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], RetryNotificationsDto.prototype, "force", void 0);
let AdminController = class AdminController {
    constructor(admin, settings, audit, reviews, notifications) {
        this.admin = admin;
        this.settings = settings;
        this.audit = audit;
        this.reviews = reviews;
        this.notifications = notifications;
    }
    stats() { return this.admin.stats(); }
    failedNotifications(limit) { return this.notifications.failedList(Number(limit) || 100); }
    retryNotifications(dto) { return this.notifications.retryFailed({ ids: dto.ids, limit: dto.limit, force: dto.force }); }
    users(q) { return this.admin.listUsers(q); }
    createStaff(me, dto) { return this.admin.createStaff(me, dto); }
    user(id) { return this.admin.getUser(id); }
    updateUser(me, id, body) { return this.admin.updateUser(me, id, body); }
    setStatus(me, id, dto) {
        return this.admin.setStatus(me, id, dto.isActive, dto.reason);
    }
    setAdminRole(me, id, dto) {
        return this.admin.setAdminRole(me, id, dto.adminRole);
    }
    setPassword(me, id, dto) {
        return this.admin.setPassword(me, id, dto.password);
    }
    products(q) { return this.admin.listProducts(q); }
    updateProduct(me, id, dto) { return this.admin.updateProduct(me, id, dto); }
    deleteProduct(me, id) { return this.admin.deleteProduct(me, id); }
    shipments(q) { return this.admin.listShipments(q); }
    getSettings() { return this.settings.getForAdmin(); }
    async putSettings(me, dto) {
        const { row, before } = await this.settings.update(me.id, dto);
        const changed = Object.keys(dto).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(row[k]));
        await this.audit.log(me, 'settings.update', 'settings', '1', { changed });
        return row;
    }
    listReviews(q) { return this.reviews.adminList(q); }
    async setReview(me, id, dto) {
        const r = await this.reviews.adminSetApproval(id, dto.isApproved);
        await this.audit.log(me, dto.isApproved ? 'review.approve' : 'review.hide', 'review', id);
        return r;
    }
    async deleteReview(me, id) {
        const r = await this.reviews.adminDelete(id);
        await this.audit.log(me, 'review.delete', 'review', id);
        return r;
    }
    auditLog(q) { return this.admin.listAudit(q); }
};
exports.AdminController = AdminController;
__decorate([
    (0, common_1.Get)('stats'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN, client_1.AdminRole.FINANCE_ADMIN, client_1.AdminRole.HUB_ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "stats", null);
__decorate([
    (0, common_1.Get)('notifications/failed'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN, client_1.AdminRole.FINANCE_ADMIN, client_1.AdminRole.HUB_ADMIN),
    __param(0, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "failedNotifications", null);
__decorate([
    (0, common_1.Post)('notifications/retry'),
    (0, common_1.HttpCode)(200),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN, client_1.AdminRole.FINANCE_ADMIN, client_1.AdminRole.HUB_ADMIN),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [RetryNotificationsDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "retryNotifications", null);
__decorate([
    (0, common_1.Get)('users'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [admin_dto_1.UsersQuery]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "users", null);
__decorate([
    (0, common_1.Post)('staff'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, admin_dto_1.CreateStaffDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createStaff", null);
__decorate([
    (0, common_1.Get)('users/:id'),
    __param(0, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "user", null);
__decorate([
    (0, common_1.Patch)('users/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateUser", null);
__decorate([
    (0, common_1.Patch)('users/:id/status'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, admin_dto_1.SetStatusDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "setStatus", null);
__decorate([
    (0, common_1.Patch)('users/:id/admin-role'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, admin_dto_1.SetAdminRoleDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "setAdminRole", null);
__decorate([
    (0, common_1.Post)('users/:id/password'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, admin_dto_1.SetPasswordDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "setPassword", null);
__decorate([
    (0, common_1.Get)('products'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [admin_dto_1.ProductsQuery]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "products", null);
__decorate([
    (0, common_1.Patch)('products/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, admin_dto_1.UpdateProductDto]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateProduct", null);
__decorate([
    (0, common_1.Delete)('products/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "deleteProduct", null);
__decorate([
    (0, common_1.Get)('shipments'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [admin_dto_1.ShipmentsQuery]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "shipments", null);
__decorate([
    (0, common_1.Get)('settings'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getSettings", null);
__decorate([
    (0, common_1.Put)('settings'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, settings_dto_1.UpdateSettingsDto]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "putSettings", null);
__decorate([
    (0, common_1.Get)('reviews'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [review_dto_1.AdminReviewsQuery]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "listReviews", null);
__decorate([
    (0, common_1.Patch)('reviews/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, review_dto_1.SetApprovalDto]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "setReview", null);
__decorate([
    (0, common_1.Delete)('reviews/:id'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', uuid)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", Promise)
], AdminController.prototype, "deleteReview", null);
__decorate([
    (0, common_1.Get)('audit'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [admin_dto_1.AuditQuery]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "auditLog", null);
exports.AdminController = AdminController = __decorate([
    (0, common_1.Controller)('admin'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, common_1.UseInterceptors)(audit_service_1.NoStoreInterceptor),
    __metadata("design:paramtypes", [admin_service_1.AdminService,
        settings_service_1.SettingsService,
        audit_service_1.AuditService,
        reviews_service_1.ReviewsService,
        notification_service_1.NotificationService])
], AdminController);
//# sourceMappingURL=admin.controller.js.map