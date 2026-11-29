"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.restoreStock = restoreStock;
const client_1 = require("@prisma/client");
async function restoreStock(tx, productId, quantityKg) {
    await tx.product.update({ where: { id: productId }, data: { quantityKg: { increment: quantityKg } } });
    await tx.product.updateMany({
        where: { id: productId, status: client_1.ProductStatus.BOOKED },
        data: { status: client_1.ProductStatus.ACTIVE },
    });
}
//# sourceMappingURL=stock.js.map