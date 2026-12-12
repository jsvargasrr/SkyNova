import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { DashboardCharts } from '@skynova/shared';
import { z } from 'zod';
import { AdminAuthGuard } from './admin-auth.guard';
import { ChartsQuery } from './charts.query';

const dateSchema = z.string().refine(isIsoDate);

@Controller('admin/charts')
@UseGuards(AdminAuthGuard)
export class ChartsController {
  constructor(private readonly charts: ChartsQuery) {}

  @Get()
  list(@Query('date') date: unknown): Promise<DashboardCharts> {
    const parsed = dateSchema.safeParse(firstString(date));
    if (!parsed.success) throw new BadRequestException('Invalid dashboard date');
    return this.charts.forDate(parsed.data);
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
