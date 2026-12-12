import { RealtimeEventType, type DomainEvent } from '@skynova/shared';
import { activityDraft } from '../src/modules/dashboard/activity.query';

const flightId = '6d38e507-a38d-43e5-8812-4f4ac9c576c6';

describe('activityDraft', () => {
  it('keeps a held seat and drops a booking confirmation', () => {
    expect(activityDraft(event(RealtimeEventType.SeatHeld, { flightId, seatNumber: '3B' }))).toEqual({
      flightId,
      seatNumber: '3B',
      status: 'HELD',
    });
    expect(
      activityDraft(event(RealtimeEventType.BookingConfirmed, { bookingId: flightId, code: 'ABC123' })),
    ).toBeNull();
  });

  it('records a flight status change without a seat', () => {
    expect(
      activityDraft(event(RealtimeEventType.FlightStatusChanged, { flightId, status: 'DELAYED' })),
    ).toEqual({
      flightId,
      seatNumber: null,
      status: 'DELAYED',
    });
  });
});

function event(eventType: DomainEvent<unknown>['eventType'], payload: unknown): DomainEvent<unknown> {
  return {
    eventId: 'evt-1',
    eventType,
    occurredAt: '2026-12-12T22:00:00.000Z',
    aggregateId: flightId,
    version: 1,
    payload,
  };
}
