import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { FlightMetricsQuery } from './flight-metrics.query';

const dateSchema = z.string().refine(isIsoDate);
const flightIdSchema = z.string().uuid();

@Controller('admin/flights')
export class DashboardController {
  constructor(private readonly metrics: FlightMetricsQuery) {}

  @Get()
  list(@Query('date') date: unknown) {
    const parsed = dateSchema.safeParse(firstString(date));
    if (!parsed.success) throw new BadRequestException('Invalid dashboard date');
    return this.metrics.forDate(parsed.data);
  }

  @Get(':flightId/metrics')
  async one(@Param('flightId') flightId: string) {
    const parsed = flightIdSchema.safeParse(flightId);
    if (!parsed.success) throw new BadRequestException('Invalid flight');
    const metrics = await this.metrics.forFlight(parsed.data);
    if (!metrics) throw new NotFoundException('Flight not found');
    return metrics;
  }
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
