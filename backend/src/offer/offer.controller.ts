import { Body, Controller, Get, HttpCode, Ip, Post, Headers, UseGuards, BadRequestException } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ThrottleProfile } from '../security/throttle-profile';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OfferService } from './offer.service';
import { CURRENT_OFFER_VERSION, OFFER_EFFECTIVE_FROM, OfferContext } from './offer';

export class AcceptOfferDto {
  /** Foydalanuvchi ko'rgan versiya: joriy versiyaga teng bo'lishi shart (eski matn aksepti qabul qilinmaydi) */
  @IsString() @MaxLength(40) version: string;
  @IsBoolean() accept: boolean;
  @IsOptional() @IsIn(['LOGIN', 'RE_ACCEPT', 'ACTION']) context?: Exclude<OfferContext, 'REGISTER'>;
}

@Controller('offer')
export class OfferController {
  constructor(private readonly offers: OfferService) {}

  /** Joriy offerta versiyasi (ochiq) */
  @Get('current')
  current() { return { version: CURRENT_OFFER_VERSION, effectiveFrom: OFFER_EFFECTIVE_FROM }; }

  /** Foydalanuvchining aksept holati */
  @UseGuards(JwtAuthGuard)
  @Get('status')
  status(@CurrentUser() user: { id: string }) { return this.offers.status(user.id); }

  /** Joriy versiyani qabul qilish (yangi versiya chiqqanda qayta aksept ham shu orqali). IP va vaqt qayd etiladi. */
  @UseGuards(JwtAuthGuard)
  @ThrottleProfile('pwchange') // foydalanuvchi bo'yicha 15 daqiqada cheklangan (aksept tarixi jadvalini to'ldirib yuborishdan himoya)
  @Post('accept')
  @HttpCode(200)
  accept(@CurrentUser() user: { id: string }, @Body() dto: AcceptOfferDto, @Ip() ip: string, @Headers('user-agent') ua?: string) {
    if (!dto.accept) throw new BadRequestException("Ommaviy offertani qabul qilish tasdiqlanmadi");
    return this.offers.accept(user.id, dto.version, dto.context ?? 'RE_ACCEPT', ip, ua);
  }
}
