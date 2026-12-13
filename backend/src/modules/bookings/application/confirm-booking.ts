import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RealtimeEventType, type BookingView, type DomainEvent } from '@skynova/shared';
import { DomainEventPublisher } from '../../inventory/application/domain-event-publisher';
import {
  publishDashboardUpdated,
  publishReleased,
  publishSeatEvent,
} from '../../inventory/application/seat-events';
import { PaymentUnavailableError } from '../../payments/application/payment-errors';
import {
  PaymentGateway,
  type PaymentCard,
  type PaymentDecision,
} from '../../payments/application/payment-gateway';
import { readPaymentSettings, wompiReady } from '../../payments/wompi-settings';
import { BookingNotFoundError, HoldExpiredError, InvalidCheckoutError } from './booking-errors';
import { bookingQrSvg } from './booking-qr';
import { BookingRepository, type ConfirmBookingResult } from './booking.repository';

export interface ConfirmBookingInput {
  bookingId: string;
  ownerToken: string;
  idempotencyKey: string;
  outcome?: 'APPROVED' | 'DECLINED';
  acceptedTerms?: boolean;
  card?: PaymentCard;
}

@Injectable()
export class ConfirmBooking {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly payments: PaymentGateway,
    private readonly events: DomainEventPublisher,
  ) {}

  async execute(input: ConfirmBookingInput): Promise<BookingView> {
    const current = await this.bookings.findOwned(input.bookingId, input.ownerToken);
    if (!current) throw new BookingNotFoundError();
    if (current.status === 'CONFIRMED' || current.paymentKeys.includes(input.idempotencyKey)) {
      return withQr(current.view);
    }

    const settings = readPaymentSettings();
    if (
      settings.provider === 'wompi' &&
      (!wompiReady(settings) || !input.card || !input.acceptedTerms)
    ) {
      throw input.card && input.acceptedTerms
        ? new PaymentUnavailableError()
        : new InvalidCheckoutError('Card payment requires acceptance');
    }
    if (settings.provider === 'mock' && !input.outcome) {
      throw new InvalidCheckoutError('Payment outcome');
    }

    let claim;
    try {
      claim = await this.bookings.beginConfirmation({
        bookingId: input.bookingId,
        ownerToken: input.ownerToken,
        idempotencyKey: input.idempotencyKey,
      });
    } catch (error) {
      if (error instanceof HoldExpiredError) {
        publishReleased(this.events, RealtimeEventType.SeatExpired, error.released);
      }
      throw error;
    }
    if (claim.kind === 'replay') return withQr(claim.view);

    const decision = await this.payments.charge({
      bookingId: input.bookingId,
      amountCop: claim.totalCop,
      idempotencyKey: input.idempotencyKey,
      outcome: input.outcome ?? 'DECLINED',
      customerEmail: claim.contactEmail,
      card: input.card,
    });
    try {
      const saved = await this.bookings.confirm({
        bookingId: input.bookingId,
        ownerToken: input.ownerToken,
        idempotencyKey: input.idempotencyKey,
        decision,
      });
      this.publish(saved);
      return withQr(saved.view);
    } catch (error) {
      if (error instanceof HoldExpiredError) {
        publishReleased(this.events, RealtimeEventType.SeatExpired, error.released);
        if (decision.status === 'APPROVED') {
          const released = await this.bookings.recordLatePayment({
            bookingId: input.bookingId,
            ownerToken: input.ownerToken,
            idempotencyKey: input.idempotencyKey,
            decision,
          });
          publishReleased(this.events, RealtimeEventType.SeatExpired, released);
        }
      }
      throw error;
    }
  }

  async settle(input: {
    bookingId: string;
    idempotencyKey: string;
    decision: PaymentDecision;
  }): Promise<void> {
    try {
      const saved = await this.bookings.settleProviderPayment({
        bookingId: input.bookingId,
        ownerToken: '',
        idempotencyKey: input.idempotencyKey,
        decision: input.decision,
      });
      this.publish(saved);
    } catch (error) {
      if (error instanceof HoldExpiredError) {
        publishReleased(this.events, RealtimeEventType.SeatExpired, error.released);
        if (input.decision.status === 'APPROVED') {
          await this.bookings.recordProviderLatePayment(
            input.bookingId,
            input.idempotencyKey,
            input.decision,
          );
        }
      }
    }
  }

  private publish(saved: ConfirmBookingResult): void {
    if (!saved.fresh) return;
    for (const seat of saved.bookedSeats) {
      publishSeatEvent(this.events, RealtimeEventType.SeatBooked, seat, {});
    }
    publishDashboardUpdated(
      this.events,
      saved.bookedSeats.map((seat) => seat.flightId),
    );
    const confirmed: DomainEvent<{ bookingId: string; code: string | null }> = {
      eventId: randomUUID(),
      eventType: RealtimeEventType.BookingConfirmed,
      occurredAt: new Date().toISOString(),
      aggregateId: saved.view.id,
      version: 1,
      payload: { bookingId: saved.view.id, code: saved.view.code },
    };
    this.events.publish(confirmed);
  }
}

async function withQr(view: BookingView): Promise<BookingView> {
  if (!view.code) return view;
  return { ...view, qrSvg: await bookingQrSvg(view.code) };
}
