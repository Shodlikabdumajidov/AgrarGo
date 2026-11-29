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
exports.SafetyController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const safety_dto_1 = require("./safety.dto");
const safety_service_1 = require("./safety.service");
let SafetyController = class SafetyController {
    constructor(safety) {
        this.safety = safety;
    }
    summary() { return this.safety.summary(); }
    list(q) { return this.safety.listEbol(q); }
    one(id) { return this.safety.getEbol(id); }
};
exports.SafetyController = SafetyController;
__decorate([
    (0, common_1.Get)('summary'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)('ebol'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [safety_dto_1.EBolListQuery]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('ebol/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SafetyController.prototype, "one", null);
exports.SafetyController = SafetyController = __decorate([
    (0, common_1.Controller)('safety'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    (0, common_1.UseInterceptors)(audit_service_1.NoStoreInterceptor),
    __metadata("design:paramtypes", [safety_service_1.SafetyService])
], SafetyController);
//# sourceMappingURL=safety.controller.js.map