import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'crypto';
import { Prisma, ProductStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MarketplaceQuery } from './dto/marketplace-query.dto';
import { PASSPORT_RE, passportView } from '../product/metrology';

const VIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

// Ochiq endpoint: faqat shu maydonlar tashqariga chiqadi (whitelist).
// Telefon, email, aniq manzil, koordinata va STIR bu yerga qo'shilmaydi.
const PUBLIC_PRODUCT_SELECT = {
  id: true,
  viewsCount: true,
  name: true,
  category: true,
  quantityKg: true,
  pricePerKg: true,
  harvestDate: true,
  isPreHarvest: true,
  expectedHarvestDate: true,
  advancePercent: true,
  lockedPricePerKg: true,
  description: true,
  photos: true,
  deliveryPayer: true,
  saleUnit: true, unitWeightKg: true, unitPrice: true,
  packagingKind: true, priceBagPerKg: true, priceCratePerKg: true, priceStdCratePerKg: true,
  createdAt: true,
  // Hududiy Agent orqali kiritilgan e'lon: ishonch nishoni uchun (telefon va to'lov rekvizitlari oshkor qilinmaydi)
  createdByAgentId: true,
  // Standartlashtirish va Metrologiya Pasporti (ochiq maydonlar)
  qualityGrade: true, caliberMm: true, defectPercent: true, recommendedTempC: true, packagingType: true, crateCount: true, grossWeightKg: true, netWeightKg: true,
  isMetrologicallyVerified: true, tolerancePercent: true, scaleCertNumber: true, passportCode: true,
  managedFarmer: { select: { fullName: true, village: true } },
  createdByAgent: { select: { fullName: true } },
  farmer: {
    select: {
      farmName: true,
      region: true,
      district: true,
      isVerified: true,
      user: { select: { fullName: true, penaltyPoints: true, isVerified: true } },
    },
  },
} satisfies Prisma.ProductSelect;

type PublicRow = Prisma.ProductGetPayload<{ select: typeof PUBLIC_PRODUCT_SELECT }>;

