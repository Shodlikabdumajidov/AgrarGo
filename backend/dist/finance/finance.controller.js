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
exports.FinanceController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const finance_dto_1 = require("./finance.dto");
const finance_service_1 = require("./finance.service");
let FinanceController = class FinanceController {
    constructor(finance) {
        this.finance = finance;
    }
    summary(q) { return this.finance.summary(q); }
    cashbackMonthly() { return this.finance.cashbackMonthly(); }
    escrow(q) { return this.finance.escrow(q); }
    adjustments(q) { return this.finance.adjustments(q); }
    reconcile() { return this.finance.reconcile(); }
    payment(id) { return this.finance.paymentDetail(id); }
    resolve(me, id, dto) { return this.finance.resolve(me, id, dto); }
};
exports.FinanceController = FinanceController;
__decorate([
    (0, common_1.Get)('summary'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [finance_dto_1.PeriodQuery]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)('cashback/monthly'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "cashbackMonthly", null);
__decorate([
    (0, common_1.Get)('escrow'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [finance_dto_1.EscrowListQuery]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "escrow", null);
__decorate([
    (0, common_1.Get)('adjustments'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [finance_dto_1.AdjustmentsQuery]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "adjustments", null);
__decorate([
    (0, common_1.Get)('reconcile'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "reconcile", null);
__decorate([
    (0, common_1.Get)('payments/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "payment", null);
__decorate([
    (0, common_1.Post)('payments/:id/resolve'),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('payment'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, finance_dto_1.ResolvePaymentDto]),
    __metadata("design:returntype", void 0)
], FinanceController.prototype, "resolve", null);
exports.FinanceController = FinanceController = __decorate([
    (0, common_1.Controller)('finance'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.FINANCE_ADMIN),
    (0, common_1.UseInterceptors)(audit_service_1.NoStoreInterceptor, audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [finance_service_1.FinanceService])
], FinanceController);
//# sourceMappingURL=finance.controller.js.map