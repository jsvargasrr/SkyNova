import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { FlightStatus, PrismaClient, SeatStatus } from '@prisma/client';
import request from 'supertest';
import { createApp } from './create-app';

describe('checkout', () => {
  let app: INestApplication;
  const prisma = new PrismaClient();

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('copies the fare, hides the code until payment, and issues a PDF', async () => {
    const seat = await prisma.flightSeat.findFirst({
      where: {
        status: SeatStatus.AVAILABLE,
        flight: {
          status: { in: [FlightStatus.SCHEDULED, FlightStatus.DELAYED] },
          departureAt: { gt: new Date() },
        },
      },
      select: {
        flightId: true,
        seatNumber: true,
        flight: {
          select: {
            fares: {
              where: { passengerType: 'ADULT' },
              select: { amountCop: true },
            },
          },
        },
      },
    });
    if (!seat) throw new Error('No available seat');
    const fare = seat.flight.fares[0]?.amountCop;
    if (fare === undefined) throw new Error('Missing adult fare');

    const owner = randomUUID();
    const hold = await request(app.getHttpServer())
      .post(`/api/v1/flights/${seat.flightId}/seats/${seat.seatNumber}/hold`)
      .set('x-skynova-owner', owner)
      .send({});
    expect(hold.status).toBe(201);

    const created = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('x-skynova-owner', owner)
      .send({
        holdId: hold.body.holdId,
        contactEmail: 'ana.test@skynova.test',
        countryCode: 'CO',
        contactPhone: '3001234567',
        totalCop: 1,
        passengers: [
          {
            type: 'ADULT',
            firstName: 'Ana',
            lastName: 'Rojas',
            documentType: 'CC',
            documentNumber: '1234567890',
            birthDate: '1990-05-02',
            seatNumber: seat.seatNumber,
          },
        ],
      });

    expect(created.status).toBe(201);
    expect(created.body.totalCop).toBe(fare);
    expect(created.body.code).toBeNull();
    expect(created.body.status).toBe('PENDING_PAYMENT');

    const idempotencyKey = randomUUID();
    const confirmed = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${created.body.id}/confirm`)
      .set('x-skynova-owner', owner)
      .send({ idempotencyKey, outcome: 'APPROVED' });

    expect(confirmed.status).toBe(201);
    expect(confirmed.body.status).toBe('CONFIRMED');
    expect(confirmed.body.code).toMatch(/^[A-Z0-9]{6}$/);
    expect(confirmed.body.totalCop).toBe(fare);
    expect(confirmed.body.qrSvg).toContain('<svg');

    const repeated = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${created.body.id}/confirm`)
      .set('x-skynova-owner', owner)
      .send({ idempotencyKey, outcome: 'APPROVED' });
    expect(repeated.status).toBe(201);
    expect(repeated.body.code).toBe(confirmed.body.code);

    const pdf = await request(app.getHttpServer())
      .get(`/api/v1/bookings/${created.body.id}/ticket.pdf`)
      .set('x-skynova-owner', owner)
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      });

    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    const body = pdf.body as Buffer;
    expect(body.subarray(0, 4).toString()).toBe('%PDF');
    expect(body.toString('latin1')).toContain(confirmed.body.code);

    const booked = await prisma.flightSeat.findUnique({
      where: { flightId_seatNumber: { flightId: seat.flightId, seatNumber: seat.seatNumber } },
      select: { status: true },
    });
    expect(booked?.status).toBe(SeatStatus.BOOKED);

    const lookup = await request(app.getHttpServer()).get('/api/v1/bookings/lookup').query({
      code: confirmed.body.code,
      email: 'ana.test@skynova.test',
    });
    expect(lookup.status).toBe(200);
    expect(lookup.body.code).toBe(confirmed.body.code);
    expect(lookup.body.qrSvg).toContain('<svg');

    const wrongEmail = await request(app.getHttpServer()).get('/api/v1/bookings/lookup').query({
      code: confirmed.body.code,
      email: 'otra@skynova.test',
    });
    expect(wrongEmail.status).toBe(404);
  });

  it('releases an expired checkout and keeps a single payment under concurrent confirm', async () => {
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
    const hold = await request(app.getHttpServer())
      .post(`/api/v1/flights/${seat.flightId}/seats/${seat.seatNumber}/hold`)
      .set('x-skynova-owner', owner)
      .send({});
    expect(hold.status).toBe(201);

    const created = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('x-skynova-owner', owner)
      .send({
        holdId: hold.body.holdId,
        contactEmail: 'expira.test@skynova.test',
        countryCode: 'CO',
        contactPhone: '3001234567',
        passengers: [
          {
            type: 'ADULT',
            firstName: 'Luis',
            lastName: 'Mora',
            documentType: 'CC',
            documentNumber: '1098765432',
            birthDate: '1988-03-11',
            seatNumber: seat.seatNumber,
          },
        ],
      });
    expect(created.status).toBe(201);

    const past = new Date(Date.now() - 1000);
    await prisma.seatHold.update({
      where: { id: hold.body.holdId },
      data: { expiresAt: past },
    });
    await prisma.flightSeat.update({
      where: { flightId_seatNumber: { flightId: seat.flightId, seatNumber: seat.seatNumber } },
      data: { heldUntil: past },
    });

    const expired = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${created.body.id}/confirm`)
      .set('x-skynova-owner', owner)
      .send({ idempotencyKey: randomUUID(), outcome: 'APPROVED' });
    expect(expired.status).toBe(409);

    const released = await prisma.flightSeat.findUnique({
      where: { flightId_seatNumber: { flightId: seat.flightId, seatNumber: seat.seatNumber } },
      select: { status: true },
    });
    expect(released?.status).toBe(SeatStatus.AVAILABLE);
    const expiredBooking = await prisma.booking.findUnique({
      where: { id: created.body.id },
      select: { status: true, payments: { select: { id: true } } },
    });
    expect(expiredBooking?.status).toBe('EXPIRED');
    expect(expiredBooking?.payments).toHaveLength(0);

    const nextSeat = await prisma.flightSeat.findFirst({
      where: {
        status: SeatStatus.AVAILABLE,
        flight: {
          status: { in: [FlightStatus.SCHEDULED, FlightStatus.DELAYED] },
          departureAt: { gt: new Date() },
        },
      },
      select: { flightId: true, seatNumber: true },
    });
    if (!nextSeat) throw new Error('No available seat');
    const nextOwner = randomUUID();
    const nextHold = await request(app.getHttpServer())
      .post(`/api/v1/flights/${nextSeat.flightId}/seats/${nextSeat.seatNumber}/hold`)
      .set('x-skynova-owner', nextOwner)
      .send({});
    expect(nextHold.status).toBe(201);
    const nextBooking = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('x-skynova-owner', nextOwner)
      .send({
        holdId: nextHold.body.holdId,
        contactEmail: 'carrera.test@skynova.test',
        countryCode: 'CO',
        contactPhone: '3001234567',
        passengers: [
          {
            type: 'ADULT',
            firstName: 'Marta',
            lastName: 'Diaz',
            documentType: 'CC',
            documentNumber: '1020304050',
            birthDate: '1992-07-19',
            seatNumber: nextSeat.seatNumber,
          },
        ],
      });
    expect(nextBooking.status).toBe(201);

    const [first, second] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/bookings/${nextBooking.body.id}/confirm`)
        .set('x-skynova-owner', nextOwner)
        .send({ idempotencyKey: randomUUID(), outcome: 'APPROVED' }),
      request(app.getHttpServer())
        .post(`/api/v1/bookings/${nextBooking.body.id}/confirm`)
        .set('x-skynova-owner', nextOwner)
        .send({ idempotencyKey: randomUUID(), outcome: 'APPROVED' }),
    ]);
    const statuses = [first.status, second.status].sort();
    expect(statuses[0] === 201 || statuses[0] === 409).toBe(true);
    expect(statuses).toContain(201);
    const payments = await prisma.payment.findMany({
      where: { bookingId: nextBooking.body.id },
      select: { status: true },
    });
    expect(payments).toHaveLength(1);
    expect(payments[0]?.status).toBe('APPROVED');
    const booked = await prisma.flightSeat.findUnique({
      where: {
        flightId_seatNumber: { flightId: nextSeat.flightId, seatNumber: nextSeat.seatNumber },
      },
      select: { status: true },
    });
    expect(booked?.status).toBe(SeatStatus.BOOKED);
  });
});
