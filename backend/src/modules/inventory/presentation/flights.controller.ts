import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { ListFlightDeals } from '../application/list-flight-deals';
import { SearchFlights } from '../application/search-flights';

const iata = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{3}$/)
  .transform((value) => value.toUpperCase());

const searchSchema = z
  .object({
    origin: iata,
    destination: iata,
    date: z.string().refine(isIsoDate),
    adults: count(1, 9, 1),
    children: count(0, 8, 0),
    infants: count(0, 9, 0),
  })
  .refine((value) => value.origin !== value.destination)
  .refine((value) => value.adults + value.children + value.infants <= 9)
  .refine((value) => value.infants <= value.adults);

@Controller('flights')
export class FlightsController {
  constructor(
    private readonly searchFlights: SearchFlights,
    private readonly listFlightDeals: ListFlightDeals,
  ) {}

  @Get('deals')
  deals() {
    return this.listFlightDeals.execute();
  }

  @Get()
  search(@Query() query: Record<string, unknown>) {
    const parsed = searchSchema.safeParse({
      origin: firstString(query.origin),
      destination: firstString(query.destination),
      date: firstString(query.date),
      adults: firstString(query.adults),
      children: firstString(query.children),
      infants: firstString(query.infants),
    });
    if (!parsed.success) {
      throw new BadRequestException('Invalid flight search');
    }
    return this.searchFlights.execute(parsed.data);
  }
}

function count(min: number, max: number, fallback: number) {
  return z
    .string()
    .optional()
    .transform((value) => (value === undefined || value === '' ? fallback : Number(value)))
    .pipe(z.number().int().min(min).max(max));
}

function firstString(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}
