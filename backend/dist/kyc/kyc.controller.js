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
exports.KycController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const class_validator_1 = require("class-validator");
const client_1 = require("@prisma/client");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const multer_1 = require("multer");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const kyc_service_1 = require("./kyc.service");
class RejectDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(3, { message: 'Sababni yozing' }),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], RejectDto.prototype, "reason", void 0);
let KycController = class KycController {
    constructor(kyc) {
        this.kyc = kyc;
    }
    status(user) {
        return this.kyc.status(user.id);
    }
    pending() {
        return this.kyc.pending();
    }
    upload(user, type, file) {
        return this.kyc.upload(user, this.kyc.parseType(type), file);
    }
    async mine(user, type, res) {
        return this.send(res, await this.kyc.file(user, user.id, this.kyc.parseType(type)));
    }
    async ofUser(user, userId, type, res) {
        return this.send(res, await this.kyc.file(user, userId, this.kyc.parseType(type)));
    }
    approve(userId) {
        return this.kyc.approve(userId);
    }
    reject(userId, dto) {
        return this.kyc.reject(userId, dto.reason);
    }
    revoke(userId) {
        return this.kyc.revoke(userId);
    }
    send(res, f) {
        res.set({ 'Content-Type': f.mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' });
        f.stream.pipe(res);
    }
};
exports.KycController = KycController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "status", null);
__decorate([
    (0, common_1.Get)('pending'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], KycController.prototype, "pending", null);
__decorate([
    (0, common_1.Post)('documents/:type'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.FARMER, client_1.Role.MARKET),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: kyc_service_1.MAX_KYC_BYTES, files: 1 } })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('type')),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "upload", null);
__decorate([
    (0, common_1.Get)('documents/:type'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.FARMER, client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('type')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], KycController.prototype, "mine", null);
__decorate([
    (0, common_1.Get)(':userId/documents/:type'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('type')),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, Object]),
    __metadata("design:returntype", Promise)
], KycController.prototype, "ofUser", null);
__decorate([
    (0, common_1.Post)(':userId/approve'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    __param(0, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "approve", null);
__decorate([
    (0, common_1.Post)(':userId/reject'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    __param(0, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, RejectDto]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "reject", null);
__decorate([
    (0, common_1.Post)(':userId/revoke'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    __param(0, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], KycController.prototype, "revoke", null);
exports.KycController = KycController = __decorate([
    (0, common_1.Controller)('kyc'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [kyc_service_1.KycService])
], KycController);
//# sourceMappingURL=kyc.controller.js.map