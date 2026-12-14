import { Injectable } from '@nestjs/common';
import { Cabin, PassengerType, SeatStatus } from '@prisma/client';
import {
  FlightStatus,
  type AirportSummary,
  type FlightOffer,
  type FlightSearchResult,
} from '@skynova/shared';
import { PrismaService } from '../../../prisma/prisma.service';
import { FlightSearchRepository } from '../application/flight-search.repository';
import type { SearchFlightsQuery } from '../application/search-flights';
import { addCalendarDays, zonedTimeToUtc } from './zoned-time';

@Injectable()
export class PrismaFlightSearchRepository extends FlightSearchRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async search(query: SearchFlightsQuery): Promise<FlightSearchResult> {
    const [origin, destination] = await Promise.all([
      this.prisma.airport.findUnique({ where: { iataCode: query.origin } }),
      this.prisma.airport.findUnique({ where: { iataCode: query.destination } }),
    ]);

    const result: FlightSearchResult = {
      origin: origin ? toAirport(origin) : null,
      destination: destination ? toAirport(destination) : null,
      date: query.date,
      adults: query.adults,
      children: query.children,
      infants: query.infants,
      offers: [],
    };

    if (!origin || !destination) return result;

    const from = zonedTimeToUtc(query.date, 0, 0, origin.timeZone);
    const until = zonedTimeToUtc(addCalendarDays(query.date, 1), 0, 0, origin.timeZone);
    const flights = await this.prisma.flight.findMany({
      where: {
        departureAt: { gte: from, lt: until },
        route: { originId: origin.id, destinationId: destination.id },
      },
      include: {
        airline: true,
        route: true,
        fares: {
          where: { passengerType: PassengerType.ADULT, cabin: Cabin.ECONOMY },
        },
      },
      orderBy: { departureAt: 'asc' },
    });

    if (flights.length === 0) return result;

    const counts = await this.prisma.flightSeat.groupBy({
      by: ['flightId'],
      where: {
        flightId: { in: flights.map((flight) => flight.id) },
        status: SeatStatus.AVAILABLE,
      },
      _count: { _all: true },
    });
    const availableSeats = new Map(counts.map((row) => [row.flightId, row._count._all]));

    result.offers = flights.flatMap((flight) => {
      const fare = flight.fares[0];
      if (!fare) return [];
      const seats = availableSeats.get(flight.id) ?? 0;
      const offer: FlightOffer = {
        id: flight.id,
        flightNumber: flight.flightNumber,
        airline: { code: flight.airline.iataCode, name: flight.airline.name },
        departureAt: flight.departureAt.toISOString(),
        arrivalAt: flight.arrivalAt.toISOString(),
        durationMinutes: Math.max(
          1,
          Math.round((flight.arrivalAt.getTime() - flight.departureAt.getTime()) / 60_000),
        ),
        stops: flight.stops,
        status: toStatus(flight.status),
        availableSeats: seats,
        baggagePieces: fare.baggagePieces,
        amountCop: fare.amountCop,
        selectable:
          flight.departureAt.getTime() > Date.now() &&
          (flight.status === 'SCHEDULED' || flight.status === 'DELAYED') &&
          seats >= query.adults + query.children,
      };
      return [offer];
    });

    return result;
  }
}


function toAirport(airport: {
  iataCode: string;
  name: string;
  city: string;
  timeZone: string;
}): AirportSummary {
  return {
    iataCode: airport.iataCode,
    name: airport.name,
    city: airport.city,
    timeZone: airport.timeZone,
  };
}

function toStatus(status: string): FlightOffer['status'] {
  if (status === FlightStatus.Delayed) return FlightStatus.Delayed;
  if (status === FlightStatus.Cancelled) return FlightStatus.Cancelled;
  if (status === FlightStatus.SoldOut) return FlightStatus.SoldOut;
  return FlightStatus.Scheduled;
}
