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
var _a, _b, _c, _d, _e, _f, _g;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditQuery = exports.ShipmentsQuery = exports.UpdateProductDto = exports.ProductsQuery = exports.SetPasswordDto = exports.SetAdminRoleDto = exports.CreateStaffDto = exports.SetStatusDto = exports.UsersQuery = exports.STAFF_ADMIN_ROLES = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const password_policy_1 = require("../../auth/password/password-policy");
exports.STAFF_ADMIN_ROLES = [client_1.AdminRole.SUPER_ADMIN, client_1.AdminRole.SAFETY_ADMIN, client_1.AdminRole.FINANCE_ADMIN, client_1.AdminRole.HUB_ADMIN];
const emptyToUndefined = ({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value);
const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
class PageQuery {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], PageQuery.prototype, "page", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], PageQuery.prototype, "limit", void 0);
class UsersQuery extends PageQuery {
}
exports.UsersQuery = UsersQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.Role),
    __metadata("design:type", typeof (_a = typeof client_1.Role !== "undefined" && client_1.Role) === "function" ? _a : Object)
], UsersQuery.prototype, "role", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsIn)(['true', 'false']),
    __metadata("design:type", String)
], UsersQuery.prototype, "active", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], UsersQuery.prototype, "q", void 0);
class SetStatusDto {
}
exports.SetStatusDto = SetStatusDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], SetStatusDto.prototype, "isActive", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], SetStatusDto.prototype, "reason", void 0);
class CreateStaffDto {
}
exports.CreateStaffDto = CreateStaffDto;
__decorate([
    (0, class_validator_1.Matches)(/^\+998\d{9}$/, { message: "Telefon raqam +998XXXXXXXXX formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateStaffDto.prototype, "phone", void 0);
__decorate([
    (0, password_policy_1.IsStrongPassword)(),
    __metadata("design:type", String)
], CreateStaffDto.prototype, "password", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateStaffDto.prototype, "fullName", void 0);
__decorate([
    (0, class_validator_1.IsIn)([client_1.Role.DISPATCHER, client_1.Role.ADMIN]),
    __metadata("design:type", typeof (_b = typeof client_1.Role !== "undefined" && client_1.Role) === "function" ? _b : Object)
], CreateStaffDto.prototype, "role", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.role === client_1.Role.ADMIN),
    (0, class_validator_1.IsIn)(exports.STAFF_ADMIN_ROLES, { message: "adminRole: SUPER_ADMIN, SAFETY_ADMIN, FINANCE_ADMIN yoki HUB_ADMIN bo'lishi kerak" }),
    __metadata("design:type", typeof (_c = typeof client_1.AdminRole !== "undefined" && client_1.AdminRole) === "function" ? _c : Object)
], CreateStaffDto.prototype, "adminRole", void 0);
class SetAdminRoleDto {
}
exports.SetAdminRoleDto = SetAdminRoleDto;
__decorate([
    (0, class_validator_1.IsIn)(exports.STAFF_ADMIN_ROLES, { message: "adminRole: SUPER_ADMIN, SAFETY_ADMIN, FINANCE_ADMIN yoki HUB_ADMIN bo'lishi kerak" }),
    __metadata("design:type", typeof (_d = typeof client_1.AdminRole !== "undefined" && client_1.AdminRole) === "function" ? _d : Object)
], SetAdminRoleDto.prototype, "adminRole", void 0);
class SetPasswordDto {
}
exports.SetPasswordDto = SetPasswordDto;
__decorate([
    (0, password_policy_1.IsStrongPassword)(),
    __metadata("design:type", String)
], SetPasswordDto.prototype, "password", void 0);
class ProductsQuery extends PageQuery {
}
exports.ProductsQuery = ProductsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.ProductStatus),
    __metadata("design:type", typeof (_e = typeof client_1.ProductStatus !== "undefined" && client_1.ProductStatus) === "function" ? _e : Object)
], ProductsQuery.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], ProductsQuery.prototype, "q", void 0);
class UpdateProductDto {
}
exports.UpdateProductDto = UpdateProductDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], UpdateProductDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(50),
    __metadata("design:type", String)
], UpdateProductDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], UpdateProductDto.prototype, "quantityKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(9_999_999_999),
    __metadata("design:type", Number)
], UpdateProductDto.prototype, "pricePerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.ProductStatus),
    __metadata("design:type", typeof (_f = typeof client_1.ProductStatus !== "undefined" && client_1.ProductStatus) === "function" ? _f : Object)
], UpdateProductDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(1000),
    __metadata("design:type", String)
], UpdateProductDto.prototype, "description", void 0);
class ShipmentsQuery extends PageQuery {
}
exports.ShipmentsQuery = ShipmentsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsEnum)(client_1.ShipmentStatus),
    __metadata("design:type", typeof (_g = typeof client_1.ShipmentStatus !== "undefined" && client_1.ShipmentStatus) === "function" ? _g : Object)
], ShipmentsQuery.prototype, "status", void 0);
class AuditQuery extends PageQuery {
}
exports.AuditQuery = AuditQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], AuditQuery.prototype, "entity", void 0);
//# sourceMappingURL=admin.dto.js.map