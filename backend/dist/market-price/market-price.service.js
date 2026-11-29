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
exports.MarketPriceService = exports.MAX_PRICE_IMAGE_BYTES = exports.PRICE_DIR = void 0;
exports.presentPrice = presentPrice;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const prisma_service_1 = require("../prisma/prisma.service");
const profile_service_1 = require("../profile/profile.service");
const market_names_1 = require("./market-names");
exports.PRICE_DIR = (0, path_1.join)(profile_service_1.UPLOADS_DIR, 'prices');
exports.MAX_PRICE_IMAGE_BYTES = 3 * 1024 * 1024;
function presentPrice(r) {
    const diff = r.priceToday - r.priceYesterday;
    const percent = r.priceYesterday > 0 ? Math.round((diff / r.priceYesterday) * 1000) / 10 : 0;
    return { ...r, diff, changePercent: percent, trend: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat' };
}
let MarketPriceService = class MarketPriceService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    markets() {
        return market_names_1.MARKET_GROUPS;
    }
    async list(query) {
        const q = (query.q ?? '').trim();
        const like = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null;
        const where = [
            like ? client_1.Prisma.sql `("marketName" ILIKE ${like} OR "productName" ILIKE ${like})` : client_1.Prisma.sql `TRUE`,
            query.market ? client_1.Prisma.sql `"marketName" = ${query.market}` : client_1.Prisma.sql `TRUE`,
        ];
        const rows = await this.prisma.$queryRaw(client_1.Prisma.sql `
      SELECT * FROM (
        SELECT DISTINCT ON ("marketName", lower("productName")) id, "marketName", "productName", "priceToday", "priceYesterday", image, "createdAt"
        FROM "MarketPrice" WHERE ${client_1.Prisma.join(where, ' AND ')}
        ORDER BY "marketName", lower("productName"), "createdAt" DESC
      ) t ORDER BY "createdAt" DESC LIMIT 300`);
        return rows.map(presentPrice);
    }
    async create(dto, file) {
        let image;
        if (file) {
            const ext = (0, profile_service_1.detectImageExt)(file.buffer);
            if (!ext)
                throw new common_1.BadRequestException("Rasm JPG, PNG yoki WEBP bo'lishi kerak");
            if (file.size > exports.MAX_PRICE_IMAGE_BYTES)
                throw new common_1.BadRequestException("Rasm 3 MB dan oshmasligi kerak");
            await fs_1.promises.mkdir(exports.PRICE_DIR, { recursive: true });
            const name = `${(0, crypto_1.randomBytes)(12).toString('hex')}.${ext}`;
            await fs_1.promises.writeFile((0, path_1.join)(exports.PRICE_DIR, name), file.buffer);
            image = `/uploads/prices/${name}`;
        }
        const row = await this.prisma.$transaction(async (tx) => {
            await tx.$executeRaw `SELECT pg_advisory_xact_lock(hashtext(${dto.marketName + '|' + dto.productName.toLowerCase()}))`;
            const last = await tx.marketPrice.findFirst({
                where: { marketName: dto.marketName, productName: { equals: dto.productName, mode: 'insensitive' } },
                orderBy: { createdAt: 'desc' },
            });
            return tx.marketPrice.create({
                data: {
                    marketName: dto.marketName,
                    productName: last?.productName ?? dto.productName,
                    priceToday: dto.priceToday,
                    priceYesterday: last ? last.priceToday : dto.priceToday,
                    image: image ?? last?.image ?? null,
                },
            });
        });
        return presentPrice(row);
    }
};
exports.MarketPriceService = MarketPriceService;
exports.MarketPriceService = MarketPriceService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MarketPriceService);
//# sourceMappingURL=market-price.service.js.map