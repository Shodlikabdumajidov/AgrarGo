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
exports.AdminAgentsController = exports.AgentController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const audit_service_1 = require("../admin/audit.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const agent_dto_1 = require("./agent.dto");
const agent_service_1 = require("./agent.service");
let AgentController = class AgentController {
    constructor(agents) {
        this.agents = agents;
    }
    me(user) { return this.agents.me(user); }
    apply(user, dto) { return this.agents.apply(user, dto); }
    farmers(user) { return this.agents.listFarmers(user); }
    addFarmer(user, dto) { return this.agents.createFarmer(user, dto); }
    farmer(user, id) { return this.agents.farmerDetail(user, id); }
    dashboard(user) { return this.agents.dashboard(user); }
};
exports.AgentController = AgentController;
__decorate([
    (0, common_1.Get)('me'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AgentController.prototype, "me", null);
__decorate([
    (0, common_1.Post)('apply'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, agent_dto_1.AgentApplyDto]),
    __metadata("design:returntype", void 0)
], AgentController.prototype, "apply", null);
__decorate([
    (0, common_1.Get)('farmers'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AgentController.prototype, "farmers", null);
__decorate([
    (0, common_1.Post)('farmers'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, agent_dto_1.CreateManagedFarmerDto]),
    __metadata("design:returntype", void 0)
], AgentController.prototype, "addFarmer", null);
__decorate([
    (0, common_1.Get)('farmers/:id'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AgentController.prototype, "farmer", null);
__decorate([
    (0, common_1.Get)('dashboard'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AgentController.prototype, "dashboard", null);
exports.AgentController = AgentController = __decorate([
    (0, common_1.Controller)('agent'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __metadata("design:paramtypes", [agent_service_1.AgentService])
], AgentController);
let AdminAgentsController = class AdminAgentsController {
    constructor(agents) {
        this.agents = agents;
    }
    applications(status) {
        const s = Object.values(client_1.AgentApplicationStatus).includes(String(status)) ? status : undefined;
        return this.agents.applications(s);
    }
    verify(admin, userId, dto) { return this.agents.verify(admin.id, userId, dto.commissionRate, dto.region); }
    reject(admin, userId, dto) { return this.agents.reject(admin.id, userId, dto.reason); }
    commission(userId, dto) { return this.agents.setCommission(userId, dto.commissionRate); }
    revoke(userId) { return this.agents.revoke(userId); }
};
exports.AdminAgentsController = AdminAgentsController;
__decorate([
    (0, common_1.Get)('applications'),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminAgentsController.prototype, "applications", null);
__decorate([
    (0, common_1.Post)(':userId/verify'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, agent_dto_1.VerifyAgentDto]),
    __metadata("design:returntype", void 0)
], AdminAgentsController.prototype, "verify", null);
__decorate([
    (0, common_1.Post)(':userId/reject'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, agent_dto_1.RejectAgentDto]),
    __metadata("design:returntype", void 0)
], AdminAgentsController.prototype, "reject", null);
__decorate([
    (0, common_1.Patch)(':userId/commission'),
    __param(0, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, agent_dto_1.SetCommissionDto]),
    __metadata("design:returntype", void 0)
], AdminAgentsController.prototype, "commission", null);
__decorate([
    (0, common_1.Post)(':userId/revoke'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('userId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminAgentsController.prototype, "revoke", null);
exports.AdminAgentsController = AdminAgentsController = __decorate([
    (0, common_1.Controller)('admin/agents'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    (0, common_1.UseInterceptors)(audit_service_1.StaffAuditInterceptor),
    __metadata("design:paramtypes", [agent_service_1.AgentService])
], AdminAgentsController);
//# sourceMappingURL=agent.controller.js.map