import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  FlightStatus,
  PaymentStatus,
  Prisma,
  SeatStatus,
  type BookingStatus,
  type PassengerType,
} from '@prisma/client';
import {
  BookingStatus as SharedBookingStatus,
  PassengerType as SharedPassengerType,
  PaymentStatus as SharedPaymentStatus,
  type BookingView,
  type CheckoutPassenger,
} from '@skynova/shared';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  CheckoutConflictError,
  HoldExpiredError,
  HoldNotFoundError,
  InvalidCheckoutError,
} from '../application/booking-errors';
import {
  BookingRepository,
  type ConfirmBookingCommand,
  type ConfirmBookingResult,
  type CreateBookingCommand,
  type OwnedBooking,
} from '../application/booking.repository';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const bookingInclude = {
  hold: true,
  payments: { orderBy: { createdAt: 'desc' as const } },
  passengers: { orderBy: { id: 'asc' as const } },
  segments: {
    include: {
      flight: {
        include: {
          route: { include: { origin: true, destination: true } },
        },
      },
    },
  },
} satisfies Prisma.BookingInclude;

type BookingRecord = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

@Injectable()
export class PrismaBookingRepository extends BookingRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async create(command: CreateBookingCommand): Promise<BookingView> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await this.prisma.$transaction((tx) => this.insert(tx, command, bookingCode()));
      } catch (error) {
        if (!isUnique(error) || attempt === 4) throw error;
      }
    }
    throw new InvalidCheckoutError();
  }

  async findOwned(id: string, ownerToken: string): Promise<OwnedBooking | null> {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
    if (!booking || booking.hold?.ownerToken !== ownerToken) return null;
    return {
      view: toView(booking),
      totalCop: booking.totalCop,
      status: toBookingStatus(booking.status),
      paymentKeys: booking.payments.map((payment) => payment.idempotencyKey),
    };
  }

  async confirm(command: ConfirmBookingCommand): Promise<ConfirmBookingResult> {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; status: BookingStatus }>>`
        SELECT id, status
        FROM bookings
        WHERE id = CAST(${command.bookingId} AS uuid)
        FOR UPDATE
      `;
      if (locked.length === 0) throw new HoldNotFoundError();

      const booking = await tx.booking.findUnique({
        where: { id: command.bookingId },
        include: bookingInclude,
      });
      if (!booking || booking.hold?.ownerToken !== command.ownerToken)
        throw new HoldNotFoundError();
      if (
        booking.status === 'CONFIRMED' ||
        booking.payments.some((payment) => payment.idempotencyKey === command.idempotencyKey)
      ) {
        return { view: toView(booking), bookedSeats: [], fresh: false };
      }
      if (!booking.hold || booking.hold.expiresAt.getTime() <= Date.now())
        throw new HoldExpiredError();

      await tx.payment.create({
        data: {
          bookingId: booking.id,
          status:
            command.decision.status === 'APPROVED'
              ? PaymentStatus.APPROVED
              : PaymentStatus.DECLINED,
          amountCop: booking.totalCop,
          provider: command.decision.provider,
          idempotencyKey: command.idempotencyKey,
        },
      });
      if (command.decision.status === 'DECLINED') {
        const declined = await tx.booking.findUniqueOrThrow({
          where: { id: booking.id },
          include: bookingInclude,
        });
        return { view: toView(declined), bookedSeats: [], fresh: false };
      }

      if (!booking.holdId) throw new CheckoutConflictError();
      const seated = booking.passengers.filter((passenger) => passenger.seatNumber);
      const updated = await tx.flightSeat.updateMany({
        where: { holdId: booking.holdId, status: SeatStatus.HELD },
        data: { status: SeatStatus.BOOKED, version: { increment: 1 } },
      });
      if (updated.count !== seated.length) throw new CheckoutConflictError();

      for (const passenger of booking.passengers) {
        await tx.ticket.create({
          data: {
            bookingId: booking.id,
            passengerId: passenger.id,
            ticketNumber: ticketNumber(),
          },
        });
      }
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: 'CONFIRMED' },
      });
      const booked = await tx.flightSeat.findMany({
        where: { holdId: booking.holdId, status: SeatStatus.BOOKED },
        select: { flightId: true, seatNumber: true, version: true },
      });
      const confirmed = await tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: bookingInclude,
      });
      return { view: toView(confirmed), bookedSeats: booked, fresh: true };
    });
  }

  private async insert(
    tx: Prisma.TransactionClient,
    command: CreateBookingCommand,
    code: string,
  ): Promise<BookingView> {
    const locked = await tx.$queryRaw<Array<{ id: string; owner_token: string; expires_at: Date }>>`
      SELECT id, owner_token, expires_at
      FROM seat_holds
      WHERE id = CAST(${command.holdId} AS uuid)
      FOR UPDATE
    `;
    const hold = locked[0];
    if (!hold || hold.owner_token !== command.ownerToken) throw new HoldNotFoundError();
    if (hold.expires_at.getTime() <= Date.now()) throw new HoldExpiredError();

    const existing = await tx.booking.findUnique({
      where: { holdId: command.holdId },
      include: bookingInclude,
    });
    if (existing) return toView(existing);

    const seats = await tx.flightSeat.findMany({
      where: { holdId: command.holdId, status: SeatStatus.HELD },
    });
    const flightIds = [...new Set(seats.map((seat) => seat.flightId))];
    if (flightIds.length !== 1) throw new InvalidCheckoutError('Seat count');
    const flight = await tx.flight.findUnique({
      where: { id: flightIds[0] },
      include: {
        fares: true,
        route: { include: { origin: true, destination: true } },
      },
    });
    if (
      !flight ||
      (flight.status !== FlightStatus.SCHEDULED && flight.status !== FlightStatus.DELAYED)
    ) {
      throw new CheckoutConflictError();
    }

    const rules = await tx.passengerRule.findMany();
    const onDate = calendarDate(flight.departureAt, flight.route.origin.timeZone);
    assertPassengers(
      command.passengers,
      new Set(seats.map((seat) => seat.seatNumber)),
      rules,
      onDate,
    );

    const priced = command.passengers.map((passenger) => {
      const fare = flight.fares.find(
        (item) => item.passengerType === passenger.type && item.cabin === 'ECONOMY',
      );
      if (!fare) throw new InvalidCheckoutError('Fare');
      return { passenger, amountCop: fare.amountCop };
    });

    const created = await tx.booking.create({
      data: {
        code,
        status: 'PENDING_PAYMENT',
        currency: 'COP',
        totalCop: priced.reduce((sum, item) => sum + item.amountCop, 0),
        contactEmail: command.contactEmail,
        contactPhone: command.contactPhone,
        holdId: command.holdId,
        segments: { create: { flightId: flight.id } },
        passengers: {
          create: priced.map(({ passenger, amountCop }) => ({
            type: passenger.type as PassengerType,
            firstName: passenger.firstName,
            lastName: passenger.lastName,
            documentType: passenger.documentType,
            documentNumber: passenger.documentNumber,
            birthDate: new Date(`${passenger.birthDate}T00:00:00.000Z`),
            seatNumber: passenger.seatNumber,
            appliedFareCop: amountCop,
          })),
        },
      },
      include: bookingInclude,
    });
    return toView(created);
  }
}

