import { randomUUID } from 'node:crypto';
import { FlightStatus, PrismaClient, SeatStatus } from '@prisma/client';

const REQUESTS = 100;
const base = process.env.API_BASE ?? 'http://localhost:3000';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const seat = await prisma.flightSeat.findFirst({
      where: {
        status: SeatStatus.AVAILABLE,
        flight: {
          status: { in: [FlightStatus.SCHEDULED, FlightStatus.DELAYED] },
          departureAt: { gt: new Date() },
        },
      },
      select: { flightId: true, seatNumber: true },
    });
    if (!seat) throw new Error('No available seat on a scheduled flight');

    const owners = Array.from({ length: REQUESTS }, () => randomUUID());
    const started = Date.now();
    const results = await Promise.all(
      owners.map(async (owner) => {
        const response = await fetch(
          `${base}/api/v1/flights/${seat.flightId}/seats/${seat.seatNumber}/hold`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              'x-skynova-owner': owner,
            },
            body: '{}',
          },
        );
        return { status: response.status, owner, body: await response.text() };
      }),
    );

    const counts = new Map<number, number>();
    for (const result of results) counts.set(result.status, (counts.get(result.status) ?? 0) + 1);

    const stored = await prisma.flightSeat.findMany({
      where: { flightId: seat.flightId, seatNumber: seat.seatNumber },
      select: { status: true, holdId: true },
    });
    const holdId = stored[0]?.holdId;
    const holds = holdId ? await prisma.seatHold.count({ where: { id: holdId } }) : 0;
    const winner = results.find((result) => result.status === 201);
    const report = {
      flightId: seat.flightId,
      seatNumber: seat.seatNumber,
      elapsedMs: Date.now() - started,
      counts: Object.fromEntries(counts),
      seatRows: stored.length,
      seatStatus: stored[0]?.status ?? null,
      holdId: stored[0]?.holdId ?? null,
      holds,
    };
    console.log(JSON.stringify(report, null, 2));

    if (winner) {
      const parsed = JSON.parse(winner.body) as { holdId?: string };
      if (parsed.holdId) {
        const released = await fetch(`${base}/api/v1/holds/${parsed.holdId}`, {
          method: 'DELETE',
          headers: { 'x-skynova-owner': winner.owner },
        });
        console.log(`released ${released.status}`);
      }
    }

    const passed =
      results.length === REQUESTS &&
      counts.get(201) === 1 &&
      counts.get(409) === REQUESTS - 1 &&
      (counts.get(500) ?? 0) === 0 &&
      [...counts.keys()].every((status) => status === 201 || status === 409) &&
      stored.length === 1 &&
      stored[0]?.status === SeatStatus.HELD &&
      holds === 1;
    if (!passed) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
