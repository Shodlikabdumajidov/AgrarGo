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
exports.CallRequestController = void 0;
const common_1 = require("@nestjs/common");
const throttle_profile_1 = require("../security/throttle-profile");
const call_request_dto_1 = require("./call-request.dto");
const call_request_service_1 = require("./call-request.service");
let CallRequestController = class CallRequestController {
    constructor(service) {
        this.service = service;
    }
    create(dto) {
        return this.service.create(dto);
    }
};
exports.CallRequestController = CallRequestController;
__decorate([
    (0, common_1.Post)(),
    (0, common_1.HttpCode)(200),
    (0, throttle_profile_1.ThrottleProfile)('forgot'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [call_request_dto_1.CreateCallRequestDto]),
    __metadata("design:returntype", void 0)
], CallRequestController.prototype, "create", null);
exports.CallRequestController = CallRequestController = __decorate([
    (0, common_1.Controller)('public/call-requests'),
    __metadata("design:paramtypes", [call_request_service_1.CallRequestService])
], CallRequestController);
//# sourceMappingURL=call-request.controller.js.map