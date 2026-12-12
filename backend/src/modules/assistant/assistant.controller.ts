import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  ServiceUnavailableException,
} from '@nestjs/common';
import { z } from 'zod';
import { SearchFlights } from '../inventory/application/search-flights';
import { PrismaService } from '../../prisma/prisma.service';
import { interpretTrip } from './interpret-trip';

const textSchema = z.object({
  text: z.string().trim().min(3).max(400),
});

@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly searchFlights: SearchFlights,
  ) {}

  @Get()
  status() {
    return { enabled: assistantEnabled() };
  }

  @Post('search')
  async search(@Body() body: unknown) {
    if (!assistantEnabled()) throw new ServiceUnavailableException('Assistant is off');
    const parsed = textSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid assistant search');

    const airports = await this.prisma.airport.findMany({
      select: { iataCode: true, city: true, name: true },
    });
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(
      new Date(),
    );
    const understood = interpretTrip(parsed.data.text, airports, today);
    if (!understood) throw new BadRequestException('Trip not understood');

    const party = {
      adults: understood.adults,
      children: understood.children,
      infants: understood.infants,
    };
    const result = await this.searchFlights.execute({
      origin: understood.origin,
      destination: understood.destination,
      date: understood.date,
      ...party,
    });
    const returnResult = understood.returnDate
      ? await this.searchFlights.execute({
          origin: understood.destination,
          destination: understood.origin,
          date: understood.returnDate,
          ...party,
        })
      : null;
    return { enabled: true, understood, result, returnResult };
  }
}

export function assistantEnabled(): boolean {
  const file = readFileFlag();
  const raw = file ?? process.env.AI_ENABLED ?? 'false';
  return raw === 'true' || raw === '1';
}

function readFileFlag(): string | null {
  const path = resolve(__dirname, '../../../.env');
  if (!existsSync(path)) return null;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('AI_ENABLED=')) continue;
    return trimmed
      .slice('AI_ENABLED='.length)
      .trim()
      .replace(/^['"]|['"]$/g, '');
  }
  return null;
}
