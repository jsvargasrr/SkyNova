import type { FlightSearchResult } from '@skynova/shared';
import type { Party } from '@/features/home/party';

export interface FlightSearchQuery {
  origin: string;
  destination: string;
  date: string;
  party: Party;
}

export async function searchFlights(
  query: FlightSearchQuery,
  signal?: AbortSignal,
): Promise<FlightSearchResult> {
  const params = new URLSearchParams({
    origin: query.origin,
    destination: query.destination,
    date: query.date,
    adults: String(query.party.adults),
    children: String(query.party.children),
    infants: String(query.party.infants),
  });
  const response = await fetch(`/api/v1/flights?${params}`, { signal });
  if (!response.ok) {
    throw new Error('Flight search failed');
  }
  return response.json() as Promise<FlightSearchResult>;
}
