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
exports.CloseTareDto = exports.CreateTareRentalDto = void 0;
const client_1 = require("@prisma/client");
const class_validator_1 = require("class-validator");
class CreateTareRentalDto {
}
exports.CreateTareRentalDto = CreateTareRentalDto;
__decorate([
    (0, class_validator_1.IsEnum)(client_1.TareType, { message: "Tara turi noto'g'ri" }),
    __metadata("design:type", String)
], CreateTareRentalDto.prototype, "tareType", void 0);
__decorate([
    (0, class_validator_1.IsInt)({ message: "Miqdor butun son bo'lishi kerak" }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], CreateTareRentalDto.prototype, "quantity", void 0);
__decorate([
    (0, class_validator_1.IsInt)({ message: "Ijara muddati butun son (kun)" }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(365),
    __metadata("design:type", Number)
], CreateTareRentalDto.prototype, "rentalDays", void 0);
__decorate([
    (0, class_validator_1.IsUUID)(undefined, { message: "Tara beruvchi noto'g'ri" }),
    __metadata("design:type", String)
], CreateTareRentalDto.prototype, "providerId", void 0);
class CloseTareDto {
}
exports.CloseTareDto = CloseTareDto;
__decorate([
    (0, class_validator_1.IsEnum)(['RETURNED', 'DAMAGED'], { message: 'RETURNED yoki DAMAGED' }),
    __metadata("design:type", String)
], CloseTareDto.prototype, "outcome", void 0);
//# sourceMappingURL=tare.dto.js.map