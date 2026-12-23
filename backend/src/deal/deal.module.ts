import { Module } from '@nestjs/common';
import { AdminModule } from '../admin/admin.module';
import { DealController } from './deal.controller';
import { DealService } from './deal.service';

@Module({ imports: [AdminModule], controllers: [DealController], providers: [DealService], exports: [DealService] })
export class DealModule {}
