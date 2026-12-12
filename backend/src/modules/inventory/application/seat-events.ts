import { randomUUID } from 'node:crypto';
import { RealtimeEventType, type DomainEvent } from '@skynova/shared';
import type { DomainEventPublisher } from './domain-event-publisher';
import type { ReleasedSeat } from './seat-hold.repository';

export function publishSeatEvent(
  events: DomainEventPublisher,
  eventType: RealtimeEventType,
  seat: { flightId: string; seatNumber: string; version: number },
  payload: Record<string, unknown>,
): void {
  const event: DomainEvent<Record<string, unknown>> = {
    eventId: randomUUID(),
    eventType,
    occurredAt: new Date().toISOString(),
    aggregateId: seat.flightId,
    version: seat.version,
    payload: { flightId: seat.flightId, seatNumber: seat.seatNumber, ...payload },
  };
  events.publish(event);
}

export function publishReleased(
  events: DomainEventPublisher,
  eventType: RealtimeEventType,
  seats: ReleasedSeat[],
): void {
  for (const seat of seats) publishSeatEvent(events, eventType, seat, {});
  publishDashboardUpdated(
    events,
    seats.map((seat) => seat.flightId),
  );
}

export function publishDashboardUpdated(
  events: DomainEventPublisher,
  flightIds: Iterable<string>,
): void {
  const seen = new Set<string>();
  for (const flightId of flightIds) {
    if (seen.has(flightId)) continue;
    seen.add(flightId);
    const event: DomainEvent<{ flightId: string }> = {
      eventId: randomUUID(),
      eventType: RealtimeEventType.DashboardUpdated,
      occurredAt: new Date().toISOString(),
      aggregateId: flightId,
      version: 1,
      payload: { flightId },
    };
    events.publish(event);
  }
}
