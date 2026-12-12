import type { PlaceRecord } from '@skynova/shared';
import type { Locale } from '@/i18n';
import enUrl from '../../../../shared/src/data/places/en.json?url';
import esUrl from '../../../../shared/src/data/places/es.json?url';
import ptUrl from '../../../../shared/src/data/places/pt.json?url';

const urls: Record<Locale, string> = {
  es: esUrl,
  en: enUrl,
  pt: ptUrl,
};

const cache = new Map<Locale, Promise<PlaceRecord[]>>();

export function loadPlaces(locale: string): Promise<PlaceRecord[]> {
  const key: Locale = locale === 'en' || locale === 'pt' ? locale : 'es';
  const cached = cache.get(key);
  if (cached) return cached;

  const pending = fetch(urls[key])
    .then((response) => {
      if (!response.ok) throw new Error('Place catalog unavailable');
      return response.json() as Promise<PlaceRecord[]>;
    })
    .catch((error: unknown) => {
      cache.delete(key);
      throw error;
    });
  cache.set(key, pending);
  return pending;
}

export function placeLabel(places: PlaceRecord[], code: string): string {
  const match =
    places.find((place) => place.code === code && place.type === 'airport') ??
    places.find((place) => place.code === code);
  return match ? `${match.name} (${match.code})` : code;
}

export function filterPlaces(places: PlaceRecord[], query: string): PlaceRecord[] {
  const folded = fold(query.trim());
  if (folded.length < 3) return [];

  return places
    .map((place) => ({ place, rank: rankPlace(place, folded) }))
    .filter((entry) => entry.rank < 5)
    .sort(
      (left, right) =>
        left.rank - right.rank || left.place.name.localeCompare(right.place.name, 'es'),
    )
    .slice(0, 8)
    .map((entry) => entry.place);
}

function rankPlace(place: PlaceRecord, query: string): number {
  const code = place.code.toLowerCase();
  const name = fold(place.name);
  const airportBias = place.type === 'airport' ? 0 : 0.1;
  if (code === query) return airportBias;
  if (code.startsWith(query)) return 1 + airportBias;
  if (name.startsWith(query)) return 2 + airportBias;
  if (name.includes(query)) return 3 + airportBias;
  if (code.includes(query)) return 4 + airportBias;
  return 5;
}

function fold(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
