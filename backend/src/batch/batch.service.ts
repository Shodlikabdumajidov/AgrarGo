import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BatchStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const view = (b: { id: string; route: string; productCategory: string; collectionDate: Date; targetTons: Prisma.Decimal; collectedTons: Prisma.Decimal; status: BatchStatus; _count?: { participations: number } }) => ({
  id: b.id, route: b.route, productCategory: b.productCategory, collectionDate: b.collectionDate,
  targetTons: b.targetTons.toNumber(), collectedTons: b.collectedTons.toNumber(), remainingTons: Math.max(0, b.targetTons.sub(b.collectedTons).toNumber()),
  percent: b.targetTons.gt(0) ? Math.min(100, Math.round(b.collectedTons.div(b.targetTons).mul(100).toNumber())) : 0,
  status: b.status, farmers: b._count?.participations ?? 0,
});

/** «Shu hafta yuk yig'ilyapti»: partiyalar ro'yxati va fermerning partiyaga qo'shilishi (collectedTons avtomatik oshadi) */
@Injectable()
export class BatchService {
  constructor(private readonly prisma: PrismaService) {}

  async listActive() {
    const rows = await this.prisma.shipmentBatch.findMany({
      where: { status: { in: [BatchStatus.OPEN, BatchStatus.FULL, BatchStatus.IN_TRANSIT] }, collectionDate: { gte: new Date(Date.now() - 24 * 3_600_000) } },
      orderBy: { collectionDate: 'asc' }, take: 20, include: { _count: { select: { participations: true } } },
    });
    return rows.map(view);
  }

  /** Fermer hajmini (tonna) biriktiradi. Bir fermer qayta qo'shilsa hajmi yangilanadi (ustiga qo'shilmaydi). Parallel so'rovlarda ham maqsaddan oshmaydi (qator qulfi). */
  async join(farmerId: string, batchId: string, tons: number, productId?: string) {
    if (!(tons > 0) || tons > 1000) throw new BadRequestException("Hajm 0 dan katta (tonna) bo'lishi kerak");
    if (productId) {
      const own = await this.prisma.product.findFirst({ where: { id: productId, farmerId }, select: { id: true } });
      if (!own) throw new NotFoundException("E'lon topilmadi");
    }
    const t = new Prisma.Decimal(tons);
    const out = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ShipmentBatch" WHERE id = ${batchId} FOR UPDATE`;
      const b = await tx.shipmentBatch.findUnique({ where: { id: batchId } });
      if (!b) throw new NotFoundException('Partiya topilmadi');
      if (b.status !== BatchStatus.OPEN) throw new ConflictException(b.status === BatchStatus.FULL ? "Partiya to'lgan" : "Partiya yig'ishga yopilgan");
      // Bitta fermer bitta partiyada bitta yozuv: qayta qo'shilsa hajmi ALMASHTIRILADI (ikki marta qo'shilmaydi), yig'ilgan hajm farqqa o'zgaradi
      const mine = await tx.batchParticipation.findUnique({ where: { batchId_farmerId: { batchId, farmerId } } });
      const delta = t.sub(mine?.tons ?? new Prisma.Decimal(0));
      const left = b.targetTons.sub(b.collectedTons);
      if (delta.gt(left)) throw new ConflictException(`Partiyada faqat ${left.toNumber()} t joy qoldi`);
      await tx.batchParticipation.upsert({
        where: { batchId_farmerId: { batchId, farmerId } },
        create: { batchId, farmerId, tons: t, productId: productId ?? null },
        update: { tons: t, ...(productId && { productId }) },
      });
      const collected = b.collectedTons.add(delta);
      return tx.shipmentBatch.update({
        where: { id: batchId }, data: { collectedTons: collected, status: collected.gte(b.targetTons) ? BatchStatus.FULL : BatchStatus.OPEN },
        include: { _count: { select: { participations: true } } },
      });
    });
    return view(out);
  }

  async create(dto: { route: string; productCategory: string; collectionDate: Date; targetTons: number }) {
    const b = await this.prisma.shipmentBatch.create({ data: { route: dto.route.trim(), productCategory: dto.productCategory.trim(), collectionDate: dto.collectionDate, targetTons: new Prisma.Decimal(dto.targetTons) } });
    return view(b);
  }

  async setStatus(id: string, status: BatchStatus) {
    const b = await this.prisma.shipmentBatch.update({ where: { id }, data: { status }, include: { _count: { select: { participations: true } } } }).catch(() => null);
    if (!b) throw new NotFoundException('Partiya topilmadi');
    return view(b);
  }
}
