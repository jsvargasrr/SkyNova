import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FlightStatus, type AdminFlightDetail } from '@skynova/shared';
import { z } from 'zod';
import { AdminAuthGuard } from './admin-auth.guard';
import { ChangeFlightStatus, FlightStatusConflictError } from './change-flight-status';
import { FlightDetailQuery } from './flight-detail.query';
import { FlightMetricsQuery } from './flight-metrics.query';

const dateSchema = z.string().refine(isIsoDate);
const flightIdSchema = z.string().uuid();

const statusSchema = z.object({
  status: z.enum([FlightStatus.Delayed, FlightStatus.Cancelled, FlightStatus.Scheduled]),
});

@Controller('admin/flights')
@UseGuards(AdminAuthGuard)
export class DashboardController {
  constructor(
    private readonly metrics: FlightMetricsQuery,
    private readonly detail: FlightDetailQuery,
    private readonly changeStatus: ChangeFlightStatus,
  ) {}

  @Get()
  list(@Query('date') date: unknown) {
    const parsed = dateSchema.safeParse(firstString(date));
    if (!parsed.success) throw new BadRequestException('Invalid dashboard date');
    return this.metrics.forDate(parsed.data);
  }

  @Get(':flightId')
  async detailOf(@Param('flightId') flightId: string): Promise<AdminFlightDetail> {
    const parsed = flightIdSchema.safeParse(flightId);
    if (!parsed.success) throw new BadRequestException('Invalid flight');
    const detail = await this.detail.forFlight(parsed.data);
    if (!detail) throw new NotFoundException('Flight not found');
    return detail;
  }

  @Get(':flightId/metrics')
  async one(@Param('flightId') flightId: string) {
    const parsed = flightIdSchema.safeParse(flightId);
    if (!parsed.success) throw new BadRequestException('Invalid flight');
    const metrics = await this.metrics.forFlight(parsed.data);
    if (!metrics) throw new NotFoundException('Flight not found');
    return metrics;
  }

  @Post(':flightId/status')
  async change(@Param('flightId') flightId: string, @Body() body: unknown) {
    const parsedId = flightIdSchema.safeParse(flightId);
    const parsedBody = statusSchema.safeParse(body);
    if (!parsedId.success || !parsedBody.success) {
      throw new BadRequestException('Invalid flight status');
    }
    try {
      const metrics = await this.changeStatus.execute(parsedId.data, parsedBody.data.status);
      if (!metrics) throw new NotFoundException('Flight not found');
      return metrics;
    } catch (error) {
      if (error instanceof FlightStatusConflictError) {
        throw new ConflictException('Flight status cannot change');
      }
      throw error;
    }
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
