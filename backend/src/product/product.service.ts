import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import { join } from 'path';
import { UPLOADS_DIR, detectImageExt } from '../profile/profile.service';
import { BookingStatus, CreatedByType, OfferStatus, PackagingKind } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../telegram/notification.service';
import { PreHarvestError, preHarvestData } from '../pre-harvest/pre-harvest';
import { MetrologyError, genPassportCode, metrologyData, passportView } from './metrology';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQuery } from './dto/list-products.query';
import { UpdateProductDto } from './dto/update-product.dto';

export const PRODUCT_PHOTO_DIR = join(UPLOADS_DIR, 'products');
export const MAX_PRODUCT_PHOTO_BYTES = 4 * 1024 * 1024;
export const MAX_PRODUCT_PHOTOS = 5;
const PHOTO_URL_PREFIX = '/uploads/products/';

@Injectable()
export class ProductService {
  constructor(private readonly prisma: PrismaService, private readonly notify: NotificationService) {}

  /**
   * E'lon yaratish. managedFarmerId yuborilsa — Hududiy Agent rejimi: faqat tasdiqlangan agent (403) va faqat o'z dehqoni (begona — 404).
   * E'lon agentning o'z fermer profili ostida joylanadi (yuk ortish, PIN, escrow oqimi o'zgarmaydi); haqiqiy ega va komissiya ulushi yoziladi.
   */
  async create(farmerId: string, dto: CreateProductDto, userId?: string) {
    const p = await this.createRow(farmerId, dto, userId);
    this.notify.productPosted(p.id); // tasdiq xabari: xato bo'lsa e'lon yaratilishiga ta'sir qilmaydi
    return p;
  }

