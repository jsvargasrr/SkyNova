import { Injectable } from '@nestjs/common';
import { defaultSettings } from '@skynova/shared';
import { PrismaService } from '../../../prisma/prisma.service';

export const holdDurationKey = 'SEAT_HOLD_SECONDS';
export const minHoldSeconds = 60;
export const maxHoldSeconds = 1800;

@Injectable()
export class HoldDuration {
  constructor(private readonly prisma: PrismaService) {}

  async seconds(): Promise<number> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key: holdDurationKey } });
    return validSeconds(Number(row?.value)) ?? defaultSettings.seatHoldSeconds;
  }

  async update(seconds: number): Promise<number> {
    await this.prisma.systemSetting.upsert({
      where: { key: holdDurationKey },
      update: { value: String(seconds) },
      create: { key: holdDurationKey, value: String(seconds) },
    });
    return seconds;
  }
}

export function validSeconds(value: number): number | null {
  if (!Number.isInteger(value) || value < minHoldSeconds || value > maxHoldSeconds) return null;
  return value;
}
