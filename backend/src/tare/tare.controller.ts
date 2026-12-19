import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CloseTareDto, CreateTareRentalDto } from './tare.dto';
import { TareService } from './tare.service';

/** Tara ijarasi (GOST 17812-72 / GOST 21133-87): yashik va poddon ijarasi + depozit escrow. */
@Controller('tare')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TareController {
  constructor(private readonly tare: TareService) {}

  @Get('catalog') catalog() { return this.tare.catalog(); }

  @Get('quote')
  quote(@Query('tareType') type: string, @Query('quantity', ParseIntPipe) quantity: number, @Query('days', ParseIntPipe) days: number) {
    return this.tare.quote(type, quantity, days);
  }

  @Get('providers') providers() { return this.tare.providers(); }

  @Get('mine') mine(@CurrentUser() user: any) { return this.tare.mine(user); }

  @Post() @Roles(Role.FARMER)
  create(@CurrentUser() user: any, @Body() dto: CreateTareRentalDto) { return this.tare.create(user, dto); }

  @Post(':id/approve') @HttpCode(200) @Roles(Role.DISPATCHER, Role.AGRO_SUPPLIER, Role.FARMER, Role.ADMIN)
  approve(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) { return this.tare.approve(user, id); }

  @Post(':id/close') @HttpCode(200) @Roles(Role.DISPATCHER, Role.AGRO_SUPPLIER, Role.FARMER, Role.ADMIN)
  close(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CloseTareDto) { return this.tare.close(user, id, dto.outcome); }

  @Post(':id/exchange') @HttpCode(200) @Roles(Role.MARKET)
  exchange(@CurrentUser() user: any, @Param('id', ParseUUIDPipe) id: string) { return this.tare.exchange(user, id); }
}
