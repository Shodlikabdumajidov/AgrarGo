"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgroStoreModule = void 0;
const common_1 = require("@nestjs/common");
const agro_store_controller_1 = require("./agro-store.controller");
const agro_store_service_1 = require("./agro-store.service");
let AgroStoreModule = class AgroStoreModule {
};
exports.AgroStoreModule = AgroStoreModule;
exports.AgroStoreModule = AgroStoreModule = __decorate([
    (0, common_1.Module)({ controllers: [agro_store_controller_1.AgroStoreController], providers: [agro_store_service_1.AgroStoreService] })
], AgroStoreModule);
//# sourceMappingURL=agro-store.module.js.map