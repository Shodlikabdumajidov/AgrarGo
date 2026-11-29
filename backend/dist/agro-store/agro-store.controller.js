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
exports.AgroStoreController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
const multer_1 = require("multer");
const admin_roles_decorator_1 = require("../common/admin-roles.decorator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const agro_store_dto_1 = require("./agro-store.dto");
const agro_store_service_1 = require("./agro-store.service");
class AgroQuery {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['crop', 'livestock']),
    __metadata("design:type", String)
], AgroQuery.prototype, "mode", void 0);
const upload = () => (0, platform_express_1.FileInterceptor)('file', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: agro_store_service_1.MAX_AGRO_FILE_BYTES, files: 1 } });
let AgroStoreController = class AgroStoreController {
    constructor(store) {
        this.store = store;
    }
    catalog(q) { return this.store.catalog(q.mode ?? 'crop'); }
    createSupplier(dto) { return this.store.createSupplier(dto); }
    suppliers(q) { return this.store.listSuppliers(q); }
    verify(id) { return this.store.verify(id); }
    reject(id, dto) { return this.store.reject(id, dto.reason); }
    async supplierDoc(id, type, res) {
        return this.send(res, await this.store.docFile(id, null, this.store.parseDocType(type)));
    }
    me(user) { return this.store.me(user.id); }
    updateMe(user, dto) { return this.store.updateMe(user.id, dto); }
    uploadDoc(user, type, file) {
        return this.store.uploadDoc(user.id, this.store.parseDocType(type), file);
    }
    async myDoc(user, type, res) {
        return this.send(res, await this.store.docFile(null, user.id, this.store.parseDocType(type)));
    }
    myProducts(user) { return this.store.myProducts(user.id); }
    createProduct(user, dto) { return this.store.createProduct(user.id, dto); }
    updateProduct(user, id, dto) { return this.store.updateProduct(user.id, id, dto); }
    removeProduct(user, id) { return this.store.removeProduct(user.id, id); }
    photo(user, id, file) { return this.store.setPhoto(user.id, id, file); }
    send(res, f) {
        res.set({ 'Content-Type': f.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
        f.stream.pipe(res);
    }
};
exports.AgroStoreController = AgroStoreController;
__decorate([
    (0, common_1.Get)(),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.ADMIN, client_1.Role.DISPATCHER),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [AgroQuery]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "catalog", null);
__decorate([
    (0, common_1.Post)('suppliers'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN, client_1.Role.DISPATCHER),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [agro_store_dto_1.CreateSupplierDto]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "createSupplier", null);
__decorate([
    (0, common_1.Get)('suppliers'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN, client_1.Role.DISPATCHER),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [agro_store_dto_1.SuppliersQuery]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "suppliers", null);
__decorate([
    (0, common_1.Patch)('suppliers/:id/verify'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "verify", null);
__decorate([
    (0, common_1.Patch)('suppliers/:id/reject'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    (0, admin_roles_decorator_1.AdminRoles)(client_1.AdminRole.SAFETY_ADMIN),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, agro_store_dto_1.RejectSupplierDto]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "reject", null);
__decorate([
    (0, common_1.Get)('suppliers/:id/documents/:type'),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN, client_1.Role.DISPATCHER),
    __param(0, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(1, (0, common_1.Param)('type')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], AgroStoreController.prototype, "supplierDoc", null);
__decorate([
    (0, common_1.Get)('me'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "me", null);
__decorate([
    (0, common_1.Put)('me'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, agro_store_dto_1.UpdateSupplierProfileDto]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "updateMe", null);
__decorate([
    (0, common_1.Post)('me/documents/:type'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, common_1.UseInterceptors)(upload()),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('type')),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "uploadDoc", null);
__decorate([
    (0, common_1.Get)('me/documents/:type'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('type')),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], AgroStoreController.prototype, "myDoc", null);
__decorate([
    (0, common_1.Get)('me/products'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "myProducts", null);
__decorate([
    (0, common_1.Post)('me/products'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, agro_store_dto_1.ProductDto]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "createProduct", null);
__decorate([
    (0, common_1.Put)('me/products/:id'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, agro_store_dto_1.UpdateProductDto]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "updateProduct", null);
__decorate([
    (0, common_1.Delete)('me/products/:id'),
    (0, common_1.HttpCode)(200),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "removeProduct", null);
__decorate([
    (0, common_1.Post)('me/products/:id/photo'),
    (0, roles_decorator_1.Roles)(client_1.Role.AGRO_SUPPLIER),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, common_1.UseInterceptors)(upload()),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], AgroStoreController.prototype, "photo", null);
exports.AgroStoreController = AgroStoreController = __decorate([
    (0, common_1.Controller)('agro-store'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [agro_store_service_1.AgroStoreService])
], AgroStoreController);
//# sourceMappingURL=agro-store.controller.js.map