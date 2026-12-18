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
exports.ListComplaintsQuery = exports.DecideComplaintDto = exports.DECISIONS = exports.CreateComplaintDto = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
class CreateComplaintDto {
}
exports.CreateComplaintDto = CreateComplaintDto;
__decorate([
    (0, class_validator_1.IsUUID)(undefined, { message: "Hamkor identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], CreateComplaintDto.prototype, "accusedId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(10, { message: "Sababni batafsilroq yozing (kamida 10 ta belgi)" }),
    (0, class_validator_1.MaxLength)(1000, { message: "Sabab 1000 belgidan oshmasin" }),
    __metadata("design:type", String)
], CreateComplaintDto.prototype, "reason", void 0);
exports.DECISIONS = ['UPHELD', 'PARTIAL', 'REJECTED'];
class DecideComplaintDto {
}
exports.DecideComplaintDto = DecideComplaintDto;
__decorate([
    (0, class_validator_1.IsIn)(exports.DECISIONS, { message: "Qaror UPHELD (to'liq asosli), PARTIAL (qisman asosli) yoki REJECTED (asossiz) bo'lishi kerak" }),
    __metadata("design:type", String)
], DecideComplaintDto.prototype, "decision", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(500),
    __metadata("design:type", String)
], DecideComplaintDto.prototype, "note", void 0);
const empty = ({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value);
class ListComplaintsQuery {
}
exports.ListComplaintsQuery = ListComplaintsQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(empty),
    (0, class_validator_1.IsEnum)(client_1.ComplaintStatus),
    __metadata("design:type", typeof (_a = typeof client_1.ComplaintStatus !== "undefined" && client_1.ComplaintStatus) === "function" ? _a : Object)
], ListComplaintsQuery.prototype, "status", void 0);
//# sourceMappingURL=complaint.dto.js.map