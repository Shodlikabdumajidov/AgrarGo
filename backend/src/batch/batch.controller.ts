import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { BatchStatus, Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsNumber, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { BatchService } from './batch.service';

class JoinDto {
  @Type(() => Number) @IsNumber() @Min(0.01) @Max(1000)
  tons!: number;
  @IsOptional() @IsUUID()
  productId?: string;
}
class CreateBatchDto {
  @IsString() @MinLength(3) @MaxLength(80) route!: string;
  @IsString() @MinLength(2) @MaxLength(40) productCategory!: string;
  @Type(() => Date) @IsDate() collectionDate!: Date;
  @Type(() => Number) @IsNumber() @Min(0.1) @Max(10000) targetTons!: number;
}
class StatusDto {
  @IsEnum(BatchStatus) status!: BatchStatus;
}

@Controller()
export class BatchController {
  constructor(private readonly batches: BatchService) {}

  /** Tokensiz: bosh sahifa uchun faol partiyalar */
  @Get('public/batches')
  list() { return this.batches.listActive(); }

  @Post('batches/:id/join')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.FARMER)
  join(@CurrentUser() u: { farmer?: { id: string } | null }, @Param('id', ParseUUIDPipe) id: string, @Body() dto: JoinDto) {
    return this.batches.join(u.farmer!.id, id, dto.tons, dto.productId);
  }

  @Post('batches')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateBatchDto) { return this.batches.create(dto); }

  @Patch('batches/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  status(@Param('id', ParseUUIDPipe) id: string, @Body() dto: StatusDto) { return this.batches.setStatus(id, dto.status); }
}
