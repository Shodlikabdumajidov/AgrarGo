import { Controller, Get, HttpCode, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { MarketplaceQuery } from './dto/marketplace-query.dto';
import { MarketplaceService } from './marketplace.service';

// Ochiq (tokensiz) bozor: guard yo'q
@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly marketplace: MarketplaceService) {}

  @Get()
  list(@Query() query: MarketplaceQuery) {
    return this.marketplace.list(query);
  }

  /** Bitta faol e'lon (ulashish havolasi uchun) */
  @Get('lot/:id')
  lot(@Param('id') id: string) {
    return this.marketplace.lot(id);
  }

  /** E'lon batafsil ko'rildi: +1 (egasi sanalmaydi; bir kishi 24 soatda 1 marta). Token ixtiyoriy. */
  @Post('lot/:id/view')
  @HttpCode(200)
  @UseGuards(OptionalJwtAuthGuard)
  view(@Param('id') id: string, @CurrentUser() user: any, @Req() req: any) {
    return this.marketplace.recordView(id, { userId: user?.id ?? null, ip: req.ip, ua: String(req.headers?.['user-agent'] ?? '') });
  }

  /** Ochiq QR-Markirovka Pasporti (e'lon yoki buyurtma kodi bo'yicha) */
  @Get('passport/:code')
  passport(@Param('code') code: string) {
    return this.marketplace.passport(code);
  }
}
