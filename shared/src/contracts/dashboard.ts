import type { FlightStatus } from '../enums/inventory';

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
