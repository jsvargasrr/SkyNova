import { Injectable, Module } from '@nestjs/common';
import {
  PaymentGateway,
  type PaymentCharge,
  type PaymentDecision,
} from './application/payment-gateway';
import { MockPaymentGateway } from './infrastructure/mock-payment-gateway';
import { WompiPaymentGateway } from './infrastructure/wompi-payment-gateway';
import { PaymentsController } from './presentation/payments.controller';
import { readPaymentSettings } from './wompi-settings';

@Injectable()
class SelectingPaymentGateway extends PaymentGateway {
  constructor(
    private readonly mock: MockPaymentGateway,
    private readonly wompi: WompiPaymentGateway,
  ) {
    super();
  }

  charge(charge: PaymentCharge): Promise<PaymentDecision> {
    const gateway = readPaymentSettings().provider === 'wompi' ? this.wompi : this.mock;
    return gateway.charge(charge);
  }
}

@Module({
  controllers: [PaymentsController],
  providers: [
    MockPaymentGateway,
    WompiPaymentGateway,
    { provide: PaymentGateway, useClass: SelectingPaymentGateway },
  ],
  exports: [PaymentGateway],
})
export class PaymentsModule {}
