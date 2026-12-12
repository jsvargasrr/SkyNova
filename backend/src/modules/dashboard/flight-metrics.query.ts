import { Injectable } from '@nestjs/common';
import { BookingStatus, type FlightStatus as PrismaFlightStatus } from '@prisma/client';
import { FlightStatus, type FlightMetrics } from '@skynova/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { addCalendarDays, zonedTimeToUtc } from '../inventory/infrastructure/zoned-time';

const flightInclude = {
  airline: true,
  route: { include: { origin: true, destination: true } },
} as const;

@Injectable()
export class FlightMetricsQuery {
  constructor(private readonly prisma: PrismaService) {}

  async forDate(date: string): Promise<FlightMetrics[]> {
    const from = zonedTimeToUtc(date, 0, 0, 'America/Bogota');
    const until = zonedTimeToUtc(addCalendarDays(date, 1), 0, 0, 'America/Bogota');
    const flights = await this.prisma.flight.findMany({
      where: { departureAt: { gte: from, lt: until } },
      include: flightInclude,
      orderBy: [{ departureAt: 'asc' }, { flightNumber: 'asc' }],
    });
    return this.withMetrics(flights);
  }

  async forFlight(flightId: string): Promise<FlightMetrics | null> {
    const flight = await this.prisma.flight.findUnique({
      where: { id: flightId },
      include: flightInclude,
    });
    if (!flight) return null;
    const [metrics] = await this.withMetrics([flight]);
    return metrics ?? null;
  }

  private async withMetrics(
    flights: Array<{
      id: string;
      flightNumber: string;
      departureAt: Date;
      arrivalAt: Date;
      status: PrismaFlightStatus;
      airline: { iataCode: string; name: string };
      route: {
        origin: { iataCode: string; city: string; timeZone: string };
        destination: { iataCode: string; city: string; timeZone: string };
      };
    }>,
  ): Promise<FlightMetrics[]> {
    if (flights.length === 0) return [];
    const ids = flights.map((flight) => flight.id);
    const [seatGroups, segments] = await Promise.all([
      this.prisma.flightSeat.groupBy({
        by: ['flightId', 'status'],
        where: { flightId: { in: ids } },
        _count: { _all: true },
      }),
      this.prisma.bookingSegment.findMany({
        where: { flightId: { in: ids }, booking: { status: BookingStatus.CONFIRMED } },
        select: { flightId: true, booking: { select: { id: true, totalCop: true } } },
      }),
    ]);

    const seats = new Map<string, FlightMetrics['seats']>();
    for (const flightId of ids) {
      seats.set(flightId, { total: 0, available: 0, held: 0, booked: 0 });
    }
    for (const group of seatGroups) {
      const row = seats.get(group.flightId);
      if (!row) continue;
      const count = group._count._all;
      row.total += count;
      if (group.status === 'AVAILABLE') row.available += count;
      if (group.status === 'HELD') row.held += count;
      if (group.status === 'BOOKED') row.booked += count;
    }

    const sales = new Map<string, { bookings: Set<string>; revenueCop: number }>();
    for (const segment of segments) {
      const current = sales.get(segment.flightId) ?? { bookings: new Set<string>(), revenueCop: 0 };
      if (!current.bookings.has(segment.booking.id)) {
        current.bookings.add(segment.booking.id);
        current.revenueCop += segment.booking.totalCop;
      }
      sales.set(segment.flightId, current);
    }

    return flights.map((flight) => {
      const row = seats.get(flight.id) ?? { total: 0, available: 0, held: 0, booked: 0 };
      const sold = sales.get(flight.id);
      return {
        flightId: flight.id,
        flightNumber: flight.flightNumber,
        airline: { code: flight.airline.iataCode, name: flight.airline.name },
        origin: flight.route.origin.iataCode,
        destination: flight.route.destination.iataCode,
        originCity: flight.route.origin.city,
        destinationCity: flight.route.destination.city,
        originTimeZone: flight.route.origin.timeZone,
        destinationTimeZone: flight.route.destination.timeZone,
        departureAt: flight.departureAt.toISOString(),
        arrivalAt: flight.arrivalAt.toISOString(),
        status: toStatus(flight.status),
        seats: row,
        occupancyPercent: row.total === 0 ? 0 : Math.round((row.booked / row.total) * 100),
        confirmedBookings: sold?.bookings.size ?? 0,
        revenueCop: sold?.revenueCop ?? 0,
      };
    });
  }
}

function toStatus(status: PrismaFlightStatus): FlightStatus {
  if (status === 'DELAYED') return FlightStatus.Delayed;
  if (status === 'CANCELLED') return FlightStatus.Cancelled;
  if (status === 'SOLD_OUT') return FlightStatus.SoldOut;
  return FlightStatus.Scheduled;
}
