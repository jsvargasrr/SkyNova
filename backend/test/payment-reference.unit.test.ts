import {
  parsePaymentReference,
  paymentReference,
} from '../src/modules/payments/infrastructure/wompi-payment-gateway';
import { wompiReady, type WompiSettings } from '../src/modules/payments/wompi-settings';
import { verifyWompiEvent } from '../src/modules/payments/wompi-events';

const bookingId = '6d38e507-a38d-43e5-8812-4f4ac9c576c6';
const idempotencyKey = '11111111-1111-4111-8111-111111111111';

describe('payment reference', () => {
  it('round-trips the booking and the idempotency key', () => {
    const reference = paymentReference(bookingId, idempotencyKey);
    expect(reference).toBe(`skynova-${bookingId}-${idempotencyKey}`);
    expect(parsePaymentReference(reference)).toEqual({ bookingId, idempotencyKey });
    expect(parsePaymentReference('otra-referencia')).toBeNull();
  });

  it('accepts Wompi only with sandbox key prefixes', () => {
    const ready: WompiSettings = {
      provider: 'wompi',
      publicKey: 'pub_test_demo',
      privateKey: 'prv_test_demo',
      integritySecret: 'test_integrity_demo',
      eventsSecret: 'events',
      apiUrl: 'https://sandbox.wompi.co/v1',
    };
    expect(wompiReady(ready)).toBe(true);
    expect(wompiReady({ ...ready, provider: 'mock' })).toBe(false);
    expect(wompiReady({ ...ready, publicKey: 'pub_prod_demo' })).toBe(false);
  });

  it('rejects a Wompi event when the events secret is empty', () => {
    expect(
      verifyWompiEvent(
        {
          data: { transaction: { id: '1' } },
          signature: { properties: ['transaction.id'], checksum: 'abc' },
          timestamp: 1,
        },
        'abc',
      ),
    ).toBe(false);
  });
});
