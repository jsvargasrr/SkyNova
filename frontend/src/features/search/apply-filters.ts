import type { FlightOffer } from '@skynova/shared';

export type SortKey = 'recommended' | 'price' | 'direct';
export type DayPeriod = 'morning' | 'afternoon';

export interface OfferFilters {
  stops: number[];
  airlines: string[];
  periods: DayPeriod[];
  priceMin: number;
  priceMax: number;
  durationMin: number;
  durationMax: number;
}

export function initialFilters(offers: FlightOffer[]): OfferFilters {
  const prices = offers.map((offer) => offer.amountCop);
  const durations = offers.map((offer) => offer.durationMinutes);
  return {
    stops: [],
    airlines: [],
    periods: [],
    priceMin: prices.length > 0 ? Math.min(...prices) : 0,
    priceMax: prices.length > 0 ? Math.max(...prices) : 0,
    durationMin: durations.length > 0 ? Math.min(...durations) : 0,
    durationMax: durations.length > 0 ? Math.max(...durations) : 0,
  };
}

export function applyFilters(
  offers: FlightOffer[],
  filters: OfferFilters,
  sort: SortKey,
  timeZone: string,
): FlightOffer[] {
  const visible = offers.filter((offer) => {
    if (filters.stops.length > 0 && !filters.stops.includes(offer.stops)) return false;
    if (filters.airlines.length > 0 && !filters.airlines.includes(offer.airline.code)) return false;
    if (filters.periods.length > 0 && !filters.periods.includes(periodOf(offer, timeZone))) {
      return false;
    }
    if (offer.amountCop < filters.priceMin || offer.amountCop > filters.priceMax) return false;
    if (
      offer.durationMinutes < filters.durationMin ||
      offer.durationMinutes > filters.durationMax
    ) {
      return false;
    }
    return true;
  });

  return visible.sort((left, right) => {
    if (sort === 'price') {
      return left.amountCop - right.amountCop || left.departureAt.localeCompare(right.departureAt);
    }
    if (sort === 'direct') {
      return left.stops - right.stops || left.amountCop - right.amountCop;
    }
    return left.departureAt.localeCompare(right.departureAt);
  });
}

export function periodOf(offer: FlightOffer, timeZone: string): DayPeriod {
  const hour = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hourCycle: 'h23',
    timeZone,
  }).format(new Date(offer.departureAt));
  return Number(hour) < 12 ? 'morning' : 'afternoon';
}

export function countStops(offers: FlightOffer[], stops: number): number {
  return offers.filter((offer) => offer.stops === stops).length;
}

export function countPeriod(offers: FlightOffer[], period: DayPeriod, timeZone: string): number {
  return offers.filter((offer) => periodOf(offer, timeZone) === period).length;
}

export function cheapestByAirline(offers: FlightOffer[]): Array<{
  code: string;
  name: string;
  amountCop: number;
}> {
  const cheapest = new Map<string, { code: string; name: string; amountCop: number }>();
  for (const offer of offers) {
    const current = cheapest.get(offer.airline.code);
    if (!current || offer.amountCop < current.amountCop) {
      cheapest.set(offer.airline.code, {
        code: offer.airline.code,
        name: offer.airline.name,
        amountCop: offer.amountCop,
      });
    }
  }
  return [...cheapest.values()].sort((left, right) => left.amountCop - right.amountCop);
}

export function toggleValue<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}
