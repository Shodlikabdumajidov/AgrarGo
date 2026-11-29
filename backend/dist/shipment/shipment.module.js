"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShipmentModule = void 0;
const common_1 = require("@nestjs/common");
const shipment_controller_1 = require("./shipment.controller");
const leaderboard_module_1 = require("../leaderboard/leaderboard.module");
const payment_module_1 = require("../payment/payment.module");
const location_service_1 = require("./tracking/location.service");
const tracking_controller_1 = require("./tracking/tracking.controller");
const tracking_hub_1 = require("./tracking/tracking.hub");
const tracking_service_1 = require("./tracking/tracking.service");
const tracking_store_1 = require("./tracking/tracking.store");
const shipment_service_1 = require("./shipment.service");
const bid_service_1 = require("./bid.service");
let ShipmentModule = class ShipmentModule {
};
exports.ShipmentModule = ShipmentModule;
exports.ShipmentModule = ShipmentModule = __decorate([
    (0, common_1.Module)({
        imports: [payment_module_1.PaymentModule, leaderboard_module_1.LeaderboardModule],
        controllers: [shipment_controller_1.ShipmentController, shipment_controller_1.DriversController, tracking_controller_1.TrackingController],
        providers: [shipment_service_1.ShipmentService, location_service_1.LocationService, bid_service_1.BidService, tracking_hub_1.TrackingHub, tracking_store_1.TrackingStore, tracking_service_1.TrackingService],
        exports: [shipment_service_1.ShipmentService, tracking_service_1.TrackingService],
    })
], ShipmentModule);
//# sourceMappingURL=shipment.module.js.map