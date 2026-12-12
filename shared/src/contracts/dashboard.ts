import type { BookingStatus, FlightStatus } from '../enums/inventory';

export interface FlightMetrics {
  flightId: string;
  flightNumber: string;
  airline: { code: string; name: string };
  origin: string;
  destination: string;
  originCity: string;
  destinationCity: string;
  originTimeZone: string;
  departureAt: string;
  status: FlightStatus;
  seats: {
    total: number;
    available: number;
    held: number;
    booked: number;
  };
  occupancyPercent: number;
  confirmedBookings: number;
  revenueCop: number;
}

export interface DashboardCharts {
  date: string;
  occupancyByFlight: Array<{ label: string; occupancyPercent: number }>;
  salesByDay: Array<{ date: string; revenueCop: number }>;
  flightStatus: Array<{ status: FlightStatus; count: number }>;
  topDestinations: Array<{ destination: string; bookedSeats: number }>;
  bookingsByStatus: Array<{ status: BookingStatus; count: number }>;
}

export interface ActivityEntry {
  id: string;
  occurredAt: string;
  type:
    | 'seat.held'
    | 'seat.released'
    | 'seat.expired'
    | 'seat.booked'
    | 'flight.status_changed';
  flightId: string;
  flightNumber: string;
  seatNumber: string | null;
  status: string | null;
}
