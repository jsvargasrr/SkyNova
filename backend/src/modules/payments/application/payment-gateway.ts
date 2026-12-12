export interface PaymentCharge {
  bookingId: string;
  amountCop: number;
  idempotencyKey: string;
  outcome: 'APPROVED' | 'DECLINED';
}

export interface PaymentDecision {
  provider: 'mock';
  status: 'APPROVED' | 'DECLINED';
}

export abstract class PaymentGateway {
  abstract charge(charge: PaymentCharge): Promise<PaymentDecision>;
}
