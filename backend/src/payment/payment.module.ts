import { Module } from '@nestjs/common';
import { ManualPaymentController } from './manual-payment.controller';
import { ManualPaymentService } from './manual-payment.service';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { PAYMENT_PROVIDER, SimulatedPaymentProvider } from './provider/payment-provider';

@Module({
  controllers: [PaymentController, ManualPaymentController],
  exports: [PaymentService, ManualPaymentService, PAYMENT_PROVIDER],
  providers: [
    PaymentService,
    ManualPaymentService,
    // Haqiqiy provayder (Payme, Click...) qo'shilganda faqat shu yerda almashtiriladi
    { provide: PAYMENT_PROVIDER, useFactory: () => new SimulatedPaymentProvider() },
  ],
})
export class PaymentModule {}
