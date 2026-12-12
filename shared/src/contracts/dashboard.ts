import type { BookingStatus, FlightStatus, SeatStatus } from '../enums/inventory';

export interface FlightMetrics {
  flightId: string;
  flightNumber: string;
  airline: { code: string; name: string };
  origin: string;
  destination: string;
  originCity: string;
  destinationCity: string;
  originTimeZone: string;
  destinationTimeZone: string;
  departureAt: string;
  arrivalAt: string;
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

export interface AdminFlightSeat {
  seatNumber: string;
  row: number;
  column: string;
  status: SeatStatus;
  exit: boolean;
}

export interface AdminFlightHold {
  seatNumber: string;
  expiresAt: string;
}

export interface AdminFlightDetail {
  flight: FlightMetrics;
  columns: string[];
  seats: AdminFlightSeat[];
  holds: AdminFlightHold[];
  activity: ActivityEntry[];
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
