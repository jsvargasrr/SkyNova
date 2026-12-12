import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { FlightStatus, PrismaClient, SeatStatus } from '@prisma/client';
import request from 'supertest';
import { readAdminSettings } from '../src/modules/dashboard/admin-auth';
import { createApp } from './create-app';

describe('admin session', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('hides occupancy until the demo admin signs in', async () => {
    const settings = readAdminSettings();
    if (!settings.configured) throw new Error('Admin auth is not configured');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(
      new Date(),
    );

    const open = await request(app.getHttpServer()).get('/api/v1/admin/flights').query({
      date: today,
    });
    expect(open.status).toBe(401);

    const denied = await request(app.getHttpServer())
      .post('/api/v1/admin/session')
      .send({ username: settings.user, password: 'wrong-password' });
    expect(denied.status).toBe(401);

    const session = await request(app.getHttpServer())
      .post('/api/v1/admin/session')
      .send({ username: settings.user, password: settings.password });
    expect(session.status).toBe(201);
    expect(typeof session.body.token).toBe('string');

    const listed = await request(app.getHttpServer())
      .get('/api/v1/admin/flights')
      .query({ date: today })
      .set('authorization', `Bearer ${session.body.token}`);
    expect(listed.status).toBe(200);
    expect(Array.isArray(listed.body)).toBe(true);

    const closedCharts = await request(app.getHttpServer()).get('/api/v1/admin/charts').query({
      date: today,
    });
    expect(closedCharts.status).toBe(401);

    const charts = await request(app.getHttpServer())
      .get('/api/v1/admin/charts')
      .query({ date: today })
      .set('authorization', `Bearer ${session.body.token}`);
    expect(charts.status).toBe(200);
    expect(charts.body.date).toBe(today);
    expect(charts.body.occupancyByFlight).toHaveLength(listed.body.length);
    expect(charts.body.salesByDay).toHaveLength(14);
    expect(charts.body.flightStatus).toEqual(
      expect.arrayContaining([expect.objectContaining({ status: 'SCHEDULED' })]),
    );

    const closed = await request(app.getHttpServer()).get('/api/v1/admin/activity');
    expect(closed.status).toBe(401);

    const flightId = (listed.body as Array<{ flightId: string }>)[0]?.flightId;
    if (!flightId) throw new Error('No flight');
    const closedDetail = await request(app.getHttpServer()).get(`/api/v1/admin/flights/${flightId}`);
    expect(closedDetail.status).toBe(401);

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
    const owner = randomUUID();
    const held = await request(app.getHttpServer())
      .post(`/api/v1/flights/${seat.flightId}/seats/${seat.seatNumber}/hold`)
      .set('x-skynova-owner', owner)
      .send({});
    expect(held.status).toBe(201);

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/admin/flights/${seat.flightId}`)
      .set('authorization', `Bearer ${session.body.token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.seats).toHaveLength(108);
    expect(JSON.stringify(detail.body)).not.toContain('holdId');
    expect(
      (detail.body.holds as Array<{ seatNumber: string; expiresAt: string }>).some(
        (hold) => hold.seatNumber === seat.seatNumber && Date.parse(hold.expiresAt) > Date.now(),
      ),
    ).toBe(true);

    let recorded = false;
    for (let attempt = 0; attempt < 10 && !recorded; attempt += 1) {
      const activity = await request(app.getHttpServer())
        .get('/api/v1/admin/activity')
        .set('authorization', `Bearer ${session.body.token}`);
      expect(activity.status).toBe(200);
      recorded = (activity.body as Array<{ type: string; seatNumber: string | null }>).some(
        (entry) => entry.type === 'seat.held' && entry.seatNumber === seat.seatNumber,
      );
      if (!recorded) await delay(100);
    }
    expect(recorded).toBe(true);

    const released = await request(app.getHttpServer())
      .delete(`/api/v1/holds/${held.body.holdId}`)
      .set('x-skynova-owner', owner);
    expect(released.status).toBe(200);

    let freed = false;
    for (let attempt = 0; attempt < 10 && !freed; attempt += 1) {
      const activity = await request(app.getHttpServer())
        .get('/api/v1/admin/activity')
        .set('authorization', `Bearer ${session.body.token}`);
      freed = (activity.body as Array<{ type: string; seatNumber: string | null }>).some(
        (entry) => entry.type === 'seat.released' && entry.seatNumber === seat.seatNumber,
      );
      if (!freed) await delay(100);
    }
    expect(freed).toBe(true);

    const target = await prisma.flight.findFirst({
      where: { status: FlightStatus.SCHEDULED, departureAt: { gt: new Date() } },
      select: { id: true, arrivalAt: true },
    });
    if (!target) throw new Error('No scheduled flight');
    const bookedBefore = await prisma.flightSeat.count({
      where: { flightId: target.id, status: SeatStatus.BOOKED },
    });

    const delayed = await request(app.getHttpServer())
      .post(`/api/v1/admin/flights/${target.id}/status`)
      .set('authorization', `Bearer ${session.body.token}`)
      .send({ status: 'DELAYED' });
    expect(delayed.status).toBe(201);
    expect(delayed.body.status).toBe('DELAYED');
    expect(Date.parse(delayed.body.arrivalAt)).toBe(target.arrivalAt.getTime() + 40 * 60_000);

    const restored = await request(app.getHttpServer())
      .post(`/api/v1/admin/flights/${target.id}/status`)
      .set('authorization', `Bearer ${session.body.token}`)
      .send({ status: 'SCHEDULED' });
    expect(restored.status).toBe(201);
    expect(restored.body.status).toBe('SCHEDULED');
    expect(Date.parse(restored.body.arrivalAt)).toBe(target.arrivalAt.getTime());
    const bookedAfter = await prisma.flightSeat.count({
      where: { flightId: target.id, status: SeatStatus.BOOKED },
    });
    expect(bookedAfter).toBe(bookedBefore);

    const closedSettings = await request(app.getHttpServer()).get('/api/v1/admin/settings');
    expect(closedSettings.status).toBe(401);

    const current = await request(app.getHttpServer())
      .get('/api/v1/admin/settings')
      .set('authorization', `Bearer ${session.body.token}`);
    expect(current.status).toBe(200);
    const originalSeconds = current.body.seatHoldSeconds as number;

    try {
      const rejected = await request(app.getHttpServer())
        .put('/api/v1/admin/settings/hold-duration')
        .set('authorization', `Bearer ${session.body.token}`)
        .send({ seatHoldSeconds: 30 });
      expect(rejected.status).toBe(400);

      const updated = await request(app.getHttpServer())
        .put('/api/v1/admin/settings/hold-duration')
        .set('authorization', `Bearer ${session.body.token}`)
        .send({ seatHoldSeconds: 120 });
      expect(updated.status).toBe(200);
      expect(updated.body.seatHoldSeconds).toBe(120);

      const shortSeat = await prisma.flightSeat.findFirst({
        where: {
          status: SeatStatus.AVAILABLE,
          flight: {
            status: { in: [FlightStatus.SCHEDULED, FlightStatus.DELAYED] },
            departureAt: { gt: new Date() },
          },
        },
        select: { flightId: true, seatNumber: true },
      });
      if (!shortSeat) throw new Error('No available seat');
      const shortOwner = randomUUID();
      const shortHold = await request(app.getHttpServer())
        .post(`/api/v1/flights/${shortSeat.flightId}/seats/${shortSeat.seatNumber}/hold`)
        .set('x-skynova-owner', shortOwner)
        .send({});
      expect(shortHold.status).toBe(201);
      const remaining = Date.parse(shortHold.body.expiresAt) - Date.now();
      expect(remaining).toBeGreaterThan(100_000);
      expect(remaining).toBeLessThan(125_000);

      await request(app.getHttpServer())
        .put('/api/v1/admin/settings/hold-duration')
        .set('authorization', `Bearer ${session.body.token}`)
        .send({ seatHoldSeconds: originalSeconds });
      const kept = await prisma.flightSeat.findUnique({
        where: {
          flightId_seatNumber: {
            flightId: shortSeat.flightId,
            seatNumber: shortSeat.seatNumber,
          },
        },
        select: { heldUntil: true },
      });
      expect(kept?.heldUntil?.toISOString()).toBe(shortHold.body.expiresAt);

      await request(app.getHttpServer())
        .delete(`/api/v1/holds/${shortHold.body.holdId}`)
        .set('x-skynova-owner', shortOwner);
    } finally {
      await request(app.getHttpServer())
        .put('/api/v1/admin/settings/hold-duration')
        .set('authorization', `Bearer ${session.body.token}`)
        .send({ seatHoldSeconds: originalSeconds });
    }
  });
});

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
