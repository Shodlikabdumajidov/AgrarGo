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
exports.ProfileController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const prisma_service_1 = require("../prisma/prisma.service");
const throttle_profile_1 = require("../security/throttle-profile");
const profile_service_1 = require("./profile.service");
let ProfileController = class ProfileController {
    constructor(profile, prisma) {
        this.profile = profile;
        this.prisma = prisma;
    }
    get(user) {
        return this.profile.get(user.id);
    }
    async language(user, body) {
        const lang = body?.lang;
        if (lang !== 'uz' && lang !== 'ru' && lang !== 'en')
            throw new common_1.BadRequestException("Til: uz, ru yoki en");
        await this.prisma.user.update({ where: { id: user.id }, data: { language: lang } });
        return { language: lang };
    }
    update(user, body) {
        return this.profile.update(user.id, user.role, body);
    }
    setAvatar(user, file) {
        return this.profile.setAvatar(user.id, file);
    }
    removeAvatar(user) {
        return this.profile.removeAvatar(user.id);
    }
    setCover(user, file) {
        return this.profile.setCover(user.id, user.role, file);
    }
    removeCover(user) {
        return this.profile.removeCover(user.id, user.role);
    }
};
exports.ProfileController = ProfileController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "get", null);
__decorate([
    (0, common_1.Patch)('language'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ProfileController.prototype, "language", null);
__decorate([
    (0, common_1.Patch)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "update", null);
__decorate([
    (0, common_1.Post)('avatar'),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: profile_service_1.MAX_AVATAR_BYTES, files: 1 } })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "setAvatar", null);
__decorate([
    (0, common_1.Delete)('avatar'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "removeAvatar", null);
__decorate([
    (0, common_1.Post)('cover'),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: profile_service_1.MAX_COVER_BYTES, files: 1 } })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "setCover", null);
__decorate([
    (0, common_1.Delete)('cover'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ProfileController.prototype, "removeCover", null);
exports.ProfileController = ProfileController = __decorate([
    (0, common_1.Controller)('profile'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    __metadata("design:paramtypes", [profile_service_1.ProfileService, prisma_service_1.PrismaService])
], ProfileController);
//# sourceMappingURL=profile.controller.js.map