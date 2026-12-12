import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { FlightStatus, PrismaClient, SeatStatus } from '@prisma/client';
import request from 'supertest';
import { createApp } from './create-app';

describe('seat hold', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('lets one owner hold a free seat and rejects the other with 409', async () => {
    const live = await request(app.getHttpServer()).get('/api/v1/health');
    expect(live.status).toBe(200);
    expect(live.body.status).toBe('ok');
    expect(live.headers['x-content-type-options']).toBe('nosniff');
    expect(live.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(live.headers['x-powered-by']).toBeUndefined();
    expect(live.headers['x-correlation-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(live.body.correlationId).toBeUndefined();

    const echoed = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-correlation-id', 'demo-trace-01');
    expect(echoed.status).toBe(200);
    expect(echoed.headers['x-correlation-id']).toBe('demo-trace-01');

    const replaced = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-correlation-id', 'bad id');
    expect(replaced.status).toBe(200);
    expect(replaced.headers['x-correlation-id']).not.toBe('bad id');
    expect(replaced.headers['x-correlation-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );

    const ready = await request(app.getHttpServer()).get('/api/v1/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe('ok');
    expect(ready.body.database).toBe('up');
    expect(JSON.stringify(ready.body)).not.toContain('postgresql://');

    const missing = await request(app.getHttpServer()).get('/api/v1/missing');
    expect(missing.status).toBe(404);
    expect(missing.body.statusCode).toBe(404);
    expect(missing.body.error).toBe('Not Found');
    expect(typeof missing.body.message).toBe('string');
    expect(missing.body.path).toBe('/api/v1/missing');
    expect(typeof missing.body.timestamp).toBe('string');
    expect(missing.body.correlationId).toBe(missing.headers['x-correlation-id']);
    expect(missing.body.stack).toBeUndefined();

    const samePlace = await request(app.getHttpServer()).get('/api/v1/flights').query({
      origin: 'BOG',
      destination: 'BOG',
      date: '2026-12-12',
      adults: '1',
    });
    expect(samePlace.status).toBe(400);
    expect(samePlace.body).toMatchObject({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Invalid flight search',
    });
    expect(JSON.stringify(samePlace.body)).not.toContain('postgresql://');

    const docs = await request(app.getHttpServer()).get('/api/docs');
    expect(docs.status).toBe(200);
    expect(docs.headers['content-type']).toMatch(/html/);
    expect(docs.text).toContain('SkyNova API');

    const spec = await request(app.getHttpServer()).get('/api/docs-json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.0.3');
    expect(spec.body.paths['/api/v1/health']).toBeDefined();
    expect(spec.body.paths['/api/v1/flights']).toBeDefined();
    expect(spec.body.paths['/api/v1/admin/session']).toBeDefined();
    expect(spec.headers['x-correlation-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );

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
    if (!seat) throw new Error('No available seat');

    const firstOwner = randomUUID();
    const secondOwner = randomUUID();
    const path = `/api/v1/flights/${seat.flightId}/seats/${seat.seatNumber}/hold`;

    const [first, second] = await Promise.all([
      request(app.getHttpServer()).post(path).set('x-skynova-owner', firstOwner).send({}),
      request(app.getHttpServer()).post(path).set('x-skynova-owner', secondOwner).send({}),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const winner = first.status === 201 ? first : second;
    const winnerOwner = first.status === 201 ? firstOwner : secondOwner;
    const holdId = (winner.body as { holdId: string }).holdId;

    const stored = await prisma.flightSeat.findUnique({
      where: { flightId_seatNumber: { flightId: seat.flightId, seatNumber: seat.seatNumber } },
      select: { status: true },
    });
    expect(stored?.status).toBe(SeatStatus.HELD);

    const released = await request(app.getHttpServer())
      .delete(`/api/v1/holds/${holdId}`)
      .set('x-skynova-owner', winnerOwner);
    expect(released.status).toBe(200);

    const free = await prisma.flightSeat.findUnique({
      where: { flightId_seatNumber: { flightId: seat.flightId, seatNumber: seat.seatNumber } },
      select: { status: true },
    });
    expect(free?.status).toBe(SeatStatus.AVAILABLE);
  });
});
