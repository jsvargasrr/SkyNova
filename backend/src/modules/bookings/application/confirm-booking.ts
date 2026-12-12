import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { RealtimeEventType, type BookingView, type DomainEvent } from '@skynova/shared';
import { DomainEventPublisher } from '../../inventory/application/domain-event-publisher';
import { publishDashboardUpdated, publishSeatEvent } from '../../inventory/application/seat-events';
import { PaymentGateway } from '../../payments/application/payment-gateway';
import { BookingNotFoundError } from './booking-errors';
import { BookingRepository } from './booking.repository';

export interface ConfirmBookingInput {
  bookingId: string;
  ownerToken: string;
  idempotencyKey: string;
  outcome: 'APPROVED' | 'DECLINED';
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
      return current.view;
    }

    const decision = await this.payments.charge({
      bookingId: input.bookingId,
      amountCop: current.totalCop,
      idempotencyKey: input.idempotencyKey,
      outcome: input.outcome,
    });
    const saved = await this.bookings.confirm({
      bookingId: input.bookingId,
      ownerToken: input.ownerToken,
      idempotencyKey: input.idempotencyKey,
      decision,
    });
    if (saved.fresh) {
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
    return saved.view;
  }
}
