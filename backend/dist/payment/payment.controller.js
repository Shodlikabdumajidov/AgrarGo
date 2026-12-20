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
exports.PaymentController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const audit_service_1 = require("../admin/audit.service");
const offer_guard_1 = require("../offer/offer.guard");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const payment_dto_1 = require("./dto/payment.dto");
const payment_service_1 = require("./payment.service");
let PaymentController = class PaymentController {
    constructor(payments) {
        this.payments = payments;
    }
    init(user, dto) {
        return this.payments.init(user, dto.bookingId, !!dto.useCashback);
    }
    release(user, dto) {
        return this.payments.release(user, dto.bookingId);
    }
    refund(user, dto) {
        return this.payments.refund(user, dto.bookingId, dto.reason);
    }
    payBalance(user, dto) {
        return this.payments.payBalance(user, dto.bookingId);
    }
    preHarvestDefault(user, dto) {
        return this.payments.defaultPreHarvest(user, dto.bookingId, !!dto.forceMajeure, dto.reason);
    }
    list(user, query) {
        return this.payments.list(user, query);
    }
    byBooking(user, bookingId) {
        return this.payments.getByBooking(user, bookingId);
    }
};
exports.PaymentController = PaymentController;
__decorate([
    (0, common_1.Post)('init'),
    (0, common_1.UseGuards)(offer_guard_1.OfferAcceptedGuard),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('payment'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, payment_dto_1.InitPaymentDto]),
    __metadata("design:returntype", void 0)
], PaymentController.prototype, "init", null);
__decorate([
    (0, common_1.Post)('release'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('payment'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, payment_dto_1.ReleasePaymentDto]),
    __metadata("design:returntype", void 0)
], PaymentController.prototype, "release", null);
__decorate([
    (0, common_1.Post)('refund'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('payment'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, payment_dto_1.RefundPaymentDto]),
    __metadata("design:returntype", void 0)
], PaymentController.prototype, "refund", null);
__decorate([
    (0, common_1.Post)('pre-harvest/balance'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('payment'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, payment_dto_1.ReleasePaymentDto]),
    __metadata("design:returntype", void 0)
], PaymentController.prototype, "payBalance", null);
__decorate([
    (0, common_1.Post)('pre-harvest/default'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('payment'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, payment_dto_1.PreHarvestDefaultDto]),
    __metadata("design:returntype", void 0)
], PaymentController.prototype, "preHarvestDefault", null);
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, payment_dto_1.ListPaymentsQuery]),
    __metadata("design:returntype", void 0)
], PaymentController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('booking/:bookingId'),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET, client_1.Role.FARMER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('bookingId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], PaymentController.prototype, "byBooking", null);
exports.PaymentController = PaymentController = __decorate([
    (0, common_1.Controller)('payments'),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.FINANCE_ADMIN),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [payment_service_1.PaymentService])
], PaymentController);
//# sourceMappingURL=payment.controller.js.map