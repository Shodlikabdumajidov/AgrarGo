"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
async function main() {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED_BATCHES !== '1')
        return console.log("Production'da o'tkazib yuborildi (ALLOW_SEED_BATCHES=1 bilan majburlash mumkin)");
    const prisma = new client_1.PrismaClient();
    try {
        if ((await prisma.shipmentBatch.count()) > 0)
            return console.log("Partiyalar allaqachon mavjud — o'zgartirilmadi");
        const day = 86_400_000;
        await prisma.shipmentBatch.createMany({ data: [
                { route: 'Samarqand → Toshkent', productCategory: 'Pomidor', collectionDate: new Date(Date.now() + 3 * day), targetTons: 10 },
                { route: 'Samarqand → Toshkent', productCategory: 'Kartoshka', collectionDate: new Date(Date.now() + 5 * day), targetTons: 20 },
            ] });
        console.log("2 ta namunaviy partiya qo'shildi");
    }
    finally {
        await prisma.$disconnect();
    }
}
main().catch((e) => { console.error(e); process.exit(1); });
//# sourceMappingURL=seed-batches.js.map