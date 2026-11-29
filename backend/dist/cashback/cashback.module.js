"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CashbackModule = void 0;
const common_1 = require("@nestjs/common");
const cashback_controller_1 = require("./cashback.controller");
const cashback_service_1 = require("./cashback.service");
let CashbackModule = class CashbackModule {
};
exports.CashbackModule = CashbackModule;
exports.CashbackModule = CashbackModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({ controllers: [cashback_controller_1.CashbackController], providers: [cashback_service_1.CashbackService], exports: [cashback_service_1.CashbackService] })
], CashbackModule);
//# sourceMappingURL=cashback.module.js.map