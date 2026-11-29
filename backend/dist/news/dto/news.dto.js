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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ListNewsQuery = exports.UpdateNewsDto = exports.CreateNewsDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const client_1 = require("@prisma/client");
const clean = ({ value }) => (typeof value === 'string' ? value.trim().replace(/[ \t]+/g, ' ') : value);
const bool = ({ value }) => (value === 'true' || value === '1' || value === true ? true : value === 'false' || value === '0' || value === false ? false : value);
class CreateNewsDto {
}
exports.CreateNewsDto = CreateNewsDto;
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200, { message: "Sarlavha (uz) 5-200 belgi bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "titleUz", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "titleRu", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "titleEn", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(10, 1500, { message: "Qisqa matn (uz) 10-1500 belgi bo'lishi kerak" }),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "summaryUz", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(10, 1500),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "summaryRu", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(10, 1500),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "summaryEn", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(client_1.NewsCategory, { message: "Kategoriya: ROADS, AGRO, MARKET yoki LOGISTICS" }),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], CreateNewsDto.prototype, "publishedAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(bool),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CreateNewsDto.prototype, "isActive", void 0);
class UpdateNewsDto {
}
exports.UpdateNewsDto = UpdateNewsDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "titleUz", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "titleRu", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(5, 200),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "titleEn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(10, 1500),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "summaryUz", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(10, 1500),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "summaryRu", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(10, 1500),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "summaryEn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.NewsCategory),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], UpdateNewsDto.prototype, "publishedAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(bool),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateNewsDto.prototype, "isActive", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(bool),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateNewsDto.prototype, "regenerateInsights", void 0);
class ListNewsQuery {
}
exports.ListNewsQuery = ListNewsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.NewsCategory),
    __metadata("design:type", String)
], ListNewsQuery.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 60),
    __metadata("design:type", String)
], ListNewsQuery.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(50),
    __metadata("design:type", Number)
], ListNewsQuery.prototype, "limit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(bool),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ListNewsQuery.prototype, "includeInactive", void 0);
//# sourceMappingURL=news.dto.js.map