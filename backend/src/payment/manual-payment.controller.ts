import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminRole, Role } from '@prisma/client';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { memoryStorage } from 'multer';
import { StaffAuditInterceptor } from '../admin/audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoles } from '../common/admin-roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { OfferAcceptedGuard } from '../offer/offer.guard';
import { ThrottleProfile } from '../security/throttle-profile';
import { MAX_PROOF_BYTES, ManualPaymentService } from './manual-payment.service';
import { PaymentUser } from './payment.service';

class PaidOutDto {
  @IsOptional() @IsString() @MaxLength(300)
  note?: string;
}

/** Chek orqali qo'lda kafolatli to'lov: xaridor (info + chek) va moliya administratori (taqsimot). */
@Controller('payments/manual')
@AdminRoles(AdminRole.FINANCE_ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(StaffAuditInterceptor)
export class ManualPaymentController {
  constructor(private readonly manual: ManualPaymentService) {}

  @Get('info/:bookingId')
  @Roles(Role.MARKET)
  info(@CurrentUser() user: PaymentUser, @Param('bookingId', ParseUUIDPipe) bookingId: string) {
    return this.manual.info(user, bookingId);
  }

  /** multipart/form-data: `receipt` (JPG/PNG/WEBP, 5 MB gacha). Fayl xotirada qoladi: diskka yozilmaydi, Telegram admin chatiga yuboriladi. */
  @Post(':bookingId/proof')
  @UseGuards(OfferAcceptedGuard)
  @HttpCode(200)
  @ThrottleProfile('upload')
  @Roles(Role.MARKET)
  @UseInterceptors(FileInterceptor('receipt', { storage: memoryStorage(), limits: { fileSize: MAX_PROOF_BYTES, files: 1 } }))
  proof(@CurrentUser() user: PaymentUser, @Param('bookingId', ParseUUIDPipe) bookingId: string, @UploadedFile() file?: Express.Multer.File) {
    return this.manual.submitProof(user, bookingId, file);
  }

  @Get('payouts')
  @Roles(Role.ADMIN)
  payouts(@Query('paid') paid?: string) {
    return this.manual.payouts(paid === 'true');
  }

  @Post('payouts/:paymentId/paid-out')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  paidOut(@CurrentUser() user: { id: string }, @Param('paymentId', ParseUUIDPipe) paymentId: string, @Body() dto: PaidOutDto) {
    return this.manual.markPaidOut(user.id, paymentId, dto.note);
  }
}
