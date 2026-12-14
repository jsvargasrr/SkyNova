import { readParty, type Party } from '@/features/home/party';

export interface TripQuery {
  origin: string;
  destination: string;
  date: string;
  returnDate: string;
  party: Party;
  flightId: string;
  outboundFlightId: string;
  holdId: string;
}

export function readTrip(params: URLSearchParams): TripQuery | null {
  const origin = (params.get('origin') ?? '').toUpperCase();
  const destination = (params.get('destination') ?? '').toUpperCase();
  const date = params.get('date') ?? '';
  const returnDate = params.get('returnDate') ?? '';
  const flightId = params.get('flightId') ?? '';
  const party = readParty(params);
  if (!party || !isIata(origin) || !isIata(destination) || origin === destination || !isIsoDate(date)) {
    return null;
  }
  if (flightId.length === 0) return null;
  if (returnDate !== '' && (!isIsoDate(returnDate) || returnDate < date)) return null;
  return {
    origin,
    destination,
    date,
    returnDate,
    party,
    flightId,
    outboundFlightId: params.get('outboundFlightId') ?? '',
    holdId: params.get('holdId') ?? '',
  };
}

export function resultsPath(trip: Omit<TripQuery, 'flightId'>): string {
  const params = sharedParams(trip);
  if (trip.outboundFlightId && trip.holdId) {
    params.set('outboundFlightId', trip.outboundFlightId);
    params.set('holdId', trip.holdId);
  }
  return `/buscar?${params.toString()}`;
}

export function seatsPath(trip: TripQuery): string {
  const params = sharedParams(trip);
  params.set('flightId', trip.flightId);
  if (trip.outboundFlightId && trip.holdId) {
    params.set('outboundFlightId', trip.outboundFlightId);
    params.set('holdId', trip.holdId);
  }
  return `/asientos?${params.toString()}`;
}

function sharedParams(trip: Omit<TripQuery, 'flightId' | 'outboundFlightId' | 'holdId'>): URLSearchParams {
  const params = new URLSearchParams({
    origin: trip.origin,
    destination: trip.destination,
    date: trip.date,
    adults: String(trip.party.adults),
    children: String(trip.party.children),
    infants: String(trip.party.infants),
  });
  if (trip.returnDate) params.set('returnDate', trip.returnDate);
  return params;
}

function isIata(value: string): boolean {
  return /^[A-Z0-9]{3}$/.test(value);
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}
