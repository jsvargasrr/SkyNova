import { Module } from '@nestjs/common';
import { PaymentGateway } from './application/payment-gateway';
import { MockPaymentGateway } from './infrastructure/mock-payment-gateway';

@Module({
  providers: [{ provide: PaymentGateway, useClass: MockPaymentGateway }],
  exports: [PaymentGateway],
})
export class PaymentsModule {}