function assertPassengers(
  passengers: CheckoutPassenger[],
  seatNumbers: Set<string>,
  rules: Array<{
    type: PassengerType;
    minAgeYears: number;
    maxAgeYears: number | null;
    requiresSeat: boolean;
  }>,
  onDate: string,
): void {
  const adults = passengers.filter((passenger) => passenger.type === SharedPassengerType.Adult);
  const infants = passengers.filter((passenger) => passenger.type === SharedPassengerType.Infant);
  const seated = passengers.filter((passenger) => passenger.seatNumber);
  if (adults.length < 1 || infants.length > adults.length || passengers.length > 9) {
    throw new InvalidCheckoutError('Passenger count');
  }
  if (seated.length !== seatNumbers.size) throw new InvalidCheckoutError('Seat count');
  const used = new Set<string>();
  for (const passenger of passengers) {
    const rule = rules.find((item) => item.type === passenger.type);
    if (!rule) throw new InvalidCheckoutError('Passenger type');
    const age = ageYears(passenger.birthDate, onDate);
    if (age < rule.minAgeYears || (rule.maxAgeYears !== null && age > rule.maxAgeYears)) {
      throw new InvalidCheckoutError('Passenger age');
    }
    if (!rule.requiresSeat) {
      if (passenger.seatNumber) throw new InvalidCheckoutError('Infant seat');
      continue;
    }
    if (
      !passenger.seatNumber ||
      !seatNumbers.has(passenger.seatNumber) ||
      used.has(passenger.seatNumber)
    ) {
      throw new InvalidCheckoutError('Seat assignment');
    }
    used.add(passenger.seatNumber);
  }
}

