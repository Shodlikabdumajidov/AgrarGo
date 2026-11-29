import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { AdminRole, Role } from '@prisma/client';
import { memoryStorage } from 'multer';
import { StaffAuditInterceptor } from '../../admin/audit.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { AdminRoles } from '../../common/admin-roles.decorator';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { RolesGuard } from '../../common/roles.guard';
import { ThrottleProfile } from '../../security/throttle-profile';
import { PartialDisputeDto, PartialAcceptDto, PartialPreviewQuery, ResolveDisputeDto } from './partial.dto';
import { MAX_EVIDENCE_BYTES, PartialService } from './partial.service';

/**
 * Qisman qabul qilish va foto-dalil (Partial Escrow). :id — yuk yoki bron identifikatori.
 *  market: partial-accept (multipart: maydonlar + `photos` fayllari), preview
 *  fermer: partial-confirm («Roziman, pulni yechish») / partial-dispute («E'tiroz»)
 *  barcha ishtirokchilar: GET partial
 */
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PartialController {
  constructor(private readonly partial: PartialService) {}

  @Get(':id/partial')
  @Roles(Role.MARKET, Role.FARMER, Role.DRIVER, Role.DISPATCHER, Role.ADMIN)
  @Header('Cache-Control', 'no-store')
  view(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) { return this.partial.view(user, id); }

  @Get(':id/partial-preview')
  @Roles(Role.MARKET)
  @Header('Cache-Control', 'no-store')
  preview(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @Query() q: PartialPreviewQuery) { return this.partial.preview(user, id, q.acceptedQuantity, q.rejectionReason); }

  @Post(':id/partial-accept')
  @HttpCode(200)
  @Roles(Role.MARKET)
  @ThrottleProfile('verify')
  @UseInterceptors(FilesInterceptor('photos', 10, { storage: memoryStorage(), limits: { fileSize: MAX_EVIDENCE_BYTES, files: 10 } }))
  accept(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PartialAcceptDto, @UploadedFiles() files?: Express.Multer.File[]) {
    return this.partial.accept(user, id, dto, files ?? []);
  }

  @Post(':id/partial-confirm')
  @HttpCode(200)
  @Roles(Role.FARMER)
  confirm(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) { return this.partial.confirm(user, id); }

  @Post(':id/partial-dispute')
  @HttpCode(200)
  @Roles(Role.FARMER)
  dispute(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PartialDisputeDto) { return this.partial.dispute(user, id, dto.note); }
}

/** Moderator (admin/dispetcher): nizoli bitimlar navbati va yakuniy qaror */
@Controller('admin/disputes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.DISPATCHER)
@AdminRoles(AdminRole.FINANCE_ADMIN, AdminRole.SAFETY_ADMIN)
@UseInterceptors(StaffAuditInterceptor)
export class AdminDisputesController {
  constructor(private readonly partial: PartialService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  queue() { return this.partial.queue(); }

  @Post(':id/resolve')
  @HttpCode(200)
  resolve(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: ResolveDisputeDto) { return this.partial.resolve(user, id, dto); }
}
