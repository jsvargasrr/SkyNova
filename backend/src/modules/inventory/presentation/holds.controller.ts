import {
  BadRequestException,
  ConflictException,
  Controller,
  Delete,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Body,
} from '@nestjs/common';
import type { FlightSeatMap, SeatHoldView } from '@skynova/shared';
import { z } from 'zod';
import { HoldSeat } from '../application/hold-seat';
import {
  FlightNotFoundError,
  HoldNotFoundError,
  SeatNotFoundError,
  SeatUnavailableError,
} from '../application/hold-errors';
import { ListFlightSeats } from '../application/list-flight-seats';
import { ReleaseHold } from '../application/release-hold';

const uuid = z.string().uuid();

@Controller()
export class HoldsController {
  constructor(
    private readonly listFlightSeats: ListFlightSeats,
    private readonly holdSeat: HoldSeat,
    private readonly releaseHold: ReleaseHold,
  ) {}

  @Get('flights/:flightId/seats')
  seats(
    @Param('flightId') flightId: string,
    @Headers('x-skynova-owner') ownerHeader?: string,
  ): Promise<FlightSeatMap> {
    const flight = parseUuid(flightId, 'Invalid flight');
    const owner = optionalUuid(ownerHeader);
    return this.run(() => this.listFlightSeats.execute(flight, owner));
  }

  @Post('flights/:flightId/seats/:seatNumber/hold')
  hold(
    @Param('flightId') flightId: string,
    @Param('seatNumber') seatNumber: string,
    @Headers('x-skynova-owner') ownerHeader: string | undefined,
    @Body() body: unknown,
  ): Promise<SeatHoldView> {
    const flight = parseUuid(flightId, 'Invalid flight');
    const owner = parseUuid(ownerHeader, 'Invalid hold owner');
    const parsed = z.object({ holdId: uuid.optional() }).safeParse(body ?? {});
    if (!parsed.success || !/^[0-9]{1,2}[A-F]$/.test(seatNumber)) {
      throw new BadRequestException('Invalid seat hold');
    }
    return this.run(() =>
      this.holdSeat.execute({
        flightId: flight,
        seatNumber,
        ownerToken: owner,
        holdId: parsed.data.holdId,
      }),
    );
  }

  @Delete('holds/:holdId')
  async release(
    @Param('holdId') holdId: string,
    @Headers('x-skynova-owner') ownerHeader: string | undefined,
  ): Promise<void> {
    const hold = parseUuid(holdId, 'Invalid hold');
    const owner = parseUuid(ownerHeader, 'Invalid hold owner');
    await this.run(() => this.releaseHold.execute(hold, owner));
  }

  private async run<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (
        error instanceof FlightNotFoundError ||
        error instanceof SeatNotFoundError ||
        error instanceof HoldNotFoundError
      ) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof SeatUnavailableError) throw new ConflictException(error.message);
      throw error;
    }
  }
}

function parseUuid(value: string | undefined, message: string): string {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new BadRequestException(message);
  return parsed.data;
}

function optionalUuid(value: string | undefined): string | undefined {
  if (value === undefined || value === '') return undefined;
  return parseUuid(value, 'Invalid hold owner');
}