  private async createRow(farmerId: string, dto: CreateProductDto, userId?: string, createdBy?: { type: CreatedByType; userId: string }) {
    const { managedFarmerId, ...rest } = dto;
    const by = { createdByType: createdBy?.type ?? CreatedByType.FARMER, createdByUserId: createdBy?.userId ?? userId ?? null };
    if (!managedFarmerId) return this.prisma.product.create({ data: { ...this.toData(rest), farmerId, ...by, ...(await this.passportFor(rest)) } });
    const agent = userId ? await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, isVerifiedAgent: true, isActive: true, agentCommissionRate: true } }) : null;
    if (!agent || !agent.isActive || !agent.isVerifiedAgent) throw new ForbiddenException("Dehqon nomidan e'lon joylash faqat tasdiqlangan hududiy agentlarga ruxsat etiladi");
    const mf = await this.prisma.managedFarmer.findFirst({ where: { id: managedFarmerId, agentId: agent.id }, select: { id: true } });
    if (!mf) throw new NotFoundException('Dehqon topilmadi');
    return this.prisma.product.create({
      data: { ...this.toData(rest), farmerId, ...by, createdByAgentId: agent.id, managedFarmerId: mf.id, agentCommissionRate: agent.agentCommissionRate, ...(await this.passportFor(rest)) },
      include: { managedFarmer: { select: { id: true, fullName: true, village: true } } },
    });
  }

  /** QR-pasport kodi faqat standart yashik (STANDARD_CRATE) uchun yaratiladi */
  private async passportFor(d: { packagingKind?: PackagingKind | null; priceStdCratePerKg?: number | null }) {
    return d.packagingKind === PackagingKind.STANDARD_CRATE || d.priceStdCratePerKg ? { passportCode: await this.newPassportCode() } : {};
  }

  /** Operator (admin) fermer nomidan e'lon yaratadi: createdByType=OPERATOR (operator samaradorligi statistikasi uchun) */
  async createByOperator(operatorUserId: string, farmerPhone: string, dto: CreateProductDto) {
    const farmer = await this.prisma.farmer.findFirst({ where: { user: { phone: farmerPhone, isActive: true } }, select: { id: true } });
    if (!farmer) throw new NotFoundException('Bu telefon raqamli fermer topilmadi');
    const p = await this.createRow(farmer.id, { ...dto, managedFarmerId: undefined }, undefined, { type: CreatedByType.OPERATOR, userId: operatorUserId });
    this.notify.productPosted(p.id);
    return p;
  }

  async findAllByFarmer(farmerId: string, query: ListProductsQuery) {
    const rows = await this.prisma.product.findMany({
      where: { farmerId, ...(query.status && { status: query.status }) },
      orderBy: { createdAt: 'desc' },
      include: { managedFarmer: { select: { id: true, fullName: true, village: true } } },
    });
    // Qiziqish o'lchovi: ko'rishlar emas, TAKLIFLAR (ochiq narx takliflari soni va eng yuqori narx)
    const agg = rows.length ? await this.prisma.priceOffer.groupBy({
      by: ['productId'], where: { productId: { in: rows.map((r) => r.id) }, status: { in: [OfferStatus.PENDING, OfferStatus.COUNTERED] } }, _count: true, _max: { pricePerKg: true },
    }) : [];
    const m = new Map(agg.map((a) => [a.productId, a]));
    return rows.map((r) => ({ ...r, offerCount: m.get(r.id)?._count ?? 0, topOfferPricePerKg: m.get(r.id)?._max.pricePerKg ?? null }));
  }

  async findOneByFarmer(farmerId: string, id: string) {
    // Boshqa fermerning e'loni ham 404 qaytaradi (mavjudligini oshkor qilmaslik uchun)
    const product = await this.prisma.product.findFirst({ where: { id, farmerId } });
    if (!product) throw new NotFoundException("E'lon topilmadi");
    return product;
  }

  async update(farmerId: string, id: string, dto: UpdateProductDto) {
    const cur = await this.findOneByFarmer(farmerId, id);
    // Qadoq maydonlaridan biri o'zgarsa Netto mavjud qiymatlar bilan birga qayta hisoblanadi
    const pk = dto.packagingType !== undefined || dto.crateCount !== undefined || dto.grossWeightKg !== undefined;
    const merged = pk ? { ...dto, packagingType: dto.packagingType ?? cur.packagingType ?? undefined, crateCount: dto.crateCount ?? cur.crateCount ?? undefined, grossWeightKg: dto.grossWeightKg ?? (cur.grossWeightKg ? Number(cur.grossWeightKg) : undefined) } : dto;
    const withPrice = merged.isPreHarvest && merged.pricePerKg === undefined ? { ...merged, pricePerKg: Number(cur.pricePerKg) } : merged;
    // Birlik (yashik/qop) yuborilmasa yoki null bo'lsa — eski birlik ma'lumoti tozalanadi (miqdor/narx o'zgargach eskirgan bo'lib qolmasin)
    const unitClear = dto.saleUnit === undefined && (dto.quantityKg !== undefined || dto.pricePerKg !== undefined) || dto.saleUnit === null;
    const clearUnit = unitClear && cur.saleUnit !== null ? { saleUnit: null, unitWeightKg: null, unitPrice: null } : {};
    return this.prisma.product.update({ where: { id }, data: { ...this.toData(withPrice), ...clearUnit, ...(cur.passportCode ? {} : await this.passportFor({ packagingKind: dto.packagingKind ?? cur.packagingKind, priceStdCratePerKg: dto.priceStdCratePerKg ?? (cur.priceStdCratePerKg ? Number(cur.priceStdCratePerKg) : null) })) } });
  }

  async remove(farmerId: string, id: string) {
    await this.findOneByFarmer(farmerId, id);
    // To'lov tarixi (moliyaviy yozuv) hech qachon e'lon bilan birga o'chirilmaydi
    const photos = (await this.findOneByFarmer(farmerId, id)).photos;
    const blocking = await this.prisma.booking.count({
      where: {
        productId: id,
        OR: [{ status: { in: [BookingStatus.PENDING, BookingStatus.APPROVED] } }, { payment: { isNot: null } }],
      },
    });
    if (blocking > 0) {
      throw new ConflictException("Bu e'londa faol bronlar yoki to'lov tarixi bor. Uni o'chirmasdan arxivlang");
    }
    // To'lovsiz tugallangan (rad etilgan/bekor qilingan) bronlar tarixi e'lon bilan birga o'chiriladi
    await this.prisma.$transaction([
      this.prisma.booking.deleteMany({ where: { productId: id } }),
      this.prisma.product.delete({ where: { id } }),
    ]);
    await Promise.all(photos.map((u) => this.removeFile(u)));
    return { deleted: true };
  }

  /** E'longa rasm qo'shish (1-5 ta; JPG/PNG/WEBP, magic-bytes tekshiruvi) */
  async addPhoto(farmerId: string, id: string, file: Express.Multer.File | undefined) {
    const cur = await this.findOneByFarmer(farmerId, id);
    if (!file) throw new BadRequestException('Rasm faylini yuboring (file maydoni)');
    if (cur.photos.length >= MAX_PRODUCT_PHOTOS) throw new BadRequestException(`Ko'pi bilan ${MAX_PRODUCT_PHOTOS} ta rasm yuklash mumkin`);
    const ext = detectImageExt(file.buffer);
    if (!ext) throw new BadRequestException('Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
    await fs.mkdir(PRODUCT_PHOTO_DIR, { recursive: true });
    const name = `${randomBytes(12).toString('hex')}.${ext}`;
    await fs.writeFile(join(PRODUCT_PHOTO_DIR, name), file.buffer);
    return this.prisma.product.update({ where: { id }, data: { photos: { push: `${PHOTO_URL_PREFIX}${name}` } } });
  }

  async removePhoto(farmerId: string, id: string, index: number) {
    const cur = await this.findOneByFarmer(farmerId, id);
    const url = cur.photos[index];
    if (!url) throw new NotFoundException('Rasm topilmadi');
    const row = await this.prisma.product.update({ where: { id }, data: { photos: cur.photos.filter((_, i) => i !== index) } });
    await this.removeFile(url);
    return row;
  }

  private async removeFile(url: string) {
    if (!url.startsWith(PHOTO_URL_PREFIX)) return;
    await fs.unlink(join(PRODUCT_PHOTO_DIR, url.slice(PHOTO_URL_PREFIX.length).replace(/[\\/]/g, ''))).catch(() => undefined);
  }

  // Prisma DateTime uchun "YYYY-MM-DD" ni Date'ga o'giramiz
  // PUT'da harvestDate: null yuborilsa sana tozalanadi
  private toData<T extends { harvestDate?: string | null }>(dto: T) {
    const { harvestDate, isPreHarvest, expectedHarvestDate, advancePercent, weightUnit, caliberUnit, scaleCertNumber, qualityGrade, caliberMm, defectPercent, recommendedTempC, packagingType, crateCount, grossWeightKg, ...rest } = dto as any;
    this.checkSaleUnit(rest);
    const metro = this.metro({ weightUnit, caliberUnit, scaleCertNumber, qualityGrade, caliberMm, defectPercent, recommendedTempC, packagingType, crateCount, grossWeightKg, quantityKg: (rest as any).quantityKg });
    const base = { ...rest, ...metro, ...this.preHarvest({ isPreHarvest, expectedHarvestDate, advancePercent, pricePerKg: (rest as any).pricePerKg }) };
    if (harvestDate === null) return { ...base, harvestDate: null };
    return harvestDate ? { ...base, harvestDate: new Date(harvestDate) } : base;
  }

  /** Yashik/qop kiritilsa: og'irlik va narx kg hisobiga mos bo'lishi shart (kartochkadagi narx haqiqiy to'lovdan farq qilmasin) */
  private checkSaleUnit(d: { saleUnit?: string | null; unitWeightKg?: number; unitPrice?: number; pricePerKg?: number }) {
    if (!d.saleUnit) return;
    if (!d.unitWeightKg || !d.unitPrice) throw new BadRequestException("Yashik/qop uchun 1 birlik og'irligi va narxini kiriting");
    if (d.pricePerKg !== undefined && Math.abs(d.unitPrice / d.unitWeightKg - d.pricePerKg) > Math.max(0.05, d.pricePerKg * 0.002)) {
      throw new BadRequestException("Birlik narxi va 1 kg narxi mos kelmayapti");
    }
  }

  /** Pre-Harvest validatsiyasi (10-30% avans, sana) va narxni qotirish — xato 400 */
  private preHarvest(i: Parameters<typeof preHarvestData>[0]) {
    if (i.isPreHarvest === undefined) return {}; // PUT'da yuborilmasa mavjud qiymatlar o'zgarmaydi
    try { return preHarvestData(i); } catch (e) { if (e instanceof PreHarvestError) throw new BadRequestException(e.message); throw e; }
  }

  /** Metrologiya xatolari (nostandart birlik, tara > brutto va h.k.) — 400 */
  private metro(m: Parameters<typeof metrologyData>[0]) {
    try { return metrologyData(m); } catch (e) { if (e instanceof MetrologyError) throw new BadRequestException(e.message); throw e; }
  }

  /** Unikal GS1 uslubidagi pasport kodi (AGR-STD-YYYY-XXXX) */
  async newPassportCode(): Promise<string> {
    for (let i = 0; i < 12; i++) {
      const code = genPassportCode();
      const [p, b] = await Promise.all([this.prisma.product.findUnique({ where: { passportCode: code }, select: { id: true } }), this.prisma.booking.findUnique({ where: { passportCode: code }, select: { id: true } })]);
      if (!p && !b) return code;
    }
    throw new ConflictException('Pasport kodi yaratilmadi, qayta urinib ko\'ring');
  }

  /** Egasi uchun Raqamli Yuk Yorlig'i (QR-pasport); eski e'londa kod bo'lmasa shu zahoti yaratiladi */
  async passport(farmerId: string, id: string) {
    let p = await this.findOneByFarmer(farmerId, id);
    if (!p.passportCode) {
      const std = await this.passportFor({ packagingKind: p.packagingKind, priceStdCratePerKg: p.priceStdCratePerKg ? Number(p.priceStdCratePerKg) : null });
      if (!std.passportCode) throw new ConflictException("QR-pasport faqat standart yashikdagi e'lonlar uchun beriladi");
      p = await this.prisma.product.update({ where: { id }, data: std });
    }
    return passportView({ ...p, ownerId: p.createdByAgentId ?? p.farmerId, viaAgent: !!p.createdByAgentId } as any);
  }
}
