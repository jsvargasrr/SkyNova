import { Injectable } from '@nestjs/common';
import type { FlightSearchResult } from '@skynova/shared';
import { FlightSearchRepository } from './flight-search.repository';

export interface SearchFlightsQuery {
  origin: string;
  destination: string;
  date: string;
  adults: number;
  children: number;
  infants: number;
}

@Injectable()
export class SearchFlights {
  constructor(private readonly flights: FlightSearchRepository) {}

  execute(query: SearchFlightsQuery): Promise<FlightSearchResult> {
    return this.flights.search(query);
  }
}
