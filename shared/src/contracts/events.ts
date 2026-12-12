export const RealtimeEventType = {
  FlightStatusChanged: 'flight.status_changed',
  FlightAvailabilityChanged: 'flight.availability_changed',
  SeatHeld: 'seat.held',
  SeatReleased: 'seat.released',
  SeatExpired: 'seat.expired',
  SeatBooked: 'seat.booked',
  BookingConfirmed: 'booking.confirmed',
  DashboardUpdated: 'dashboard.updated',
} as const;

export type RealtimeEventType = (typeof RealtimeEventType)[keyof typeof RealtimeEventType];

export interface DomainEvent<TPayload> {
  eventId: string;
  eventType: RealtimeEventType;
  occurredAt: string;
  aggregateId: string;
  version: number;
  payload: TPayload;
}

export interface SeatChangedPayload {
  flightId: string;
  seatNumber: string;
  status: 'HELD' | 'AVAILABLE' | 'BOOKED';
  version: number;
}
