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
exports.CancelDockDto = exports.BookDockDto = exports.DockSlotInput = exports.DayQuery = exports.DockSettingsDto = exports.UpdateDockDto = exports.CreateDockDto = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const clean = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const HHMM = /^([01]?\d|2[0-4]):[0-5]\d$/;
class CreateDockDto {
}
exports.CreateDockDto = CreateDockDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(99),
    __metadata("design:type", Number)
], CreateDockDto.prototype, "number", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 40),
    __metadata("design:type", String)
], CreateDockDto.prototype, "name", void 0);
class UpdateDockDto {
}
exports.UpdateDockDto = UpdateDockDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 40),
    __metadata("design:type", String)
], UpdateDockDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateDockDto.prototype, "isActive", void 0);
class DockSettingsDto {
}
exports.DockSettingsDto = DockSettingsDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(10, { message: "Slot kamida 10 daqiqa bo'lsin" }),
    (0, class_validator_1.Max)(240),
    __metadata("design:type", Number)
], DockSettingsDto.prototype, "slotMinutes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(HHMM, { message: "Ochilish vaqti HH:MM ko'rinishida bo'lsin" }),
    __metadata("design:type", String)
], DockSettingsDto.prototype, "openTime", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(HHMM, { message: "Yopilish vaqti HH:MM ko'rinishida bo'lsin" }),
    __metadata("design:type", String)
], DockSettingsDto.prototype, "closeTime", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], DockSettingsDto.prototype, "requireDockBooking", void 0);
class DayQuery {
}
exports.DayQuery = DayQuery;
__decorate([
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/, { message: "Sana YYYY-MM-DD ko'rinishida bo'lsin" }),
    __metadata("design:type", String)
], DayQuery.prototype, "date", void 0);
class DockSlotInput {
}
exports.DockSlotInput = DockSlotInput;
__decorate([
    (0, class_validator_1.IsDateString)({}, { message: 'Slot boshlanish vaqti noto\'g\'ri' }),
    __metadata("design:type", String)
], DockSlotInput.prototype, "startsAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], DockSlotInput.prototype, "dockId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 20),
    __metadata("design:type", String)
], DockSlotInput.prototype, "vehiclePlate", void 0);
class BookDockDto extends DockSlotInput {
}
exports.BookDockDto = BookDockDto;
__decorate([
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], BookDockDto.prototype, "hubId", void 0);
__decorate([
    (0, class_validator_1.IsEnum)(client_1.DockPurpose),
    __metadata("design:type", typeof (_a = typeof client_1.DockPurpose !== "undefined" && client_1.DockPurpose) === "function" ? _a : Object)
], BookDockDto.prototype, "purpose", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], BookDockDto.prototype, "intakeId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 200),
    __metadata("design:type", String)
], BookDockDto.prototype, "note", void 0);
class CancelDockDto {
}
exports.CancelDockDto = CancelDockDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 200),
    __metadata("design:type", String)
], CancelDockDto.prototype, "reason", void 0);
//# sourceMappingURL=dock.dto.js.map