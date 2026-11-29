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
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.SetApprovalDto = exports.AdminReviewsQuery = exports.ListReviewsQuery = exports.CreateReviewDto = exports.REVIEW_ROLES = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const emptyToUndefined = ({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value);
exports.REVIEW_ROLES = [client_1.Role.FARMER, client_1.Role.DRIVER, client_1.Role.MARKET];
class CreateReviewDto {
}
exports.CreateReviewDto = CreateReviewDto;
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: "Baho 1 dan 5 gacha butun son bo'lishi kerak" }),
    (0, class_validator_1.Min)(1, { message: "Baho kamida 1 bo'lishi kerak" }),
    (0, class_validator_1.Max)(5, { message: "Baho ko'pi bilan 5 bo'lishi kerak" }),
    __metadata("design:type", Number)
], CreateReviewDto.prototype, "rating", void 0);
__decorate([
    (0, class_validator_1.IsString)({ message: 'Izoh matn bo\'lishi kerak' }),
    (0, class_validator_1.MaxLength)(2000),
    __metadata("design:type", String)
], CreateReviewDto.prototype, "comment", void 0);
class ListReviewsQuery {
}
exports.ListReviewsQuery = ListReviewsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsIn)(exports.REVIEW_ROLES),
    __metadata("design:type", typeof (_a = typeof client_1.Role !== "undefined" && client_1.Role) === "function" ? _a : Object)
], ListReviewsQuery.prototype, "role", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(50),
    __metadata("design:type", Number)
], ListReviewsQuery.prototype, "limit", void 0);
class AdminReviewsQuery {
}
exports.AdminReviewsQuery = AdminReviewsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(emptyToUndefined),
    (0, class_validator_1.IsIn)(['approved', 'hidden']),
    __metadata("design:type", String)
], AdminReviewsQuery.prototype, "state", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], AdminReviewsQuery.prototype, "page", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], AdminReviewsQuery.prototype, "limit", void 0);
class SetApprovalDto {
}
exports.SetApprovalDto = SetApprovalDto;
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], SetApprovalDto.prototype, "isApproved", void 0);
//# sourceMappingURL=review.dto.js.map