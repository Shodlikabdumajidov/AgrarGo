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
exports.DealController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const multer_1 = require("multer");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const deal_service_1 = require("./deal.service");
const deal_rules_1 = require("./deal.rules");
const mem = { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: deal_service_1.MAX_RECEIPT_BYTES, files: 5 } };
class StagedDto {
}
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(10),
    (0, class_validator_1.Max)(20),
    __metadata("design:type", Number)
], StagedDto.prototype, "depositPercent", void 0);
class LoadingDto {
}
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], LoadingDto.prototype, "weightKg", void 0);
class DisputeDto {
}
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], DisputeDto.prototype, "spoilagePercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], DisputeDto.prototype, "note", void 0);
class RejectDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], RejectDto.prototype, "reason", void 0);
class ResolveDto {
}
__decorate([
    (0, class_validator_1.IsIn)(['FULL', 'PARTIAL']),
    __metadata("design:type", String)
], ResolveDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ResolveDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0.01),
    __metadata("design:type", Number)
], ResolveDto.prototype, "refundAmount", void 0);
class ManualRefundDoneDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(3),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], ManualRefundDoneDto.prototype, "note", void 0);
let DealController = class DealController {
    constructor(deals) {
        this.deals = deals;
    }
    pending() { return this.deals.pendingPayments(); }
    async receiptFile(id, kind, res) {
        const f = await this.deals.receiptFile(id, kind === 'escrow' ? 'escrow' : 'deal');
        res.setHeader('Content-Type', f.contentType);
        res.setHeader('Cache-Control', 'private, no-store');
        res.end(f.data);
    }
    approve(u, id) { return this.deals.decide(`ADMIN:${u.id}`, id, true); }
    reject(u, id, dto) { return this.deals.decide(`ADMIN:${u.id}`, id, false, dto.reason); }
    view(u, id) { return this.deals.view(u, id); }
    staged(u, id, dto) { return this.deals.startStaged(u, id, dto.depositPercent); }
    receipt(u, id, stage, file) {
        const st = stage === 'deposit' ? client_1.PaymentStage.DEPOSIT : stage === 'final' ? client_1.PaymentStage.FINAL : null;
        if (!st)
            throw new common_1.BadRequestException("Bosqich deposit yoki final bo'lishi kerak");
        return this.deals.submitReceipt(u, id, st, file);
    }
    loading(u, id, files, dto) {
        return this.deals.loading(u, id, files ?? {}, dto.weightKg);
    }
    accept(u, id) { return this.deals.acceptReceipt(u, id); }
    dispute(u, id, files, dto) {
        return this.deals.openDispute(u, id, dto.spoilagePercent, dto.note, files ?? []);
    }
    resolve(u, id, dto) { return this.deals.resolveDispute(u.id, id, dto.kind, dto.note, dto.refundAmount); }
    disputes() { return this.deals.openDisputes(); }
    manualRefunds(status) { return this.deals.manualRefunds(status === 'COMPLETED' ? 'COMPLETED' : 'PENDING'); }
    manualRefundDone(u, id, dto) { return this.deals.completeManualRefund(u.id, id, dto.note); }
    awaitingLoading() { return this.deals.awaitingLoading(); }
};
exports.DealController = DealController;
__decorate([
    (0, common_1.Get)('payments/pending'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], DealController.prototype, "pending", null);
__decorate([
    (0, common_1.Get)('payments/:paymentId/receipt'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Param)('paymentId', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Query)('kind')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], DealController.prototype, "receiptFile", null);
__decorate([
    (0, common_1.Post)('payments/:paymentId/approve'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('paymentId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "approve", null);
__decorate([
    (0, common_1.Post)('payments/:paymentId/reject'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('paymentId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, RejectDto]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "reject", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "view", null);
__decorate([
    (0, common_1.Post)(':id/staged'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, StagedDto]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "staged", null);
__decorate([
    (0, common_1.Post)(':id/payments/:stage/receipt'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('receipt', mem)),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('stage')),
    __param(3, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String, Object]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "receipt", null);
__decorate([
    (0, common_1.Post)(':id/loading'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.ADMIN),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileFieldsInterceptor)(deal_rules_1.LOADING_PHOTO_FIELDS.map((name) => ({ name, maxCount: 1 })), mem)),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.UploadedFiles)()),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object, LoadingDto]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "loading", null);
__decorate([
    (0, common_1.Post)(':id/accept'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "accept", null);
__decorate([
    (0, common_1.Post)(':id/dispute'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    (0, common_1.UseInterceptors)((0, platform_express_1.AnyFilesInterceptor)(mem)),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.UploadedFiles)()),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Array, DisputeDto]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "dispute", null);
__decorate([
    (0, common_1.Post)(':id/dispute/resolve'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, ResolveDto]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "resolve", null);
__decorate([
    (0, common_1.Get)('admin/disputes'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], DealController.prototype, "disputes", null);
__decorate([
    (0, common_1.Get)('admin/manual-refunds'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "manualRefunds", null);
__decorate([
    (0, common_1.Post)(':id/manual-refund/complete'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, ManualRefundDoneDto]),
    __metadata("design:returntype", void 0)
], DealController.prototype, "manualRefundDone", null);
__decorate([
    (0, common_1.Get)('admin/awaiting-loading'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], DealController.prototype, "awaitingLoading", null);
exports.DealController = DealController = __decorate([
    (0, common_1.Controller)('deals'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.FINANCE_ADMIN),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [deal_service_1.DealService])
], DealController);
//# sourceMappingURL=deal.controller.js.map