import { Body, Controller, Headers, Post, UnauthorizedException } from '@nestjs/common';
import { ConfirmBooking } from '../application/confirm-booking';
import { parsePaymentReference } from '../../payments/infrastructure/wompi-payment-gateway';
import { verifyWompiEvent, type WompiEvent } from '../../payments/wompi-events';

@Controller('payments/wompi')
export class WompiEventsController {
  constructor(private readonly confirmBooking: ConfirmBooking) {}

  @Post('events')
  async events(
    @Headers('x-event-checksum') checksum: string | undefined,
    @Body() body: WompiEvent,
  ): Promise<{ received: true }> {
    if (!verifyWompiEvent(body, checksum)) throw new UnauthorizedException('Invalid event');
    const transaction = body.data?.transaction;
    if (!transaction || typeof transaction !== 'object') return { received: true };
    const record = transaction as { reference?: unknown; status?: unknown; id?: unknown };
    if (typeof record.reference !== 'string' || typeof record.status !== 'string') {
      return { received: true };
    }
    const parsed = parsePaymentReference(record.reference);
    if (!parsed) return { received: true };
    const status =
      record.status === 'APPROVED'
        ? 'APPROVED'
        : record.status === 'DECLINED' || record.status === 'VOIDED'
          ? 'DECLINED'
          : record.status === 'PENDING'
            ? null
            : 'FAILED';
    if (!status) return { received: true };
    await this.confirmBooking.settle({
      bookingId: parsed.bookingId,
      idempotencyKey: parsed.idempotencyKey,
      decision: {
        provider: 'wompi',
        status,
        providerReference: typeof record.id === 'string' ? record.id : null,
      },
    });
    return { received: true };
  }
}
