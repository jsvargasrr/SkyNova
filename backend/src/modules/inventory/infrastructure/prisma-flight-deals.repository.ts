import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

export interface FlightDealRow {
  flightId: string;
  flightNumber: string;
  departureAt: Date;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  airline: string;
  amountCop: number;
}

@Injectable()
export class PrismaFlightDealsRepository {
  constructor(private readonly prisma: PrismaService) {}

  cheapestUpcoming(): Promise<FlightDealRow[]> {
    return this.prisma.$queryRaw<FlightDealRow[]>`
      SELECT DISTINCT ON (o.iata_code, d.iata_code)
        f.id AS "flightId",
        f.flight_number AS "flightNumber",
        f.departure_at AS "departureAt",
        o.iata_code AS "originCode",
        o.city AS "originCity",
        d.iata_code AS "destinationCode",
        d.city AS "destinationCity",
        a.name AS "airline",
        fare.amount_cop AS "amountCop"
      FROM flights f
      JOIN routes r ON r.id = f.route_id
      JOIN airports o ON o.id = r.origin_id
      JOIN airports d ON d.id = r.destination_id
      JOIN airlines a ON a.id = f.airline_id
      JOIN flight_fares fare
        ON fare.flight_id = f.id
        AND fare.passenger_type = 'ADULT'
        AND fare.cabin = 'ECONOMY'
      WHERE f.departure_at > NOW()
        AND f.stops = 0
        AND f.status IN ('SCHEDULED', 'DELAYED')
        AND o.iata_code IN ('BOG', 'MDE')
        AND EXISTS (
          SELECT 1
          FROM flight_seats s
          WHERE s.flight_id = f.id
            AND s.status = 'AVAILABLE'
        )
      ORDER BY o.iata_code, d.iata_code, fare.amount_cop, f.departure_at
    `;
  }
}
