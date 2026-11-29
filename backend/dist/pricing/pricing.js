"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RANGE_SPREAD = exports.CARGO_FACTOR = exports.CARGO_CLASSES = exports.FUEL_FACTOR = exports.FUEL_TYPES = void 0;
exports.computeDeliveryFee = computeDeliveryFee;
exports.computeServiceFee = computeServiceFee;
exports.recommendedRange = recommendedRange;
exports.quote = quote;
exports.breakdownOf = breakdownOf;
exports.paymentBreakdown = paymentBreakdown;
exports.deliveryFormula = deliveryFormula;
const client_1 = require("@prisma/client");
const geo_1 = require("../trust/geo");
const D = (v) => new client_1.Prisma.Decimal(v);
const roundUp = (v, step) => v.div(step).ceil().mul(step);
function computeDeliveryFee(cfg, km, weightKg) {
    const tons = D(weightKg).div(1000);
    const raw = D(cfg.deliveryBase).add(D(cfg.deliveryPerKm).mul(km)).add(tons.mul(km).mul(cfg.deliveryPerTonKm));
    return roundUp(raw, 1000);
}
function computeServiceFee(cfg, product, delivery) {
    const fee = D(product).add(delivery).mul(cfg.servicePercent).div(100).div(100).toDecimalPlaces(0, client_1.Prisma.Decimal.ROUND_HALF_UP).mul(100);
    return cfg.serviceCap !== undefined ? client_1.Prisma.Decimal.min(fee, D(cfg.serviceCap)) : fee;
}
exports.FUEL_TYPES = ['METHANE', 'PROPANE', 'DIESEL'];
exports.FUEL_FACTOR = { METHANE: 0.9, PROPANE: 1.0, DIESEL: 1.1 };
exports.CARGO_CLASSES = ['STANDARD', 'FRAGILE', 'REFRIGERATED'];
exports.CARGO_FACTOR = { STANDARD: 1.0, FRAGILE: 1.15, REFRIGERATED: 1.3 };
exports.RANGE_SPREAD = 0.1;
function recommendedRange(baseFee, fuel = 'PROPANE', cargo = 'STANDARD') {
    const base = D(baseFee);
    const fuelFactor = exports.FUEL_FACTOR[fuel], cargoFactor = exports.CARGO_FACTOR[cargo];
    const rec = roundUp(base.mul(fuelFactor).mul(cargoFactor), 1000);
    const min = rec.mul(1 - exports.RANGE_SPREAD).div(1000).floor().mul(1000);
    const max = roundUp(rec.mul(1 + exports.RANGE_SPREAD), 1000);
    return { baseFee: base.toNumber(), fuelFactor, cargoFactor, recommended: rec.toNumber(), min: min.toNumber(), max: max.toNumber() };
}
function quote(cfg, originRegion, destRegion, productPrice, weightKg) {
    const distanceKm = (0, geo_1.routeKm)(originRegion, destRegion);
    const deliveryFee = computeDeliveryFee(cfg, distanceKm, weightKg);
    return { productPrice: D(productPrice), deliveryFee, serviceFee: computeServiceFee(cfg, productPrice, deliveryFee), distanceKm };
}
function breakdownOf(row) {
    const productPrice = Number(row.productPrice), deliveryFee = Number(row.deliveryFee), serviceFee = Number(row.serviceFee);
    return { productPrice, deliveryFee, serviceFee, totalPrice: productPrice + deliveryFee + serviceFee, currency: row.currency ?? 'UZS', distanceKm: row.distanceKm };
}
function paymentBreakdown(row) {
    const b = breakdownOf(row);
    if (row.deliveryPayer !== 'FARMER')
        return { ...b, deliveryPayer: 'BUYER' };
    return { ...b, productPrice: b.productPrice + b.deliveryFee, farmerNet: b.productPrice, deliveryPayer: 'FARMER' };
}
function deliveryFormula(cfg, km, weightKg, storedFee) {
    const tons = D(weightKg).div(1000);
    const distanceCost = Math.round(D(cfg.deliveryPerKm).mul(km).toNumber());
    const weightCost = Math.round(tons.mul(km).mul(cfg.deliveryPerTonKm).toNumber());
    const total = storedFee !== undefined ? Number(storedFee) : computeDeliveryFee(cfg, km, weightKg).toNumber();
    return {
        base: cfg.deliveryBase, perKm: cfg.deliveryPerKm, distanceKm: km, distanceCost,
        perTonKm: cfg.deliveryPerTonKm, weightTons: Math.round(tons.toNumber() * 1000) / 1000, weightCost,
        adjustment: total - (cfg.deliveryBase + distanceCost + weightCost), total,
    };
}
//# sourceMappingURL=pricing.js.map