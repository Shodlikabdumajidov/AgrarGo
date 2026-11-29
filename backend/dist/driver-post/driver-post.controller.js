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
exports.DriverPostController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const client_1 = require("@prisma/client");
const multer_1 = require("multer");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const current_user_decorator_1 = require("../common/current-user.decorator");
const roles_decorator_1 = require("../common/roles.decorator");
const roles_guard_1 = require("../common/roles.guard");
const throttle_profile_1 = require("../security/throttle-profile");
const subscription_guard_1 = require("../subscription/subscription.guard");
const driver_post_dto_1 = require("./dto/driver-post.dto");
const driver_offer_service_1 = require("./driver-offer.service");
const driver_post_service_1 = require("./driver-post.service");
let DriverPostController = class DriverPostController {
    constructor(posts, offers) {
        this.posts = posts;
        this.offers = offers;
    }
    list(query) {
        return this.posts.list(query);
    }
    offerable(user, postId) {
        return this.offers.offerable(user, postId);
    }
    myOffers(user) {
        return this.offers.mine(this.driverId(user));
    }
    readOffer(user, offerId) {
        return this.offers.markRead(this.driverId(user), offerId);
    }
    mine(user) {
        return this.posts.mine(this.driverId(user));
    }
    create(user, dto) {
        return this.posts.create(this.driverId(user), dto);
    }
    update(user, id, dto) {
        return this.posts.update(id, user.role === client_1.Role.ADMIN ? null : this.driverId(user), dto);
    }
    remove(user, id) {
        return this.posts.remove(id, user.role === client_1.Role.ADMIN ? null : this.driverId(user));
    }
    addPhoto(user, id, file) {
        return this.posts.addPhoto(id, this.driverId(user), file);
    }
    removePhoto(user, id, index) {
        return this.posts.removePhoto(id, this.driverId(user), index);
    }
    offer(user, id, dto) {
        return this.offers.create(user, id, dto);
    }
    contact(user, id) {
        return this.posts.contact(id, user.role);
    }
    driverId(user) {
        if (!user.driver)
            throw new common_1.ForbiddenException('Haydovchi profili topilmadi');
        return user.driver.id;
    }
};
exports.DriverPostController = DriverPostController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [driver_post_dto_1.ListDriverPostsQuery]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('offerable'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)('postId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "offerable", null);
__decorate([
    (0, common_1.Get)('offers/mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "myOffers", null);
__decorate([
    (0, common_1.Post)('offers/:offerId/read'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('offerId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "readOffer", null);
__decorate([
    (0, common_1.Get)('mine'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "mine", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(subscription_guard_1.SubscriptionGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, driver_post_dto_1.CreateDriverPostDto]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, driver_post_dto_1.UpdateDriverPostDto]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':id/photos'),
    (0, throttle_profile_1.ThrottleProfile)('upload'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: driver_post_service_1.MAX_POST_PHOTO_BYTES, files: 1 } })),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "addPhoto", null);
__decorate([
    (0, common_1.Delete)(':id/photos/:index'),
    (0, roles_decorator_1.Roles)(client_1.Role.DRIVER),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Param)('index', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Number]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "removePhoto", null);
__decorate([
    (0, common_1.Post)(':id/offers'),
    (0, throttle_profile_1.ThrottleProfile)('booking'),
    (0, common_1.UseGuards)(subscription_guard_1.SubscriptionGuard),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, driver_post_dto_1.CreateOfferDto]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "offer", null);
__decorate([
    (0, common_1.Get)(':id/contact'),
    (0, roles_decorator_1.Roles)(client_1.Role.FARMER, client_1.Role.MARKET, client_1.Role.DISPATCHER, client_1.Role.ADMIN),
    (0, common_1.Header)('Cache-Control', 'no-store'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], DriverPostController.prototype, "contact", null);
exports.DriverPostController = DriverPostController = __decorate([
    (0, common_1.Controller)('driver-posts'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [driver_post_service_1.DriverPostService, driver_offer_service_1.DriverOfferService])
], DriverPostController);
//# sourceMappingURL=driver-post.controller.js.map