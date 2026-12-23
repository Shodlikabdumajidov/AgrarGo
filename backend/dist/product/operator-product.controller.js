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
exports.OperatorProductController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const create_product_dto_1 = require("./dto/create-product.dto");
const prisma_service_1 = require("../prisma/prisma.service");
const product_service_1 = require("./product.service");
class OperatorProductDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^\+998\d{9}$/, { message: "Telefon +998XXXXXXXXX formatida bo'lishi kerak" }),
    __metadata("design:type", String)
], OperatorProductDto.prototype, "farmerPhone", void 0);
__decorate([
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => create_product_dto_1.CreateProductDto),
    __metadata("design:type", create_product_dto_1.CreateProductDto)
], OperatorProductDto.prototype, "product", void 0);
let OperatorProductController = class OperatorProductController {
    constructor(products, prisma) {
        this.products = products;
        this.prisma = prisma;
    }
    async farmers(q) {
        const t = String(q ?? '').trim().slice(0, 40);
        if (t.length < 3)
            return [];
        const rows = await this.prisma.farmer.findMany({
            where: { user: { isActive: true, OR: [{ phone: { contains: t.replace(/\s/g, '') } }, { fullName: { contains: t, mode: 'insensitive' } }] } },
            take: 10, select: { farmName: true, region: true, district: true, user: { select: { fullName: true, phone: true } } },
        });
        return rows.map((r) => ({ phone: r.user.phone, fullName: r.user.fullName, farmName: r.farmName, region: r.region, district: r.district }));
    }
    create(u, dto) {
        return this.products.createByOperator(u.id, dto.farmerPhone, dto.product);
    }
};
exports.OperatorProductController = OperatorProductController;
__decorate([
    (0, common_1.Get)('farmers'),
    __param(0, (0, common_1.Query)('q')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], OperatorProductController.prototype, "farmers", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, OperatorProductDto]),
    __metadata("design:returntype", void 0)
], OperatorProductController.prototype, "create", null);
exports.OperatorProductController = OperatorProductController = __decorate([
    (0, common_1.Controller)('admin/operator-products'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.ADMIN),
    __metadata("design:paramtypes", [product_service_1.ProductService, prisma_service_1.PrismaService])
], OperatorProductController);
//# sourceMappingURL=operator-product.controller.js.map