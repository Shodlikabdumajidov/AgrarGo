"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.addStock = addStock;
exports.reserveStock = reserveStock;
exports.releaseReserve = releaseReserve;
exports.dispatchStock = dispatchStock;
exports.returnStock = returnStock;
exports.adjustStock = adjustStock;
exports.writeOffReserved = writeOffReserved;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const D = (v) => new client_1.Prisma.Decimal(v);
async function log(tx, stockId, type, qty, ref, note) {
    await tx.hubStockMovement.create({ data: { stockId, type, quantityKg: D(qty), refType: ref?.type ?? null, refId: ref?.id ?? null, note: note ?? null } });
}
async function addStock(tx, hubId, productId, qty, ref, note) {
    const rows = await tx.$queryRaw `
    INSERT INTO "HubStock" (id, "hubId", "productId", "weightKg", "reservedKg", "createdAt", "updatedAt")
    VALUES (gen_random_uuid()::text, ${hubId}, ${productId}, ${D(qty)}, 0, now(), now())
    ON CONFLICT ("hubId", "productId") DO UPDATE SET "weightKg" = "HubStock"."weightKg" + ${D(qty)}, "updatedAt" = now()
    RETURNING id`;
    await log(tx, rows[0].id, client_1.HubMovementType.INTAKE, qty, ref, note);
    return rows[0].id;
}
async function reserveStock(tx, hubId, productId, qty, orderId) {
    const rows = await tx.$queryRaw `
    UPDATE "HubStock" SET "reservedKg" = "reservedKg" + ${D(qty)}, "updatedAt" = now()
    WHERE "hubId" = ${hubId} AND "productId" = ${productId} AND "weightKg" - "reservedKg" >= ${D(qty)}
    RETURNING id`;
    if (!rows.length)
        throw new common_1.ConflictException("Hub omborida buyurtma uchun yetarli qoldiq yo'q. Miqdorni kamaytiring yoki keyinroq urinib ko'ring");
    await log(tx, rows[0].id, client_1.HubMovementType.RESERVE, qty, { type: 'LOCAL_ORDER', id: orderId });
}
async function releaseReserve(tx, hubId, productId, qty, orderId, note) {
    const rows = await tx.$queryRaw `
    UPDATE "HubStock" SET "reservedKg" = "reservedKg" - ${D(qty)}, "updatedAt" = now()
    WHERE "hubId" = ${hubId} AND "productId" = ${productId} AND "reservedKg" >= ${D(qty)} RETURNING id`;
    if (!rows.length)
        throw new common_1.ConflictException('Hub qoldig\'i va zaxirasi mos kelmaydi. Administratorga murojaat qiling');
    await log(tx, rows[0].id, client_1.HubMovementType.RELEASE, qty, { type: 'LOCAL_ORDER', id: orderId }, note);
}
async function dispatchStock(tx, hubId, productId, qty, orderId) {
    const rows = await tx.$queryRaw `
    UPDATE "HubStock" SET "weightKg" = "weightKg" - ${D(qty)}, "reservedKg" = "reservedKg" - ${D(qty)}, "updatedAt" = now()
    WHERE "hubId" = ${hubId} AND "productId" = ${productId} AND "reservedKg" >= ${D(qty)} AND "weightKg" >= ${D(qty)} RETURNING id`;
    if (!rows.length)
        throw new common_1.ConflictException('Hub qoldig\'i va zaxirasi mos kelmaydi. Administratorga murojaat qiling');
    await log(tx, rows[0].id, client_1.HubMovementType.DISPATCH, qty, { type: 'LOCAL_ORDER', id: orderId });
}
async function returnStock(tx, hubId, productId, qty, orderId, note) {
    const rows = await tx.$queryRaw `
    UPDATE "HubStock" SET "weightKg" = "weightKg" + ${D(qty)}, "updatedAt" = now()
    WHERE "hubId" = ${hubId} AND "productId" = ${productId} RETURNING id`;
    if (!rows.length)
        throw new common_1.ConflictException('Hub qoldig\'i topilmadi');
    await log(tx, rows[0].id, client_1.HubMovementType.RETURN, qty, { type: 'LOCAL_ORDER', id: orderId }, note);
}
async function adjustStock(tx, stockId, deltaKg, note) {
    const delta = D(deltaKg);
    const rows = await tx.$queryRaw `
    UPDATE "HubStock" SET "weightKg" = "weightKg" + ${delta}, "updatedAt" = now()
    WHERE id = ${stockId} AND "weightKg" + ${delta} >= "reservedKg" RETURNING id`;
    if (!rows.length)
        throw new common_1.ConflictException("Qoldiq zaxiralangan miqdordan kam bo'lib qolmasligi kerak");
    await log(tx, stockId, client_1.HubMovementType.ADJUST, delta, undefined, note);
}
async function writeOffReserved(tx, hubId, productId, qty, orderId, note) {
    const rows = await tx.$queryRaw `
    UPDATE "HubStock" SET "weightKg" = "weightKg" - ${D(qty)}, "reservedKg" = "reservedKg" - ${D(qty)}, "updatedAt" = now()
    WHERE "hubId" = ${hubId} AND "productId" = ${productId} AND "reservedKg" >= ${D(qty)} AND "weightKg" >= ${D(qty)} RETURNING id`;
    if (!rows.length)
        throw new common_1.ConflictException("Hub qoldig'i va zaxirasi mos kelmaydi. Administratorga murojaat qiling");
    await log(tx, rows[0].id, client_1.HubMovementType.ADJUST, D(qty).neg(), { type: 'LOCAL_ORDER_DAMAGE', id: orderId }, note);
}
//# sourceMappingURL=hub-stock.js.map