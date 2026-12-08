import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { CURRENT_OFFER_VERSION, hasAcceptedCurrentOffer } from './offer';

/**
 * Birinchi e'lon / bitim / to'lovdan oldin Ommaviy offerta (joriy versiya) qabul qilinganini tekshiradi.
 * JwtAuthGuard'dan KEYIN ishlaydi. 403 + `code: OFFER_REQUIRED` — interfeys offerta oynasini ochadi.
 * Xodimlar (ADMIN/DISPATCHER) uchun talab qilinmaydi.
 */
@Injectable()
export class OfferAcceptedGuard implements CanActivate {
  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.env.OFFER_ENFORCE) return true;
    const user = context.switchToHttp().getRequest().user;
    if (!user || user.role === 'ADMIN' || user.role === 'DISPATCHER') return true;
    if (hasAcceptedCurrentOffer(user)) return true;
    throw new ForbiddenException({
      statusCode: 403, code: 'OFFER_REQUIRED', offerVersion: CURRENT_OFFER_VERSION, error: 'Forbidden',
      message: "Davom etish uchun Ommaviy offertaning joriy versiyasini qabul qiling",
    });
  }
}
