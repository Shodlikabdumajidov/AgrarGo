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
import { AdminModule } from '../admin/admin.module';
import { AdminDisputesController, PartialController } from './partial/partial.controller';
import { PartialService } from './partial/partial.service';

@Module({
  imports: [PaymentModule, LeaderboardModule, AdminModule],
  controllers: [ShipmentController, DriversController, TrackingController, PartialController, AdminDisputesController],
  providers: [ShipmentService, LocationService, BidService, TrackingHub, TrackingStore, TrackingService, PartialService],
  exports: [ShipmentService, TrackingService, PartialService],
})
export class ShipmentModule {}
