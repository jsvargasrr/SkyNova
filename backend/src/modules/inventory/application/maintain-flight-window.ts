import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { flightWindowDays, generateFlightWindow } from '../infrastructure/flight-window';

const LOCK_KEY = 90_214;

@Injectable()
export class MaintainFlightWindow {
  constructor(private readonly prisma: PrismaService) {}

  async execute(): Promise<number> {
    return this.prisma.$transaction(
      async (tx) => {
        const locked = await tx.$queryRaw<Array<{ locked: boolean }>>`
          SELECT pg_try_advisory_xact_lock(${LOCK_KEY}) AS locked
        `;
        if (!locked[0]?.locked) return 0;
        return generateFlightWindow(tx, flightWindowDays() + 1);
      },
      { maxWait: 10_000, timeout: 180_000 },
    );
  }
}