function toView(booking: BookingRecord): BookingView {
  const segment = booking.segments[0];
  const flight = segment?.flight;
  if (!booking.hold || !flight) throw new InvalidCheckoutError();
  const latest = booking.payments[0];
  return {
    id: booking.id,
    code: booking.status === 'CONFIRMED' ? booking.code : null,
    status: toBookingStatus(booking.status),
    currency: 'COP',
    totalCop: booking.totalCop,
    holdId: booking.hold.id,
    expiresAt: booking.hold.expiresAt.toISOString(),
    contactEmail: booking.contactEmail,
    flight: {
      flightNumber: flight.flightNumber,
      origin: flight.route.origin.iataCode,
      destination: flight.route.destination.iataCode,
      departureAt: flight.departureAt.toISOString(),
      timeZone: flight.route.origin.timeZone,
    },
    passengers: booking.passengers.map((passenger) => ({
      type: passenger.type,
      firstName: passenger.firstName,
      lastName: passenger.lastName,
      seatNumber: passenger.seatNumber,
      appliedFareCop: passenger.appliedFareCop,
    })),
    paymentStatus: latest ? toPaymentStatus(latest.status) : null,
  };
}

function toBookingStatus(status: BookingStatus): BookingView['status'] {
  if (status === 'PENDING_PAYMENT') return SharedBookingStatus.PendingPayment;
  if (status === 'CONFIRMED') return SharedBookingStatus.Confirmed;
  if (status === 'EXPIRED') return SharedBookingStatus.Expired;
  if (status === 'CANCELLED') return SharedBookingStatus.Cancelled;
  return SharedBookingStatus.Draft;
}

function toPaymentStatus(status: PaymentStatus): NonNullable<BookingView['paymentStatus']> {
  if (status === 'APPROVED') return SharedPaymentStatus.Approved;
  if (status === 'DECLINED') return SharedPaymentStatus.Declined;
  if (status === 'FAILED') return SharedPaymentStatus.Failed;
  if (status === 'REFUND_PENDING') return SharedPaymentStatus.RefundPending;
  if (status === 'REFUNDED') return SharedPaymentStatus.Refunded;
  return SharedPaymentStatus.Pending;
}

function bookingCode(): string {
  return [...randomBytes(6)].map((byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('');
}

function ticketNumber(): string {
  return `NV${randomBytes(6).toString('hex').toUpperCase()}`;
}

function calendarDate(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

function ageYears(birthIso: string, onIso: string): number {
  const [birthYear, birthMonth, birthDay] = birthIso.split('-').map(Number);
  const [year, month, day] = onIso.split('-').map(Number);
  let age = year - birthYear;
  if (month < birthMonth || (month === birthMonth && day < birthDay)) age -= 1;
  return age;
}

function isUnique(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
