export interface PaymentCard {
  number: string;
  cvc: string;
  expMonth: string;
  expYear: string;
  holder: string;
}

export interface PaymentCharge {
  bookingId: string;
  amountCop: number;
  idempotencyKey: string;
  outcome: 'APPROVED' | 'DECLINED';
  customerEmail: string;
  card?: PaymentCard;
}

export interface PaymentDecision {
  provider: 'mock' | 'wompi';
  status: 'APPROVED' | 'DECLINED' | 'FAILED';
  providerReference: string | null;
}

export abstract class PaymentGateway {
  abstract charge(charge: PaymentCharge): Promise<PaymentDecision>;
}
