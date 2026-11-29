"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.originPoint = originPoint;
exports.createShipmentForBooking = createShipmentForBooking;
exports.createShipmentForWarehouseOrder = createShipmentForWarehouseOrder;
const client_1 = require("@prisma/client");
const geo_1 = require("../trust/geo");
function originPoint(region, lat, lng) {
    const c = lat != null && lng != null ? (0, geo_1.snapPoint)(lat, lng) : (0, geo_1.regionCenter)(region);
    return { originLat: c ? c[0] : null, originLng: c ? c[1] : null };
}
async function createShipmentForBooking(tx, bookingId) {
    const booking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
        select: {
            quantityKg: true,
            marketId: true,
            urgent: true,
            product: {
                select: { name: true, category: true, farmerId: true, farmer: { select: { region: true, district: true, address: true, latitude: true, longitude: true } } },
            },
            market: { select: { region: true, district: true, address: true } },
        },
    });
    const from = booking.product.farmer;
    const to = booking.market;
    return tx.shipment.create({
        data: {
            bookingId,
            farmerId: booking.product.farmerId,
            marketId: booking.marketId,
            status: client_1.ShipmentStatus.OPEN,
            urgent: booking.urgent,
            cargoName: booking.product.name,
            category: booking.product.category,
            weightKg: booking.quantityKg,
            originRegion: from.region,
            originDistrict: from.district,
            originAddress: from.address,
            ...originPoint(from.region, from.latitude, from.longitude),
            destRegion: to.region,
            destDistrict: to.district,
            destAddress: to.address,
            events: { create: { status: client_1.ShipmentStatus.OPEN } },
        },
    });
}
async function createShipmentForWarehouseOrder(tx, orderId, warehouse) {
    const existing = await tx.shipment.findUnique({ where: { warehouseOrderId: orderId } });
    if (existing)
        return existing;
    const order = await tx.warehouseOrder.findUniqueOrThrow({
        where: { id: orderId },
        select: {
            marketId: true,
            quantityKg: true,
            item: { select: { name: true, category: true, farmerId: true } },
            market: { select: { region: true, district: true, address: true } },
        },
    });
    return tx.shipment.create({
        data: {
            warehouseOrderId: orderId,
            farmerId: order.item.farmerId,
            marketId: order.marketId,
            status: client_1.ShipmentStatus.OPEN,
            cargoName: order.item.name,
            category: order.item.category,
            weightKg: order.quantityKg,
            originRegion: warehouse.region,
            originDistrict: warehouse.district,
            originAddress: warehouse.address,
            ...originPoint(warehouse.region),
            destRegion: order.market.region,
            destDistrict: order.market.district,
            destAddress: order.market.address,
            events: { create: { status: client_1.ShipmentStatus.OPEN } },
        },
    });
}
//# sourceMappingURL=shipment.factory.js.map