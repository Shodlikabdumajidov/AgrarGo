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
exports.TareController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const tare_dto_1 = require("./tare.dto");
const tare_service_1 = require("./tare.service");
let TareController = class TareController {
    constructor(tare) {
        this.tare = tare;
    }
    catalog() { return this.tare.catalog(); }
    quote(type, quantity, days) {
        return this.tare.quote(type, quantity, days);
    }
    providers() { return this.tare.providers(); }
    mine(user) { return this.tare.mine(user); }
    create(user, dto) { return this.tare.create(user, dto); }
    approve(user, id) { return this.tare.approve(user, id); }
    close(user, id, dto) { return this.tare.close(user, id, dto.outcome); }
    exchange(user, id) { return this.tare.exchange(user, id); }
};
exports.TareController = TareController;
__decorate([
    (0, common_1.Get)('catalog'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TareController.prototype, "catalog", null);
__decorate([
    (0, common_1.Get)('quote'),
    __param(0, (0, common_1.Query)('tareType')),
    __param(1, (0, common_1.Query)('quantity', common_1.ParseIntPipe)),
    __param(2, (0, common_1.Query)('days', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, Number]),
    __metadata("design:returntype", void 0)
], TareController.prototype, "quote", null);
__decorate([
    (0, common_1.Get)('providers'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TareController.prototype, "providers", null);
__decorate([
    (0, common_1.Get)('mine'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], TareController.prototype, "mine", null);
__decorate([
    (0, common_1.Post)(),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, tare_dto_1.CreateTareRentalDto]),
    __metadata("design:returntype", void 0)
], TareController.prototype, "create", null);
__decorate([
    (0, common_1.Post)(':id/approve'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DISPATCHER, client_1.Role.AGRO_SUPPLIER, client_1.Role.FARMER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], TareController.prototype, "approve", null);
__decorate([
    (0, common_1.Post)(':id/close'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.DISPATCHER, client_1.Role.AGRO_SUPPLIER, client_1.Role.FARMER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, tare_dto_1.CloseTareDto]),
    __metadata("design:returntype", void 0)
], TareController.prototype, "close", null);
__decorate([
    (0, common_1.Post)(':id/exchange'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.MARKET),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], TareController.prototype, "exchange", null);
exports.TareController = TareController = __decorate([
    (0, common_1.Controller)('tare'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [tare_service_1.TareService])
], TareController);
//# sourceMappingURL=tare.controller.js.map