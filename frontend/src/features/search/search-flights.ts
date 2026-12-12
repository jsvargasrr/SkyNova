import type { FlightSearchResult } from '@skynova/shared';

export interface FlightSearchQuery {
  origin: string;
  destination: string;
  date: string;
}

export async function searchFlights(
  query: FlightSearchQuery,
  signal?: AbortSignal,
): Promise<FlightSearchResult> {
  const params = new URLSearchParams({
    origin: query.origin,
    destination: query.destination,
    date: query.date,
    adults: '1',
  });
  const response = await fetch(`/api/v1/flights?${params}`, { signal });
  if (!response.ok) {
    throw new Error('Flight search failed');
  }
  return response.json() as Promise<FlightSearchResult>;
}
