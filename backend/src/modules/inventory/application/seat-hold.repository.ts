import type { FlightSeatMap, SeatHoldView } from '@skynova/shared';

export interface HoldSeatCommand {
  flightId: string;
  seatNumber: string;
  ownerToken: string;
  holdId?: string;
  expiresAt: Date;
}

export interface HeldSeat extends SeatHoldView {
  version: number;
  fresh: boolean;
}

export interface ReleasedSeat {
  flightId: string;
  seatNumber: string;
  version: number;
}

export abstract class SeatHoldRepository {
  abstract list(
    flightId: string,
    ownerToken?: string,
  ): Promise<Omit<FlightSeatMap, 'holdSeconds'> | null>;

  abstract hold(command: HoldSeatCommand): Promise<HeldSeat>;

  abstract release(holdId: string, ownerToken: string): Promise<ReleasedSeat[]>;

  abstract expireDue(limit: number): Promise<ReleasedSeat[]>;
}
