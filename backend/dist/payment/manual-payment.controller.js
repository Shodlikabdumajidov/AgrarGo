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
exports.ManualPaymentController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
const multer_1 = require("multer");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const offer_guard_1 = require("../offer/offer.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const manual_payment_service_1 = require("./manual-payment.service");
class PaidOutDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], PaidOutDto.prototype, "note", void 0);
let ManualPaymentController = class ManualPaymentController {
    constructor(manual) {
        this.manual = manual;
    }
    info(user, bookingId) {
        return this.manual.info(user, bookingId);
    }
    proof(user, bookingId, file) {
        return this.manual.submitProof(user, bookingId, file);
    }
    payouts(paid) {
        return this.manual.payouts(paid === 'true');
    }
    paidOut(user, paymentId, dto) {
        return this.manual.markPaidOut(user.id, paymentId, dto.note);
    }
};
exports.ManualPaymentController = ManualPaymentController;
__decorate([
    (0, common_1.Get)('info/:bookingId'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('bookingId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ManualPaymentController.prototype, "info", null);
__decorate([
    (0, common_1.Post)(':bookingId/proof'),
    (0, common_1.UseGuards)(offer_guard_1.OfferAcceptedGuard),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('receipt', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: manual_payment_service_1.MAX_PROOF_BYTES, files: 1 } })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('bookingId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], ManualPaymentController.prototype, "proof", null);
__decorate([
    (0, common_1.Get)('payouts'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, common_1.Query)('paid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManualPaymentController.prototype, "payouts", null);
__decorate([
    (0, common_1.Post)('payouts/:paymentId/paid-out'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('paymentId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, PaidOutDto]),
    __metadata("design:returntype", void 0)
], ManualPaymentController.prototype, "paidOut", null);
exports.ManualPaymentController = ManualPaymentController = __decorate([
    (0, common_1.Controller)('payments/manual'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.FINANCE_ADMIN),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [manual_payment_service_1.ManualPaymentService])
], ManualPaymentController);
//# sourceMappingURL=manual-payment.controller.js.map