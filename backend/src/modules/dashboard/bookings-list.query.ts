import { Injectable } from '@nestjs/common';
import { BookingStatus as PrismaBookingStatus } from '@prisma/client';
import { BookingStatus, type AdminBookingRow, type PaymentStatus } from '@skynova/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { addCalendarDays, zonedTimeToUtc } from '../inventory/infrastructure/zoned-time';

@Injectable()
export class BookingsListQuery {
  constructor(private readonly prisma: PrismaService) {}

  async forDate(date: string, status?: BookingStatus): Promise<AdminBookingRow[]> {
    const from = zonedTimeToUtc(date, 0, 0, 'America/Bogota');
    const until = zonedTimeToUtc(addCalendarDays(date, 1), 0, 0, 'America/Bogota');
    const bookings = await this.prisma.booking.findMany({
      where: {
        ...(status ? { status: status as PrismaBookingStatus } : {}),
        segments: { some: { flight: { departureAt: { gte: from, lt: until } } } },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        code: true,
        status: true,
        totalCop: true,
        contactEmail: true,
        createdAt: true,
        passengers: { select: { seatNumber: true, returnSeatNumber: true } },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { status: true },
        },
        segments: {
          select: {
            flight: {
              select: {
                id: true,
                flightNumber: true,
                departureAt: true,
                route: {
                  select: {
                    origin: { select: { iataCode: true } },
                    destination: { select: { iataCode: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    return bookings.map((booking) => {
      const segments = [...booking.segments]
        .map((segment) => segment.flight)
        .sort((left, right) => left.departureAt.getTime() - right.departureAt.getTime())
        .map((flight, index) => ({
          flightId: flight.id,
          flightNumber: flight.flightNumber,
          origin: flight.route.origin.iataCode,
          destination: flight.route.destination.iataCode,
          departureAt: flight.departureAt.toISOString(),
          seats: booking.passengers
            .map((passenger) => (index === 0 ? passenger.seatNumber : passenger.returnSeatNumber))
            .filter((seat): seat is string => Boolean(seat)),
        }));
      return {
        id: booking.id,
        code: booking.status === PrismaBookingStatus.CONFIRMED ? booking.code : null,
        status: booking.status as BookingStatus,
        totalCop: booking.totalCop,
        contactEmail: booking.contactEmail,
        createdAt: booking.createdAt.toISOString(),
        passengerCount: booking.passengers.length,
        paymentStatus: (booking.payments[0]?.status as PaymentStatus | undefined) ?? null,
        segments,
      };
    });
  }
}
