import { PrismaClient, SeatStatus } from '@prisma/client';
import { MaintainFlightWindow } from '../src/modules/inventory/application/maintain-flight-window';
import {
  generateFlightWindow,
  todayInBogota,
} from '../src/modules/inventory/infrastructure/flight-window';
import { addCalendarDays, zonedTimeToUtc } from '../src/modules/inventory/infrastructure/zoned-time';
import type { PrismaService } from '../src/prisma/prisma.service';

describe('flight window', () => {
  const prisma = new PrismaClient();

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('fills the last searchable day and leaves an existing booking untouched', async () => {
    const booked = await prisma.flightSeat.findFirst({
      where: {
        seatNumber: '3C',
        status: SeatStatus.BOOKED,
        flight: { flightNumber: 'NV2100' },
      },
      select: { id: true, status: true, flightId: true },
    });
    if (!booked) throw new Error('Expected NV2100 seat 3C to stay booked');

    const maintain = new MaintainFlightWindow(prisma as PrismaService);
    const created = await maintain.execute();
    const again = await maintain.execute();
    expect(again).toBe(0);
    expect(created).toBeGreaterThanOrEqual(0);

    const lastDay = addCalendarDays(todayInBogota(), 90);
    const from = zonedTimeToUtc(lastDay, 0, 0, 'America/Bogota');
    const until = zonedTimeToUtc(addCalendarDays(lastDay, 1), 0, 0, 'America/Bogota');
    const flights = await prisma.flight.count({
      where: {
        flightNumber: 'NV2100',
        departureAt: { gte: from, lt: until },
      },
    });
    expect(flights).toBe(1);

    const stillBooked = await prisma.flightSeat.findUnique({
      where: { id: booked.id },
      select: { status: true },
    });
    expect(stillBooked?.status).toBe(SeatStatus.BOOKED);

    const repeat = await generateFlightWindow(prisma, 91);
    expect(repeat).toBe(0);
  }, 120000);
});