/** Ochiq ko'rinish: farmer ichki tuzilmasi tekislanadi, agent nishoni qo'shiladi */
function toPublicProduct({ farmer, createdByAgentId, createdByAgent, managedFarmer, ...product }: PublicRow) {
  return {
    ...product,
    agent: createdByAgentId && createdByAgent ? { fullName: createdByAgent.fullName, managedFarmer: managedFarmer ?? null } : null,
    farmer: {
      fullName: farmer.user.fullName,
      penaltyPoints: farmer.user.penaltyPoints,
      farmName: farmer.farmName,
      region: farmer.region,
      district: farmer.district,
      // KYC administrator tasdig'i User.isVerified da saqlanadi (Farmer.isVerified eski maydon): ikkalasidan biri bo'lsa tasdiqlangan
      isVerified: farmer.user.isVerified || farmer.isVerified,
    },
  };
}

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: MarketplaceQuery) {
    const { q, category, region, sort, page, limit, minPrice, maxPrice, minQty, maxQty } = query;
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) throw new BadRequestException("Minimal narx maksimal narxdan katta bo'lmasligi kerak");
    if (minQty !== undefined && maxQty !== undefined && minQty > maxQty) throw new BadRequestException("Minimal miqdor maksimal miqdordan katta bo'lmasligi kerak");

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      quantityKg: { gt: 0, ...(minQty !== undefined && { gte: minQty }), ...(maxQty !== undefined && { lte: maxQty }) },
      ...((minPrice !== undefined || maxPrice !== undefined) && { pricePerKg: { ...(minPrice !== undefined && { gte: minPrice }), ...(maxPrice !== undefined && { lte: maxPrice }) } }),
      ...(category && { category: { equals: category, mode: 'insensitive' } }),
      ...(region && { farmer: { region: { equals: region, mode: 'insensitive' } } }),
      ...(q && {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { category: { contains: q, mode: 'insensitive' } },
          { farmer: { farmName: { contains: q, mode: 'insensitive' } } },
          { farmer: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
        ],
      }),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput[] =
      sort === 'price_asc' ? [{ pricePerKg: 'asc' }, { id: 'asc' }]
      : sort === 'price_desc' ? [{ pricePerKg: 'desc' }, { id: 'asc' }]
      : [{ createdAt: 'desc' }, { id: 'asc' }]; // id: sahifalashda barqaror tartib

    const [total, rows, bounds] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: PUBLIC_PRODUCT_SELECT,
      }),
      // Slayder chegaralari: barcha faol e'lonlar bo'yicha (filtrlar o'zgarganda slayder "sakramasligi" uchun)
      this.prisma.product.aggregate({
        where: { status: ProductStatus.ACTIVE, quantityKg: { gt: 0 } },
        _min: { pricePerKg: true, quantityKg: true },
        _max: { pricePerKg: true, quantityKg: true },
      }),
    ]);

    const items = rows.map(toPublicProduct);

    return {
      items,
      meta: {
        page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)),
        ranges: {
          price: { min: bounds._min.pricePerKg, max: bounds._max.pricePerKg },
          quantity: { min: bounds._min.quantityKg, max: bounds._max.quantityKg },
        },
      },
    };
  }

  /** Ulashish havolasi (?lot=<id>): bitta faol e'lon, ro'yxat bilan bir xil ochiq maydonlar */
  async lot(id: string) {
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) throw new NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
    const row = await this.prisma.product.findFirst({ where: { id, status: ProductStatus.ACTIVE, quantityKg: { gt: 0 } }, select: PUBLIC_PRODUCT_SELECT });
    if (!row) throw new NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
    return toPublicProduct(row);
  }

  /**
   * E'lon ko'rildi (+1). Himoya: egasi sanalmaydi; bir ko'ruvchi (foydalanuvchi yoki IP+UA) bitta e'lonni 24 soatda 1 marta sanaydi.
   * Poyga holatida ham xavfsiz: yangi qator unikal kalit bilan, eskirgani shartli updateMany bilan yangilanadi (faqat bittasi "yutadi").
   */
  async recordView(id: string, viewer: { userId?: string | null; ip?: string; ua?: string }) {
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) throw new NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
    const p = await this.prisma.product.findFirst({ where: { id, status: ProductStatus.ACTIVE }, select: { id: true, viewsCount: true, farmer: { select: { userId: true } } } });
    if (!p) throw new NotFoundException("E'lon topilmadi yoki sotilib bo'lgan");
    if (viewer.userId && viewer.userId === p.farmer.userId) return { counted: false, viewsCount: p.viewsCount };
    const key = viewer.userId ? `u:${viewer.userId}` : `g:${createHash('sha256').update(`${viewer.ip ?? ''}|${viewer.ua ?? ''}`).digest('hex').slice(0, 32)}`;
    const cutoff = new Date(Date.now() - VIEW_WINDOW_MS);
    let counted = false;
    try {
      await this.prisma.productView.create({ data: { productId: id, viewerKey: key } });
      counted = true;
    } catch (e: any) {
      if (e?.code !== 'P2002') throw e;
      const r = await this.prisma.productView.updateMany({ where: { productId: id, viewerKey: key, lastViewedAt: { lt: cutoff } }, data: { lastViewedAt: new Date() } });
      counted = r.count === 1;
    }
    if (!counted) return { counted: false, viewsCount: p.viewsCount };
    const upd = await this.prisma.product.update({ where: { id }, data: { viewsCount: { increment: 1 } }, select: { viewsCount: true } });
    return { counted: true, viewsCount: upd.viewsCount };
  }

  /** Ochiq Raqamli Yuk Yorlig'i: e'lon yoki buyurtma pasport kodi (AGR-STD-YYYY-XXXX) bo'yicha; shaxsiy ma'lumotsiz */
  async passport(code: string) {
    const c = String(code ?? '').toUpperCase();
    if (!PASSPORT_RE.test(c)) throw new NotFoundException('Pasport topilmadi');
    let p = await this.prisma.product.findUnique({ where: { passportCode: c } });
    let order: { passportCode: string } | null = null;
    if (!p) {
      const b = await this.prisma.booking.findUnique({ where: { passportCode: c }, include: { product: true } });
      if (b) { p = b.product; order = { passportCode: c }; }
    }
    if (!p || p.status === 'FROZEN') throw new NotFoundException('Pasport topilmadi');
    return { ...passportView({ ...p, passportCode: c, ownerId: p.createdByAgentId ?? p.farmerId, viaAgent: !!p.createdByAgentId } as any), kind: order ? 'ORDER' : 'LISTING' };
  }
}
