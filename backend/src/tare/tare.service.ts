import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role, TareStatus, TareType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PAYMENT_PROVIDER, PaymentProvider } from '../payment/provider/payment-provider';
import { TARE_CATALOG, TareError, tareQuote, tareSettlement } from './tare';
import { CreateTareRentalDto } from './tare.dto';

type U = { id: string; role: Role };
const INCLUDE = {
  renter: { select: { id: true, fullName: true, role: true } },
  provider: { select: { id: true, fullName: true, role: true } },
} satisfies Prisma.TareRentalInclude;

@Injectable()
export class TareService {
  constructor(private readonly prisma: PrismaService, @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider) {}

  catalog() {
    return Object.entries(TARE_CATALOG).map(([type, c]) => ({ type, ...c }));
  }

  quote(type: string, quantity: number, days: number) {
    try {
      const q = tareQuote(type, quantity, days);
      return { dailyRent: q.dailyRent.toFixed(2), totalRentFee: q.totalRentFee.toFixed(2), depositAmount: q.depositAmount.toFixed(2), totalDue: q.totalRentFee.add(q.depositAmount).toFixed(2) };
    } catch (e) { if (e instanceof TareError) throw new BadRequestException(e.message); throw e; }
  }

  /** Tara beruvchilar: ombor dispetcheri, agro-do'kon, tasdiqlangan hududiy agent */
  providers() {
    return this.prisma.user.findMany({
      where: { isActive: true, OR: [{ role: Role.DISPATCHER }, { role: Role.AGRO_SUPPLIER }, { isVerifiedAgent: true }] },
      select: { id: true, fullName: true, role: true, isVerifiedAgent: true, agentRegion: true },
      orderBy: { fullName: 'asc' },
      take: 200,
    });
  }

  async create(user: U, dto: CreateTareRentalDto) {
    if (user.role !== Role.FARMER) throw new ForbiddenException('Tarani faqat fermer yoki hududiy agent ijaraga oladi');
    const q = (() => { try { return tareQuote(dto.tareType, dto.quantity, dto.rentalDays); } catch (e) { if (e instanceof TareError) throw new BadRequestException(e.message); throw e; } })();
    const prov = await this.prisma.user.findFirst({ where: { id: dto.providerId, isActive: true, OR: [{ role: Role.DISPATCHER }, { role: Role.AGRO_SUPPLIER }, { isVerifiedAgent: true }] }, select: { id: true } });
    if (!prov) throw new BadRequestException('Tara beruvchi topilmadi');
    if (prov.id === user.id) throw new BadRequestException("O'zingizdan ijaraga ola olmaysiz");
    return this.prisma.tareRental.create({
      data: { renterId: user.id, providerId: prov.id, tareType: dto.tareType as TareType, quantity: dto.quantity, rentalDays: dto.rentalDays, totalRentFee: q.totalRentFee, depositAmount: q.depositAmount },
      include: INCLUDE,
    });
  }

  mine(user: U) {
    return this.prisma.tareRental.findMany({
      where: user.role === Role.ADMIN ? {} : { OR: [{ renterId: user.id }, { providerId: user.id }] },
      orderBy: { createdAt: 'desc' }, take: 200, include: INCLUDE,
    });
  }

  private async mustProvide(user: U, id: string) {
    const r = await this.prisma.tareRental.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('Ijara topilmadi');
    if (user.role !== Role.ADMIN && r.providerId !== user.id) throw new ForbiddenException('Bu ijara sizga tegishli emas');
    return r;
  }

  /** Tasdiqlash: depozit + ijara haqi ijarachidan yechiladi, depozit escrow'da kafolat sifatida muzlatiladi. */
  async approve(user: U, id: string) {
    const r = await this.mustProvide(user, id);
    const claimed = await this.prisma.tareRental.updateMany({ where: { id, status: TareStatus.REQUESTED }, data: { status: TareStatus.ACTIVE, approvedAt: new Date() } });
    if (claimed.count === 0) throw new ConflictException('Ijara holati o\'zgargan');
    try {
      const due = r.depositAmount.add(r.totalRentFee);
      const res = await this.provider.charge({ paymentId: `tare:${id}`, amount: due.toFixed(2), currency: 'UZS' });
      return this.prisma.tareRental.update({ where: { id }, data: { providerRef: res.ref }, include: INCLUDE });
    } catch (e) {
      await this.prisma.tareRental.update({ where: { id }, data: { status: TareStatus.REQUESTED, approvedAt: null } });
      throw new BadRequestException("Mablag' yechilmadi, qayta urinib ko'ring");
    }
  }

  /** Qaytarish: butun → depozit 100% ijarachiga; shikastlangan → depozit beruvchida qoladi. */
  async close(user: U, id: string, outcome: 'RETURNED' | 'DAMAGED') {
    const r = await this.mustProvide(user, id);
    return this.settle(r.id, outcome, null);
  }

  /** "Tara almashinuvi": yashiklar bozorda qoladi — market depozitni fermerga to'laydi (depozit fermerga 100% qaytadi). */
  async exchange(user: U, id: string) {
    if (user.role !== Role.MARKET) throw new ForbiddenException('Tara almashinuvini faqat market tasdiqlaydi');
    const r = await this.prisma.tareRental.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('Ijara topilmadi');
    return this.settle(id, 'RETURNED', user.id);
  }

  private async settle(id: string, outcome: 'RETURNED' | 'DAMAGED', marketId: string | null) {
    const claimed = await this.prisma.tareRental.updateMany({ where: { id, status: TareStatus.ACTIVE }, data: { status: outcome, closedAt: new Date(), exchangeMarketId: marketId } });
    if (claimed.count === 0) throw new ConflictException('Ijara faol emas (tasdiqlanmagan yoki allaqachon yopilgan)');
    const r = await this.prisma.tareRental.findUniqueOrThrow({ where: { id } });
    const s = tareSettlement(r.depositAmount, outcome);
    if (s.refund.gt(0)) await this.provider.refund({ paymentId: `tare:${id}`, amount: s.refund.toFixed(2), currency: 'UZS' });
    if (s.forfeit.gt(0)) await this.provider.payout({ paymentId: `tare:${id}`, amount: s.forfeit.toFixed(2), currency: 'UZS' });
    return this.prisma.tareRental.update({ where: { id }, data: { depositRefunded: s.refund, depositForfeited: s.forfeit }, include: INCLUDE });
  }
}
