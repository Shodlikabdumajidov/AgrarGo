"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.moneyTx = moneyTx;
const client_1 = require("@prisma/client");
const MAX_ATTEMPTS = 3;
const retryable = (e) => e instanceof client_1.Prisma.PrismaClientKnownRequestError && (e.code === 'P2034' || /could not serialize|deadlock detected|40001|40P01|write conflict/i.test(`${e.message} ${JSON.stringify(e.meta ?? {})}`));
async function moneyTx(prisma, fn, opts = {}) {
    for (let attempt = 1;; attempt++) {
        try {
            return await prisma.$transaction(fn, {
                maxWait: 10_000, timeout: 30_000,
                ...(opts.serializable && { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable }),
            });
        }
        catch (e) {
            if (!retryable(e) || attempt >= MAX_ATTEMPTS)
                throw e;
            await new Promise((r) => setTimeout(r, 40 * attempt + Math.floor(Math.random() * 40)));
        }
    }
}
//# sourceMappingURL=money-tx.js.map