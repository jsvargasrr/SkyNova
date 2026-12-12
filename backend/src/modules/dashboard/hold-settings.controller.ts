import { BadRequestException, Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { HoldDuration, maxHoldSeconds, minHoldSeconds } from '../inventory/infrastructure/hold-duration';
import { AdminAuthGuard } from './admin-auth.guard';

const durationSchema = z.object({
  seatHoldSeconds: z.number().int().min(minHoldSeconds).max(maxHoldSeconds),
});

@Controller('admin/settings')
@UseGuards(AdminAuthGuard)
export class HoldSettingsController {
  constructor(private readonly duration: HoldDuration) {}

  @Get()
  async read(): Promise<{ seatHoldSeconds: number }> {
    return { seatHoldSeconds: await this.duration.seconds() };
  }

  @Put('hold-duration')
  async update(@Body() body: unknown): Promise<{ seatHoldSeconds: number }> {
    const parsed = durationSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid hold duration');
    return { seatHoldSeconds: await this.duration.update(parsed.data.seatHoldSeconds) };
  }
}
