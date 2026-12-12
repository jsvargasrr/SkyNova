import { Injectable } from '@nestjs/common';
import type { FlightSeatMap } from '@skynova/shared';
import { HoldDuration } from '../infrastructure/hold-duration';
import { FlightNotFoundError } from './hold-errors';
import { SeatHoldRepository } from './seat-hold.repository';

@Injectable()
export class ListFlightSeats {
  constructor(
    private readonly seats: SeatHoldRepository,
    private readonly duration: HoldDuration,
  ) {}

  async execute(flightId: string, ownerToken?: string): Promise<FlightSeatMap> {
    const map = await this.seats.list(flightId, ownerToken);
    if (!map) throw new FlightNotFoundError();
    return { ...map, holdSeconds: await this.duration.seconds() };
  }
}
