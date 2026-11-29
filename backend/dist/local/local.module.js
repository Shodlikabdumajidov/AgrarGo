"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocalModule = void 0;
const common_1 = require("@nestjs/common");
const hub_module_1 = require("../hub/hub.module");
const payment_module_1 = require("../payment/payment.module");
const local_controller_1 = require("./local.controller");
const local_order_service_1 = require("./local-order.service");
let LocalModule = class LocalModule {
};
exports.LocalModule = LocalModule;
exports.LocalModule = LocalModule = __decorate([
    (0, common_1.Module)({ imports: [hub_module_1.HubModule, payment_module_1.PaymentModule], controllers: [local_controller_1.LocalMarketController, local_controller_1.LocalOrdersController], providers: [local_order_service_1.LocalOrderService] })
], LocalModule);
//# sourceMappingURL=local.module.js.map