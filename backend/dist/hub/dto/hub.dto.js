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
exports.OsdQuery = exports.ScanReceiveDto = exports.MasterQrDto = exports.ListIntakesQuery = exports.AdjustStockDto = exports.SetRetailDto = exports.RejectIntakeDto = exports.ReceiveIntakeDto = exports.AnnounceIntakeDto = exports.AssignStaffDto = exports.UpdateHubDto = exports.CreateHubDto = void 0;
const client_1 = require("@prisma/client");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const dock_dto_1 = require("./dock.dto");
const clean = ({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value);
const kg = { maxDecimalPlaces: 2 };
class CreateHubDto {
}
exports.CreateHubDto = CreateHubDto;
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80, { message: "Hub nomi 2-80 belgi bo'lsin" }),
    __metadata("design:type", String)
], CreateHubDto.prototype, "name", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60, { message: 'Viloyatni kiriting' }),
    __metadata("design:type", String)
], CreateHubDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 80),
    __metadata("design:type", String)
], CreateHubDto.prototype, "district", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 200),
    __metadata("design:type", String)
], CreateHubDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-90),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], CreateHubDto.prototype, "lat", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-180),
    (0, class_validator_1.Max)(180),
    __metadata("design:type", Number)
], CreateHubDto.prototype, "lng", void 0);
class UpdateHubDto {
}
exports.UpdateHubDto = UpdateHubDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80),
    __metadata("design:type", String)
], UpdateHubDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], UpdateHubDto.prototype, "region", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 80),
    __metadata("design:type", String)
], UpdateHubDto.prototype, "district", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 200),
    __metadata("design:type", String)
], UpdateHubDto.prototype, "address", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateHubDto.prototype, "isActive", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], UpdateHubDto.prototype, "packagingFeePerKg", void 0);
class AssignStaffDto {
}
exports.AssignStaffDto = AssignStaffDto;
__decorate([
    (0, class_validator_1.IsUUID)('all', { message: "Foydalanuvchi identifikatori noto'g'ri" }),
    __metadata("design:type", String)
], AssignStaffDto.prototype, "userId", void 0);
class AnnounceIntakeDto {
}
exports.AnnounceIntakeDto = AnnounceIntakeDto;
__decorate([
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], AnnounceIntakeDto.prototype, "productId", void 0);
__decorate([
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], AnnounceIntakeDto.prototype, "hubId", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg, { message: "Miqdor kg da, 2 xonagacha kasr bilan bo'lsin" }),
    (0, class_validator_1.Min)(1, { message: 'Kamida 1 kg' }),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], AnnounceIntakeDto.prototype, "declaredKg", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg),
    (0, class_validator_1.Min)(1, { message: "Chakana narx 0 dan katta bo'lsin" }),
    (0, class_validator_1.Max)(1_000_000_000),
    __metadata("design:type", Number)
], AnnounceIntakeDto.prototype, "retailPricePerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(5000),
    __metadata("design:type", Number)
], AnnounceIntakeDto.prototype, "minOrderKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], AnnounceIntakeDto.prototype, "boxCount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], AnnounceIntakeDto.prototype, "usePackaging", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)(),
    (0, class_transformer_1.Type)(() => dock_dto_1.DockSlotInput),
    __metadata("design:type", dock_dto_1.DockSlotInput)
], AnnounceIntakeDto.prototype, "dockSlot", void 0);
class ReceiveIntakeDto {
}
exports.ReceiveIntakeDto = ReceiveIntakeDto;
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg, { message: 'Qabul qilingan vazn (kg) kerak' }),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], ReceiveIntakeDto.prototype, "receivedKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], ReceiveIntakeDto.prototype, "note", void 0);
class RejectIntakeDto {
}
exports.RejectIntakeDto = RejectIntakeDto;
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(3, 300, { message: 'Rad etish sababini yozing (3-300 belgi)' }),
    __metadata("design:type", String)
], RejectIntakeDto.prototype, "note", void 0);
class SetRetailDto {
}
exports.SetRetailDto = SetRetailDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], SetRetailDto.prototype, "isRetail", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(1_000_000_000),
    __metadata("design:type", Number)
], SetRetailDto.prototype, "retailPricePerKg", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(5000),
    __metadata("design:type", Number)
], SetRetailDto.prototype, "minOrderKg", void 0);
class AdjustStockDto {
}
exports.AdjustStockDto = AdjustStockDto;
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(kg),
    (0, class_validator_1.Min)(-1_000_000),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], AdjustStockDto.prototype, "deltaKg", void 0);
__decorate([
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(3, 200, { message: 'Tuzatish sababini yozing (3-200 belgi)' }),
    __metadata("design:type", String)
], AdjustStockDto.prototype, "note", void 0);
class ListIntakesQuery {
}
exports.ListIntakesQuery = ListIntakesQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(client_1.HubIntakeStatus),
    __metadata("design:type", typeof (_a = typeof client_1.HubIntakeStatus !== "undefined" && client_1.HubIntakeStatus) === "function" ? _a : Object)
], ListIntakesQuery.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], ListIntakesQuery.prototype, "hubId", void 0);
class MasterQrDto {
}
exports.MasterQrDto = MasterQrDto;
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: "Quti soni butun son bo'lsin" }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], MasterQrDto.prototype, "boxCount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, '').toUpperCase() : value)),
    (0, class_validator_1.Matches)(/^[A-Z0-9][A-Z0-9._-]{5,39}$/, { message: "QR kod 6-40 ta lotin harf/raqamdan iborat bo'lsin" }),
    __metadata("design:type", String)
], MasterQrDto.prototype, "code", void 0);
class ScanReceiveDto {
}
exports.ScanReceiveDto = ScanReceiveDto;
__decorate([
    (0, class_validator_1.IsIn)(['FULL', 'PARTIAL'], { message: "Rejim FULL yoki PARTIAL bo'lsin" }),
    __metadata("design:type", String)
], ScanReceiveDto.prototype, "mode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: "Yaroqsiz qutilar soni butun son bo'lsin" }),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], ScanReceiveDto.prototype, "damagedBoxes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(clean),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(0, 300),
    __metadata("design:type", String)
], ScanReceiveDto.prototype, "note", void 0);
class OsdQuery {
}
exports.OsdQuery = OsdQuery;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)('all'),
    __metadata("design:type", String)
], OsdQuery.prototype, "hubId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], OsdQuery.prototype, "from", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsDateString)(),
    __metadata("design:type", String)
], OsdQuery.prototype, "to", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100000),
    __metadata("design:type", Number)
], OsdQuery.prototype, "page", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], OsdQuery.prototype, "limit", void 0);
//# sourceMappingURL=hub.dto.js.map