import { Module } from '@nestjs/common';
import { PaymentModule } from '../payment/payment.module';
import { TareController } from './tare.controller';
import { TareService } from './tare.service';

@Module({ imports: [PaymentModule], controllers: [TareController], providers: [TareService] })
export class TareModule {}
