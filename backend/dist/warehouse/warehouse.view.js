"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.unitStatus = exports.unitClimate = exports.ITEM_INCLUDE = void 0;
exports.shapeItem = shapeItem;
const warehouse_policy_1 = require("./warehouse.policy");
exports.ITEM_INCLUDE = {
    unit: true,
    farmer: { select: { id: true, farmName: true, region: true, district: true, user: { select: { fullName: true, phone: true } } } },
};
const unitClimate = (u) => ({
    tempMinC: u.tempMinC, tempMaxC: u.tempMaxC, humidityMin: u.humidityMin, humidityMax: u.humidityMax,
});
exports.unitClimate = unitClimate;
const unitStatus = (u, now = Date.now()) => (0, warehouse_policy_1.climateStatus)((0, exports.unitClimate)(u), { tempC: u.currentTempC, humidity: u.currentHumidity, at: u.readingAt }, now);
exports.unitStatus = unitStatus;
function shapeItem(r, viewer, now = Date.now()) {
    const target = r.unit ? (0, exports.unitClimate)(r.unit) : warehouse_policy_1.DEFAULT_CLIMATE[r.storageType];
    const available = r.weightKg.sub(r.reservedKg);
    const base = {
        id: r.id,
        code: r.code,
        name: r.name,
        category: r.category,
        description: r.description,
        photoUrl: r.photoUrl,
        storageType: r.storageType,
        zone: r.zone,
        status: r.status,
        weightKg: r.weightKg,
        availableKg: available,
        pricePerKg: r.pricePerKg,
        grade: r.grade,
        sizeClass: r.sizeClass,
        packagingType: r.packagingType,
        packageWeightKg: r.packageWeightKg,
        expiresAt: r.expiresAt,
        receivedAt: r.receivedAt,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        climate: {
            target,
            unit: r.unit
                ? {
                    name: r.unit.name,
                    type: r.unit.type,
                    tempC: r.unit.currentTempC,
                    humidity: r.unit.currentHumidity,
                    readingAt: r.unit.readingAt,
                    status: (0, exports.unitStatus)(r.unit, now),
                }
                : null,
        },
        farmer: viewer === 'ops'
            ? { id: r.farmer.id, farmName: r.farmer.farmName, fullName: r.farmer.user.fullName, phone: r.farmer.user.phone, region: r.farmer.region, district: r.farmer.district }
            : { farmName: r.farmer.farmName, region: r.farmer.region },
    };
    if (viewer === 'market') {
        const { weightKg: _w, ...rest } = base;
        return rest;
    }
    return {
        ...base,
        declaredWeightKg: r.declaredWeightKg,
        receivedWeightKg: r.receivedWeightKg,
        reservedKg: r.reservedKg,
        rejectedKg: r.rejectedKg,
        inspectionNotes: r.inspectionNotes,
        inspectedAt: r.inspectedAt,
        ...(viewer === 'ops' ? { rfidTag: r.rfidTag, unitId: r.unitId } : {}),
    };
}
//# sourceMappingURL=warehouse.view.js.map