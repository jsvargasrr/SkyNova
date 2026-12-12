import type { FlightStatus, SeatStatus } from '../enums/inventory';

export interface SeatHoldView {
  holdId: string;
  flightId: string;
  seatNumber: string;
  expiresAt: string;
}

export interface FlightSeatView {
  seatNumber: string;
  row: number;
  column: string;
  status: SeatStatus;
  exit: boolean;
  heldByYou: boolean;
  holdId: string | null;
  expiresAt: string | null;
}

export interface FlightSeatMap {
  flightId: string;
  flightStatus: FlightStatus;
  columns: string[];
  seats: FlightSeatView[];
  holdSeconds: number;
}
