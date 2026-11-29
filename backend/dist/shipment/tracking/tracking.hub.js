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
exports.TrackingHub = void 0;
const common_1 = require("@nestjs/common");
const events_1 = require("events");
let TrackingHub = class TrackingHub {
    constructor() {
        this.bus = new events_1.EventEmitter();
        this.bus.setMaxListeners(0);
    }
    publish(e) { this.bus.emit(e.shipmentId, e); }
    subscribe(shipmentId, fn) {
        this.bus.on(shipmentId, fn);
        return () => this.bus.off(shipmentId, fn);
    }
    listeners(shipmentId) { return this.bus.listenerCount(shipmentId); }
};
exports.TrackingHub = TrackingHub;
exports.TrackingHub = TrackingHub = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], TrackingHub);
//# sourceMappingURL=tracking.hub.js.map