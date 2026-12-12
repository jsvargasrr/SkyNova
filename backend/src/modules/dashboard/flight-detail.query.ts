import { Injectable } from '@nestjs/common';
import { SeatStatus as PrismaSeatStatus } from '@prisma/client';
import { SeatStatus, type AdminFlightDetail, type AdminFlightSeat } from '@skynova/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { ActivityQuery } from './activity.query';
import { FlightMetricsQuery } from './flight-metrics.query';

@Injectable()
export class FlightDetailQuery {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: FlightMetricsQuery,
    private readonly activity: ActivityQuery,
  ) {}

  async forFlight(flightId: string): Promise<AdminFlightDetail | null> {
    const flight = await this.metrics.forFlight(flightId);
    if (!flight) return null;

    const layout = await this.prisma.flight.findUnique({
      where: { id: flightId },
      select: {
        aircraft: {
          select: {
            seats: {
              orderBy: [{ rowNumber: 'asc' }, { columnLetter: 'asc' }],
              select: { seatNumber: true, rowNumber: true, columnLetter: true, isExit: true },
            },
          },
        },
        seats: { select: { seatNumber: true, status: true, heldUntil: true } },
      },
    });
    if (!layout) return null;

    const inventory = new Map(layout.seats.map((seat) => [seat.seatNumber, seat]));
    const seats: AdminFlightSeat[] = layout.aircraft.seats.map((seat) => ({
      seatNumber: seat.seatNumber,
      row: seat.rowNumber,
      column: seat.columnLetter,
      status: toSeatStatus(inventory.get(seat.seatNumber)?.status),
      exit: seat.isExit,
    }));
    const holds = layout.seats.flatMap((seat) => {
      if (seat.status !== PrismaSeatStatus.HELD || !seat.heldUntil) return [];
      return [{ seatNumber: seat.seatNumber, expiresAt: seat.heldUntil.toISOString() }];
    })
      .sort((left, right) => left.seatNumber.localeCompare(right.seatNumber, 'en', { numeric: true }));

    return {
      flight,
      columns: [...new Set(seats.map((seat) => seat.column))],
      seats,
      holds,
      activity: await this.activity.forFlight(flightId),
    };
  }
}

function toSeatStatus(status: PrismaSeatStatus | undefined): SeatStatus {
  if (status === PrismaSeatStatus.HELD) return SeatStatus.Held;
  if (status === PrismaSeatStatus.BOOKED) return SeatStatus.Booked;
  return SeatStatus.Available;
}
