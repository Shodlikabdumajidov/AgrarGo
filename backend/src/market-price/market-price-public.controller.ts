import { Controller, Get, Query } from '@nestjs/common';
import { ListMarketPricesQuery } from './dto/market-price.dto';
import { MarketPriceService } from './market-price.service';

/** Bozor narxlari — ro'yxatdan o'tmagan mehmonlar uchun ochiq (faqat o'qish, rasmsiz). */
@Controller('public/market-prices')
export class MarketPricePublicController {
  constructor(private readonly prices: MarketPriceService) {}

  @Get()
  async list(@Query() query: ListMarketPricesQuery) {
    const rows = await this.prices.list(query);
    return rows.slice(0, 120).map((r) => ({ id: r.id, marketName: r.marketName, productName: r.productName, priceToday: r.priceToday, priceYesterday: r.priceYesterday, diff: r.diff, changePercent: r.changePercent, trend: r.trend, createdAt: r.createdAt }));
  }
}
