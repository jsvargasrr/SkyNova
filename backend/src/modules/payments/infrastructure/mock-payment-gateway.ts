import { Injectable } from '@nestjs/common';
import {
  PaymentGateway,
  type PaymentCharge,
  type PaymentDecision,
} from '../application/payment-gateway';

@Injectable()
export class MockPaymentGateway extends PaymentGateway {
  charge(charge: PaymentCharge): Promise<PaymentDecision> {
    return Promise.resolve({
      provider: 'mock',
      status: charge.outcome,
      providerReference: null,
    });
  }
}
