import { Controller, Get, Param, Query } from '@nestjs/common';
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

  /** Ochiq QR-Markirovka Pasporti (e'lon yoki buyurtma kodi bo'yicha) */
  @Get('passport/:code')
  passport(@Param('code') code: string) {
    return this.marketplace.passport(code);
  }
}
