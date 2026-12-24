import { BadRequestException, Body, Controller, Get, HttpCode, Param, Query, Res, ParseUUIDPipe, Post, UploadedFile, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { AnyFilesInterceptor, FileFieldsInterceptor, FileInterceptor } from '@nestjs/platform-express';
import { AdminRole, PaymentStage, Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { StaffAuditInterceptor } from '../admin/audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminRoles } from '../common/admin-roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { ThrottleProfile } from '../security/throttle-profile';
import { DealService, DealUser, MAX_RECEIPT_BYTES } from './deal.service';
import { LOADING_PHOTO_FIELDS } from './deal.rules';

const mem = { storage: memoryStorage(), limits: { fileSize: MAX_RECEIPT_BYTES, files: 5 } };

class StagedDto {
  @Type(() => Number) @IsInt() @Min(10) @Max(20)
  depositPercent!: number;
}
class LoadingDto {
  @Type(() => Number) @IsNumber() @Min(0.01)
  weightKg!: number;
}
class DisputeDto {
  @Type(() => Number) @IsNumber() @Min(0) @Max(100)
  spoilagePercent!: number;
  @IsOptional() @IsString() @MaxLength(500)
  note?: string;
}
class RejectDto {
  @IsOptional() @IsString() @MaxLength(300)
  reason?: string;
}
class ResolveDto {
  @IsIn(['FULL', 'PARTIAL'])
  kind!: 'FULL' | 'PARTIAL';
  @IsString() @MaxLength(500)
  note!: string;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01)
  refundAmount?: number;
}

class ManualRefundDoneDto {
  @IsString() @MinLength(3) @MaxLength(500)
  note!: string; // kim, qachon, qayerga qaytardi / chek havolasi
}

/** Bitim (Booking) oqimi: bosqichli to'lov, yuklash dalili, qabul va nizo. */
@Controller('deals')
@AdminRoles(AdminRole.FINANCE_ADMIN)
@UseGuards(JwtAuthGuard, RolesGuard)
@UseInterceptors(StaffAuditInterceptor)
export class DealController {
  constructor(private readonly deals: DealService) {}

  @Get('payments/pending')
  @Roles(Role.ADMIN)
  pending() { return this.deals.pendingPayments(); }

  /** Chekning o'z saqlovimizdagi nusxasi (administrator). kind=escrow — kafolatli to'lov cheki */
  @Get('payments/:paymentId/receipt')
  @Roles(Role.ADMIN)
  async receiptFile(@Param('paymentId', ParseUUIDPipe) id: string, @Query('kind') kind: string, @Res() res: Response) {
    const f = await this.deals.receiptFile(id, kind === 'escrow' ? 'escrow' : 'deal');
    res.setHeader('Content-Type', f.contentType); res.setHeader('Cache-Control', 'private, no-store'); res.end(f.data);
  }

  @Post('payments/:paymentId/approve')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  approve(@CurrentUser() u: { id: string }, @Param('paymentId', ParseUUIDPipe) id: string) { return this.deals.decide(`ADMIN:${u.id}`, id, true); }

  @Post('payments/:paymentId/reject')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  reject(@CurrentUser() u: { id: string }, @Param('paymentId', ParseUUIDPipe) id: string, @Body() dto: RejectDto) { return this.deals.decide(`ADMIN:${u.id}`, id, false, dto.reason); }

  @Get(':id')
  @Roles(Role.MARKET, Role.FARMER, Role.DRIVER, Role.ADMIN)
  view(@CurrentUser() u: DealUser, @Param('id', ParseUUIDPipe) id: string) { return this.deals.view(u, id); }

  @Post(':id/staged')
  @HttpCode(200)
  @Roles(Role.MARKET)
  staged(@CurrentUser() u: DealUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: StagedDto) { return this.deals.startStaged(u, id, dto.depositPercent); }

  /** multipart: `receipt`. stage = deposit | final. Chek xeshi (SHA-256) bo'yicha dublikat 409. */
  @Post(':id/payments/:stage/receipt')
  @HttpCode(200)
  @ThrottleProfile('upload')
  @Roles(Role.MARKET)
  @UseInterceptors(FileInterceptor('receipt', mem))
  receipt(@CurrentUser() u: DealUser, @Param('id', ParseUUIDPipe) id: string, @Param('stage') stage: string, @UploadedFile() file?: Express.Multer.File) {
    const st = stage === 'deposit' ? PaymentStage.DEPOSIT : stage === 'final' ? PaymentStage.FINAL : null;
    if (!st) throw new BadRequestException("Bosqich deposit yoki final bo'lishi kerak");
    return this.deals.submitReceipt(u, id, st, file);
  }

  /** multipart: overview, closeup, scale (3 ta rasm) + weightKg */
  @Post(':id/loading')
  @HttpCode(200)
  @ThrottleProfile('upload')
  @Roles(Role.FARMER, Role.DRIVER, Role.ADMIN)
  @UseInterceptors(FileFieldsInterceptor(LOADING_PHOTO_FIELDS.map((name) => ({ name, maxCount: 1 })), mem))
  loading(@CurrentUser() u: DealUser, @Param('id', ParseUUIDPipe) id: string, @UploadedFiles() files: Record<string, Express.Multer.File[]>, @Body() dto: LoadingDto) {
    return this.deals.loading(u, id, files ?? {}, dto.weightKg);
  }

  @Post(':id/accept')
  @HttpCode(200)
  @Roles(Role.MARKET)
  accept(@CurrentUser() u: DealUser, @Param('id', ParseUUIDPipe) id: string) { return this.deals.acceptReceipt(u, id); }

  /** multipart: `photos` (1-5) + spoilagePercent (+ note) */
  @Post(':id/dispute')
  @HttpCode(200)
  @ThrottleProfile('upload')
  @Roles(Role.MARKET)
  @UseInterceptors(AnyFilesInterceptor(mem))
  dispute(@CurrentUser() u: DealUser, @Param('id', ParseUUIDPipe) id: string, @UploadedFiles() files: Express.Multer.File[], @Body() dto: DisputeDto) {
    return this.deals.openDispute(u, id, dto.spoilagePercent, dto.note, files ?? []);
  }

  @Post(':id/dispute/resolve')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  resolve(@CurrentUser() u: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveDto) { return this.deals.resolveDispute(u.id, id, dto.kind, dto.note, dto.refundAmount); }

  @Get('admin/disputes')
  @Roles(Role.ADMIN)
  disputes() { return this.deals.openDisputes(); }

  @Get('admin/manual-refunds')
  @Roles(Role.ADMIN)
  manualRefunds(@Query('status') status?: string) { return this.deals.manualRefunds(status === 'COMPLETED' ? 'COMPLETED' : 'PENDING'); }

  @Post(':id/manual-refund/complete')
  @HttpCode(200)
  @Roles(Role.ADMIN)
  manualRefundDone(@CurrentUser() u: { id: string }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ManualRefundDoneDto) { return this.deals.completeManualRefund(u.id, id, dto.note); }

  @Get('admin/awaiting-loading')
  @Roles(Role.ADMIN)
  awaitingLoading() { return this.deals.awaitingLoading(); }
}
