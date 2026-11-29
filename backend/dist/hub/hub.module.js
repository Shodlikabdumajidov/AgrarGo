"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HubModule = void 0;
const common_1 = require("@nestjs/common");
const dock_service_1 = require("./dock.service");
const hub_controller_1 = require("./hub.controller");
const hub_ops_service_1 = require("./hub-ops.service");
const hub_service_1 = require("./hub.service");
let HubModule = class HubModule {
};
exports.HubModule = HubModule;
exports.HubModule = HubModule = __decorate([
    (0, common_1.Module)({ controllers: [hub_controller_1.HubsController, hub_controller_1.HubOpsController], providers: [hub_service_1.HubService, hub_ops_service_1.HubOpsService, dock_service_1.DockService], exports: [hub_service_1.HubService, dock_service_1.DockService] })
], HubModule);
//# sourceMappingURL=hub.module.js.map