import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CURRENT_OFFER_VERSION, OfferContext, hasAcceptedCurrentOffer, offerAcceptData } from './offer';

@Injectable()
export class OfferService {
  constructor(private readonly prisma: PrismaService) {}

  async status(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { offerAccepted: true, offerVersion: true, offerAcceptedAt: true } });
    return { currentVersion: CURRENT_OFFER_VERSION, accepted: u.offerAccepted, acceptedVersion: u.offerVersion, acceptedAt: u.offerAcceptedAt, required: !hasAcceptedCurrentOffer(u) };
  }

  async accept(userId: string, version: string, context: OfferContext, ip?: string, userAgent?: string) {
    if (version !== CURRENT_OFFER_VERSION) {
      throw new ConflictException({ statusCode: 409, code: 'OFFER_VERSION_STALE', currentVersion: CURRENT_OFFER_VERSION, message: "Offerta yangilangan: joriy versiyani ko'rib chiqing va qayta tasdiqlang" });
    }
    const data = offerAcceptData(ip);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data }),
      this.prisma.offerAcceptance.create({ data: { userId, version: CURRENT_OFFER_VERSION, context, ip: data.offerAcceptedIp, userAgent: userAgent?.slice(0, 300), acceptedAt: data.offerAcceptedAt } }),
    ]);
    return { accepted: true, version: CURRENT_OFFER_VERSION, acceptedAt: data.offerAcceptedAt };
  }
}
