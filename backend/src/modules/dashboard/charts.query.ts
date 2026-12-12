import { Injectable } from '@nestjs/common';
import { BookingStatus as PrismaBookingStatus, PaymentStatus } from '@prisma/client';
import {
  BookingStatus,
  FlightStatus,
  type DashboardCharts,
  type FlightMetrics,
} from '@skynova/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { addCalendarDays, zonedTimeToUtc } from '../inventory/infrastructure/zoned-time';
import { FlightMetricsQuery } from './flight-metrics.query';

const salesDays = 14;
const topDestinations = 8;

@Injectable()
export class ChartsQuery {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: FlightMetricsQuery,
  ) {}

  async forDate(date: string): Promise<DashboardCharts> {
    const flights = await this.metrics.forDate(date);
    const [salesByDay, bookingsByStatus] = await Promise.all([
      this.salesByDay(date),
      this.bookingsByStatus(date),
    ]);
    return {
      date,
      occupancyByFlight: flights.map((flight) => ({
        label: `${flight.flightNumber} ${flight.origin}–${flight.destination}`,
        occupancyPercent: flight.occupancyPercent,
      })),
      salesByDay,
      flightStatus: countFlightStatus(flights),
      topDestinations: countDestinations(flights),
      bookingsByStatus,
    };
  }

  private async salesByDay(date: string): Promise<DashboardCharts['salesByDay']> {
    const start = addCalendarDays(date, 1 - salesDays);
    const from = zonedTimeToUtc(start, 0, 0, 'America/Bogota');
    const until = zonedTimeToUtc(addCalendarDays(date, 1), 0, 0, 'America/Bogota');
    const payments = await this.prisma.payment.findMany({
      where: {
        status: PaymentStatus.APPROVED,
        createdAt: { gte: from, lt: until },
        booking: { status: PrismaBookingStatus.CONFIRMED },
      },
      select: { bookingId: true, createdAt: true, booking: { select: { totalCop: true } } },
      orderBy: { createdAt: 'asc' },
    });

    const revenue = new Map<string, number>();
    const seen = new Set<string>();
    for (let offset = 0; offset < salesDays; offset += 1) {
      revenue.set(addCalendarDays(start, offset), 0);
    }
    for (const payment of payments) {
      if (seen.has(payment.bookingId)) continue;
      seen.add(payment.bookingId);
      const day = bogotaDate(payment.createdAt);
      revenue.set(day, (revenue.get(day) ?? 0) + payment.booking.totalCop);
    }
    return [...revenue.entries()].map(([day, revenueCop]) => ({ date: day, revenueCop }));
  }

  private async bookingsByStatus(date: string): Promise<DashboardCharts['bookingsByStatus']> {
    const from = zonedTimeToUtc(date, 0, 0, 'America/Bogota');
    const until = zonedTimeToUtc(addCalendarDays(date, 1), 0, 0, 'America/Bogota');
    const segments = await this.prisma.bookingSegment.findMany({
      where: { flight: { departureAt: { gte: from, lt: until } } },
      select: { bookingId: true, booking: { select: { status: true } } },
    });
    const counts = new Map<BookingStatus, number>(
      Object.values(BookingStatus).map((status) => [status, 0]),
    );
    const seen = new Set<string>();
    for (const segment of segments) {
      if (seen.has(segment.bookingId)) continue;
      seen.add(segment.bookingId);
      const status = segment.booking.status as BookingStatus;
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
    return [...counts.entries()].map(([status, count]) => ({ status, count }));
  }
}

function countFlightStatus(flights: FlightMetrics[]): DashboardCharts['flightStatus'] {
  const counts = new Map<FlightStatus, number>(
    Object.values(FlightStatus).map((status) => [status, 0]),
  );
  for (const flight of flights) {
    counts.set(flight.status, (counts.get(flight.status) ?? 0) + 1);
  }
  return [...counts.entries()].map(([status, count]) => ({ status, count }));
}

function countDestinations(flights: FlightMetrics[]): DashboardCharts['topDestinations'] {
  const seats = new Map<string, number>();
  for (const flight of flights) {
    seats.set(flight.destination, (seats.get(flight.destination) ?? 0) + flight.seats.booked);
  }
  return [...seats.entries()]
    .map(([destination, bookedSeats]) => ({ destination, bookedSeats }))
    .sort((left, right) => right.bookedSeats - left.bookedSeats || left.destination.localeCompare(right.destination))
    .slice(0, topDestinations);
}

function bogotaDate(value: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(value);
}
