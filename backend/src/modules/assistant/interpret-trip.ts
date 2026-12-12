export interface TripAirport {
  iataCode: string;
  city: string;
  name: string;
}

export interface UnderstoodTrip {
  origin: string;
  destination: string;
  date: string;
  returnDate: string | null;
  adults: number;
  children: number;
  infants: number;
}

const months: Record<string, number> = {
  enero: 1,
  january: 1,
  janeiro: 1,
  febrero: 2,
  february: 2,
  fevereiro: 2,
  marzo: 3,
  march: 3,
  marco: 3,
  abril: 4,
  april: 4,
  mayo: 5,
  may: 5,
  maio: 5,
  junio: 6,
  june: 6,
  junho: 6,
  julio: 7,
  july: 7,
  julho: 7,
  agosto: 8,
  august: 8,
  septiembre: 9,
  setiembre: 9,
  september: 9,
  setembro: 9,
  octubre: 10,
  october: 10,
  outubro: 10,
  noviembre: 11,
  november: 11,
  novembro: 11,
  diciembre: 12,
  december: 12,
  dezembro: 12,
  dic: 12,
  dec: 12,
  dez: 12,
};

export function interpretTrip(
  text: string,
  airports: TripAirport[],
  today: string,
): UnderstoodTrip | null {
  const normalized = strip(text);
  const places = mentionAirports(normalized, airports);
  if (places.length < 2 || places[0]?.iataCode === places[1]?.iataCode) return null;
  const dates = mentionDates(normalized, today);
  const date = dates[0];
  if (!date || !places[0] || !places[1]) return null;
  const roundTrip = /\b(ida y vuelta|round trip|ida e volta)\b/.test(normalized);
  const returnDate = dates[1] ?? null;
  if (roundTrip && !returnDate) return null;
  if (returnDate && returnDate < date) return null;

  const adults = count(normalized, ['adultos', 'adulto', 'adults', 'adult']) ?? 1;
  const children =
    count(normalized, ['ninos', 'nino', 'children', 'child', 'criancas', 'crianca']) ?? 0;
  const infants = count(normalized, ['bebes', 'bebe', 'infants', 'infant']) ?? 0;
  if (adults < 1 || infants > adults || adults + children + infants > 9) return null;

  return {
    origin: places[0].iataCode,
    destination: places[1].iataCode,
    date,
    returnDate,
    adults,
    children,
    infants,
  };
}

function mentionAirports(text: string, airports: TripAirport[]): TripAirport[] {
  const hits: Array<{ index: number; airport: TripAirport }> = [];
  for (const airport of airports) {
    const city = strip(airport.city);
    const name = strip(airport.name);
    const code = airport.iataCode.toLowerCase();
    const cityAt = text.indexOf(city);
    const nameAt = name.length > 3 ? text.indexOf(name) : -1;
    const codeAt = text.search(new RegExp(`\\b${code}\\b`));
    const index = [cityAt, nameAt, codeAt].filter((value) => value >= 0).sort((a, b) => a - b)[0];
    if (index === undefined) continue;
    hits.push({ index, airport });
  }
  hits.sort(
    (left, right) =>
      left.index - right.index || right.airport.city.length - left.airport.city.length,
  );
  const unique: TripAirport[] = [];
  for (const hit of hits) {
    if (unique.some((airport) => airport.iataCode === hit.airport.iataCode)) continue;
    unique.push(hit.airport);
  }
  return unique;
}

function mentionDates(text: string, today: string): string[] {
  const found: Array<{ index: number; date: string }> = [];
  for (const match of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const iso = `${match[1]}-${match[2]}-${match[3]}`;
    if (isIsoDate(iso)) found.push({ index: match.index ?? 0, date: iso });
  }
  const monthPattern = Object.keys(months)
    .sort((left, right) => right.length - left.length)
    .join('|');
  for (const match of text.matchAll(
    new RegExp(`\\b(\\d{1,2})\\s*(?:de\\s+)?(${monthPattern})\\b`, 'g'),
  )) {
    const date = calendarDate(Number(match[1]), months[match[2] ?? ''] ?? 0, today);
    if (date) found.push({ index: match.index ?? 0, date });
  }
  for (const match of text.matchAll(new RegExp(`\\b(${monthPattern})\\s+(\\d{1,2})\\b`, 'g'))) {
    const date = calendarDate(Number(match[2]), months[match[1] ?? ''] ?? 0, today);
    if (date) found.push({ index: match.index ?? 0, date });
  }
  const relative: Record<string, number> = {
    hoy: 0,
    today: 0,
    hoje: 0,
    manana: 1,
    tomorrow: 1,
    amanha: 1,
  };
  for (const [word, offset] of Object.entries(relative)) {
    const index = text.search(new RegExp(`\\b${word}\\b`));
    if (index >= 0) found.push({ index, date: addDays(today, offset) });
  }
  found.sort((left, right) => left.index - right.index);
  const dates: string[] = [];
  for (const item of found) {
    if (!dates.includes(item.date)) dates.push(item.date);
  }
  return dates;
}

function count(text: string, words: string[]): number | null {
  const pattern = words.join('|');
  const numbered = text.match(new RegExp(`\\b(\\d+)\\s*(?:${pattern})\\b`));
  if (numbered?.[1]) return Number(numbered[1]);
  const article = text.match(new RegExp(`\\b(?:un|una|one|um|uma)\\s+(?:${pattern})\\b`));
  if (article) return 1;
  return null;
}

function calendarDate(day: number, month: number, today: string): string | null {
  if (month < 1 || day < 1 || day > 31) return null;
  const year = Number(today.slice(0, 4));
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (!isIsoDate(iso)) return null;
  return iso < today ? `${year + 1}-${iso.slice(5)}` : iso;
}

function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function strip(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}
