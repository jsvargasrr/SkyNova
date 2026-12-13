import { Injectable } from '@nestjs/common';
import {
  PrismaFlightDealsRepository,
  type FlightDealRow,
} from '../infrastructure/prisma-flight-deals.repository';

export interface FlightDeal {
  flightId: string;
  flightNumber: string;
  originCode: string;
  originCity: string;
  destinationCode: string;
  destinationCity: string;
  departureAt: string;
  date: string;
  airline: string;
  amountCop: number;
  stops: 0;
}

export interface FlightDeals {
  offers: FlightDeal[];
  promos: FlightDeal[];
}

@Injectable()
export class ListFlightDeals {
  constructor(private readonly deals: PrismaFlightDealsRepository) {}

  async execute(): Promise<FlightDeals> {
    const rows = await this.deals.cheapestUpcoming();
    return {
      offers: rows
        .filter((row) => row.originCode === 'MDE' && row.destinationCode !== 'BOG')
        .sort(byFare)
        .map(toDeal),
      promos: rows
        .filter((row) => row.originCode === 'BOG' && row.destinationCode !== 'MDE')
        .sort(byFare)
        .map(toDeal),
    };
  }
}

function byFare(left: FlightDealRow, right: FlightDealRow): number {
  return (
    left.amountCop - right.amountCop || left.departureAt.getTime() - right.departureAt.getTime()
  );
}

function toDeal(row: FlightDealRow): FlightDeal {
  return {
    flightId: row.flightId,
    flightNumber: row.flightNumber,
    originCode: row.originCode,
    originCity: row.originCity,
    destinationCode: row.destinationCode,
    destinationCity: row.destinationCity,
    departureAt: row.departureAt.toISOString(),
    date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(row.departureAt),
    airline: row.airline,
    amountCop: Number(row.amountCop),
    stops: 0,
  };
}
