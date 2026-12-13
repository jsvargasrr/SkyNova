import { Injectable } from '@nestjs/common';
import { FlightStatus as PrismaFlightStatus, SeatStatus as PrismaSeatStatus } from '@prisma/client';
import { FlightStatus, SeatStatus, type FlightSeatMap } from '@skynova/shared';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  FlightNotFoundError,
  HoldNotFoundError,
  SeatNotFoundError,
  SeatUnavailableError,
} from '../application/hold-errors';
import {
  SeatHoldRepository,
  type HeldSeat,
  type HoldSeatCommand,
  type ReleasedSeat,
} from '../application/seat-hold.repository';

@Injectable()
export class PrismaSeatHoldRepository extends SeatHoldRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async list(
    flightId: string,
    ownerToken?: string,
  ): Promise<Omit<FlightSeatMap, 'holdSeconds'> | null> {
    const flight = await this.prisma.flight.findUnique({
      where: { id: flightId },
      include: {
        aircraft: {
          include: { seats: { orderBy: [{ rowNumber: 'asc' }, { columnLetter: 'asc' }] } },
        },
        seats: { include: { hold: true } },
      },
    });
    if (!flight) return null;

    const inventory = new Map(flight.seats.map((seat) => [seat.seatNumber, seat]));
    const columns = [...new Set(flight.aircraft.seats.map((seat) => seat.columnLetter))];

    return {
      flightId: flight.id,
      flightStatus: toFlightStatus(flight.status),
      columns,
      seats: flight.aircraft.seats.map((layout) => {
        const seat = inventory.get(layout.seatNumber);
        const heldByYou = Boolean(
          ownerToken &&
          seat?.status === PrismaSeatStatus.HELD &&
          seat.hold?.ownerToken === ownerToken,
        );
        return {
          seatNumber: layout.seatNumber,
          row: layout.rowNumber,
          column: layout.columnLetter,
          status: toSeatStatus(seat?.status ?? PrismaSeatStatus.AVAILABLE),
          exit: layout.isExit,
          heldByYou,
          holdId: heldByYou ? (seat?.holdId ?? null) : null,
          expiresAt: heldByYou && seat?.heldUntil ? seat.heldUntil.toISOString() : null,
        };
      }),
    };
  }

  async hold(command: HoldSeatCommand): Promise<HeldSeat> {
    return this.prisma.$transaction(async (tx) => {
      const flight = await tx.flight.findUnique({
        where: { id: command.flightId },
        select: { status: true, departureAt: true },
      });
      if (!flight) throw new FlightNotFoundError();
      if (
        flight.departureAt.getTime() <= Date.now() ||
        (flight.status !== PrismaFlightStatus.SCHEDULED &&
          flight.status !== PrismaFlightStatus.DELAYED)
      ) {
        throw new SeatUnavailableError();
      }

      const seat = await tx.flightSeat.findUnique({
        where: {
          flightId_seatNumber: { flightId: command.flightId, seatNumber: command.seatNumber },
        },
        include: { hold: true },
      });
      if (!seat) throw new SeatNotFoundError();
      if (isOwnedHold(seat.hold, command.ownerToken) && seat.status === PrismaSeatStatus.HELD) {
        return toHeld(seat.flightId, seat.seatNumber, seat.hold, seat.version, false);
      }
      if (seat.status !== PrismaSeatStatus.AVAILABLE) throw new SeatUnavailableError();

      const hold = command.holdId
        ? await tx.seatHold.findUnique({ where: { id: command.holdId } })
        : await tx.seatHold.create({
            data: { ownerToken: command.ownerToken, expiresAt: command.expiresAt },
          });
      if (!hold || !isOwnedHold(hold, command.ownerToken)) throw new SeatUnavailableError();

      const updated = await tx.flightSeat.updateMany({
        where: {
          flightId: command.flightId,
          seatNumber: command.seatNumber,
          status: PrismaSeatStatus.AVAILABLE,
        },
        data: {
          status: PrismaSeatStatus.HELD,
          holdId: hold.id,
          heldUntil: hold.expiresAt,
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw new SeatUnavailableError();

      return toHeld(command.flightId, command.seatNumber, hold, seat.version + 1, true);
    });
  }

  async release(holdId: string, ownerToken: string): Promise<ReleasedSeat[]> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM seat_holds
        WHERE id = CAST(${holdId} AS uuid)
          AND owner_token = ${ownerToken}
        FOR UPDATE
      `;
      if (locked.length === 0) throw new HoldNotFoundError();

      const booking = await tx.booking.findUnique({ where: { holdId }, select: { id: true } });
      if (booking) throw new SeatUnavailableError();

      const seats = await tx.flightSeat.findMany({
        where: { holdId, status: PrismaSeatStatus.HELD },
        select: { flightId: true, seatNumber: true, version: true },
      });
      await tx.flightSeat.updateMany({
        where: { holdId, status: PrismaSeatStatus.HELD },
        data: {
          status: PrismaSeatStatus.AVAILABLE,
          holdId: null,
          heldUntil: null,
          version: { increment: 1 },
        },
      });
      await tx.seatHold.delete({ where: { id: holdId } });
      return seats.map((seat) => ({
        flightId: seat.flightId,
        seatNumber: seat.seatNumber,
        version: seat.version + 1,
      }));
    });
  }

  async expireDue(limit: number): Promise<ReleasedSeat[]> {
    return this.prisma.$transaction(async (tx) => {
      const due = await tx.$queryRaw<Array<{ id: string; expires_at: Date }>>`
        SELECT id, expires_at
        FROM seat_holds
        WHERE expires_at <= NOW()
          AND NOT EXISTS (
            SELECT 1
            FROM bookings
            WHERE bookings.hold_id = seat_holds.id
              AND bookings.status IN ('CONFIRMED', 'EXPIRED', 'CANCELLED')
          )
        ORDER BY expires_at
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      `;

      const released: ReleasedSeat[] = [];
      for (const hold of due) {
        const seats = await tx.flightSeat.findMany({
          where: { holdId: hold.id, status: PrismaSeatStatus.HELD },
          select: { flightId: true, seatNumber: true, version: true },
        });
        await tx.flightSeat.updateMany({
          where: { holdId: hold.id, status: PrismaSeatStatus.HELD },
          data: {
            status: PrismaSeatStatus.AVAILABLE,
            holdId: null,
            heldUntil: null,
            version: { increment: 1 },
          },
        });
        await tx.booking.updateMany({
          where: { holdId: hold.id, status: { in: ['DRAFT', 'PENDING_PAYMENT'] } },
          data: { status: 'EXPIRED' },
        });
        const linked = await tx.booking.count({ where: { holdId: hold.id } });
        if (linked === 0) await tx.seatHold.delete({ where: { id: hold.id } });
        released.push(
          ...seats.map((seat) => ({
            flightId: seat.flightId,
            seatNumber: seat.seatNumber,
            version: seat.version + 1,
          })),
        );
      }
      return released;
    });
  }
}

function isOwnedHold(
  hold: { id: string; ownerToken: string; expiresAt: Date } | null,
  ownerToken: string,
): hold is { id: string; ownerToken: string; expiresAt: Date } {
  return Boolean(hold && hold.ownerToken === ownerToken && hold.expiresAt.getTime() > Date.now());
}

function toHeld(
  flightId: string,
  seatNumber: string,
  hold: { id: string; expiresAt: Date },
  version: number,
  fresh: boolean,
): HeldSeat {
  return {
    holdId: hold.id,
    flightId,
    seatNumber,
    expiresAt: hold.expiresAt.toISOString(),
    version,
    fresh,
  };
}

function toFlightStatus(status: PrismaFlightStatus): FlightStatus {
  if (status === PrismaFlightStatus.DELAYED) return FlightStatus.Delayed;
  if (status === PrismaFlightStatus.CANCELLED) return FlightStatus.Cancelled;
  if (status === PrismaFlightStatus.SOLD_OUT) return FlightStatus.SoldOut;
  return FlightStatus.Scheduled;
}

function toSeatStatus(status: PrismaSeatStatus): SeatStatus {
  if (status === PrismaSeatStatus.HELD) return SeatStatus.Held;
  if (status === PrismaSeatStatus.BOOKED) return SeatStatus.Booked;
  return SeatStatus.Available;
}
