import type { FlightStatus } from '../enums/inventory';

export interface AirportSummary {
  iataCode: string;
  name: string;
  city: string;
  timeZone: string;
}

export interface FlightOffer {
  id: string;
  flightNumber: string;
  airline: {
    code: string;
    name: string;
  };
  departureAt: string;
  arrivalAt: string;
  durationMinutes: number;
  stops: number;
  status: FlightStatus;
  availableSeats: number;
  baggagePieces: number;
  amountCop: number;
  selectable: boolean;
}

export interface FlightSearchResult {
  origin: AirportSummary | null;
  destination: AirportSummary | null;
  date: string;
  adults: number;
  children: number;
  infants: number;
  offers: FlightOffer[];
}
