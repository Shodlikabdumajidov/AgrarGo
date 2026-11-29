import { Module } from '@nestjs/common';
import { DriversController, ShipmentController } from './shipment.controller';
import { LeaderboardModule } from '../leaderboard/leaderboard.module';
import { PaymentModule } from '../payment/payment.module';
import { LocationService } from './tracking/location.service';
import { TrackingController } from './tracking/tracking.controller';
import { TrackingHub } from './tracking/tracking.hub';
import { TrackingService } from './tracking/tracking.service';
import { TrackingStore } from './tracking/tracking.store';
import { ShipmentService } from './shipment.service';
import { BidService } from './bid.service';

@Module({
  imports: [PaymentModule, LeaderboardModule],
  controllers: [ShipmentController, DriversController, TrackingController],
  providers: [ShipmentService, LocationService, BidService, TrackingHub, TrackingStore, TrackingService],
  exports: [ShipmentService, TrackingService],
})
export class ShipmentModule {}
