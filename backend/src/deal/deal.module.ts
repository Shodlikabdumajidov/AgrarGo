import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { DealController } from './deal.controller';
import { DealExpiryService } from './deal-expiry.service';
import { DealService } from './deal.service';

@Module({ imports: [AdminModule], controllers: [DealController], providers: [DealService, DealExpiryService], exports: [DealService, DealExpiryService] })
export class DealModule {}
