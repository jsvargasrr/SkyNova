import type { FlightSearchResult } from '@skynova/shared';
import type { SearchFlightsQuery } from './search-flights';

export abstract class FlightSearchRepository {
  abstract search(query: SearchFlightsQuery): Promise<FlightSearchResult>;
}
