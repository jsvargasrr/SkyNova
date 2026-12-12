export class PaymentUnavailableError extends Error {
  constructor(message = 'Payment provider is not ready') {
    super(message);
  }
}
