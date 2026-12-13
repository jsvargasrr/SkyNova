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
  BookingNotFoundError,
  CheckoutConflictError,
  HoldExpiredError,
  HoldNotFoundError,
  InvalidCheckoutError,
} from '../application/booking-errors';
import {
  BookingRepository,
  type BeginConfirmationCommand,
  type BeginConfirmationResult,
  type ConfirmBookingCommand,
  type ConfirmBookingResult,
  type CreateBookingCommand,
  type LatePaymentCommand,
  type OwnedBooking,
} from '../application/booking.repository';
import type { PaymentDecision } from '../../payments/application/payment-gateway';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const bookingInclude = {
  hold: true,
  payments: { orderBy: { createdAt: 'desc' as const } },
  passengers: { orderBy: { id: 'asc' as const } },
  tickets: true,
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
      paymentKeys: booking.payments
        .filter((payment) => payment.status !== PaymentStatus.PENDING)
        .map((payment) => payment.idempotencyKey),
      contactEmail: booking.contactEmail,
      expiresAt: booking.hold?.expiresAt.toISOString() ?? new Date(0).toISOString(),
    };
  }

  async findConfirmed(code: string, email: string): Promise<BookingView | null> {
    const booking = await this.prisma.booking.findUnique({
      where: { code },
      include: bookingInclude,
    });
    if (!booking || booking.status !== 'CONFIRMED') return null;
    if (booking.contactEmail.trim().toLowerCase() !== email) return null;
    return toView(booking);
  }

  async beginConfirmation(command: BeginConfirmationCommand): Promise<BeginConfirmationResult> {
    const claimed = await this.prisma.$transaction(async (tx) => {
      const booking = await this.lockBooking(tx, command.bookingId, command.ownerToken);
      if (this.alreadySettled(booking, command.idempotencyKey)) {
        return { kind: 'replay' as const, view: toView(booking) };
      }
      if (!booking.hold || booking.hold.expiresAt.getTime() <= Date.now()) {
        return { kind: 'expired' as const, holdId: booking.hold?.id };
      }
      const pendingOther = booking.payments.some(
        (payment) =>
          payment.idempotencyKey !== command.idempotencyKey && payment.status === PaymentStatus.PENDING,
      );
      if (pendingOther) throw new CheckoutConflictError();
      const sameKey = booking.payments.some(
        (payment) => payment.idempotencyKey === command.idempotencyKey,
      );
      if (!sameKey) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            status: PaymentStatus.PENDING,
            amountCop: booking.totalCop,
            provider: 'pending',
            idempotencyKey: command.idempotencyKey,
          },
        });
      }
      return {
        kind: 'charge' as const,
        totalCop: booking.totalCop,
        contactEmail: booking.contactEmail,
      };
    });
    if (claimed.kind === 'expired') {
      const released = await this.prisma.$transaction((tx) => this.expireOpenHold(tx, claimed.holdId));
      throw new HoldExpiredError(released);
    }
    return claimed;
  }

  async confirm(command: ConfirmBookingCommand): Promise<ConfirmBookingResult> {
    const saved = await this.prisma.$transaction(async (tx) => {
      const booking = await this.lockBooking(tx, command.bookingId, command.ownerToken);
      if (this.alreadySettled(booking, command.idempotencyKey)) {
        return { view: toView(booking), bookedSeats: [], fresh: false };
      }
      if (!booking.hold || booking.hold.expiresAt.getTime() <= Date.now()) {
        return { expired: true as const, holdId: booking.hold?.id };
      }

      await this.saveDecision(tx, booking, command);
      if (command.decision.status !== 'APPROVED') {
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
      if (updated.count !== seated.length * booking.segments.length) {
        throw new CheckoutConflictError();
      }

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
    if ('expired' in saved) {
      const released = await this.prisma.$transaction((tx) => this.expireOpenHold(tx, saved.holdId));
      throw new HoldExpiredError(released);
    }
    return saved;
  }

  async recordLatePayment(
    command: LatePaymentCommand,
  ): Promise<Array<{ flightId: string; seatNumber: string; version: number }>> {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: command.bookingId },
        include: { hold: true, payments: true },
      });
      if (!booking || booking.hold?.ownerToken !== command.ownerToken) throw new HoldNotFoundError();
      const status =
        command.decision.status === 'APPROVED'
          ? PaymentStatus.REFUND_PENDING
          : command.decision.status === 'FAILED'
            ? PaymentStatus.FAILED
            : PaymentStatus.DECLINED;
      const existing = booking.payments.find(
        (payment) => payment.idempotencyKey === command.idempotencyKey,
      );
      if (existing && existing.status !== PaymentStatus.PENDING) return [];
      if (existing) {
        await tx.payment.update({
          where: { id: existing.id },
          data: {
            status,
            provider: command.decision.provider,
            providerReference: command.decision.providerReference,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            status,
            amountCop: booking.totalCop,
            provider: command.decision.provider,
            providerReference: command.decision.providerReference,
            idempotencyKey: command.idempotencyKey,
          },
        });
      }
      if (booking.status === 'CONFIRMED') return [];
      return this.expireOpenHold(tx, booking.hold?.id);
    });
  }

  async recordProviderLatePayment(
    bookingId: string,
    idempotencyKey: string,
    decision: PaymentDecision,
  ): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { hold: true },
    });
    if (!booking?.hold) return;
    await this.recordLatePayment({
      bookingId,
      ownerToken: booking.hold.ownerToken,
      idempotencyKey,
      decision,
    });
  }

  async settleProviderPayment(command: ConfirmBookingCommand): Promise<ConfirmBookingResult> {
    const booking = await this.prisma.booking.findUnique({
      where: { id: command.bookingId },
      include: { hold: true },
    });
    if (!booking?.hold) throw new BookingNotFoundError();
    return this.confirm({ ...command, ownerToken: booking.hold.ownerToken });
  }

  private async lockBooking(
    tx: Prisma.TransactionClient,
    bookingId: string,
    ownerToken: string,
  ): Promise<BookingRecord> {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM bookings
      WHERE id = CAST(${bookingId} AS uuid)
      FOR UPDATE
    `;
    if (locked.length === 0) throw new HoldNotFoundError();
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: bookingInclude,
    });
    if (!booking || booking.hold?.ownerToken !== ownerToken) throw new HoldNotFoundError();
    return booking;
  }

  private alreadySettled(booking: BookingRecord, idempotencyKey: string): boolean {
    return (
      booking.status === 'CONFIRMED' ||
      booking.payments.some(
        (payment) =>
          payment.idempotencyKey === idempotencyKey && payment.status !== PaymentStatus.PENDING,
      )
    );
  }

  private async saveDecision(
    tx: Prisma.TransactionClient,
    booking: BookingRecord,
    command: ConfirmBookingCommand,
  ): Promise<void> {
    const status =
      command.decision.status === 'APPROVED'
        ? PaymentStatus.APPROVED
        : command.decision.status === 'FAILED'
          ? PaymentStatus.FAILED
          : PaymentStatus.DECLINED;
    const existing = booking.payments.find(
      (payment) => payment.idempotencyKey === command.idempotencyKey,
    );
    if (existing && existing.status !== PaymentStatus.PENDING) return;
    if (existing) {
      await tx.payment.update({
        where: { id: existing.id },
        data: {
          status,
          provider: command.decision.provider,
          providerReference: command.decision.providerReference,
        },
      });
      return;
    }
    await tx.payment.create({
      data: {
        bookingId: booking.id,
        status,
        amountCop: booking.totalCop,
        provider: command.decision.provider,
        providerReference: command.decision.providerReference,
        idempotencyKey: command.idempotencyKey,
      },
    });
  }

  private async expireOpenHold(
    tx: Prisma.TransactionClient,
    holdId: string | undefined,
  ): Promise<Array<{ flightId: string; seatNumber: string; version: number }>> {
    if (!holdId) return [];
    const confirmed = await tx.booking.findFirst({
      where: { holdId, status: 'CONFIRMED' },
      select: { id: true },
    });
    if (confirmed) return [];
    const seats = await tx.flightSeat.findMany({
      where: { holdId, status: SeatStatus.HELD },
      select: { flightId: true, seatNumber: true, version: true },
    });
    await tx.flightSeat.updateMany({
      where: { holdId, status: SeatStatus.HELD },
      data: {
        status: SeatStatus.AVAILABLE,
        holdId: null,
        heldUntil: null,
        version: { increment: 1 },
      },
    });
    await tx.booking.updateMany({
      where: { holdId, status: { in: ['DRAFT', 'PENDING_PAYMENT'] } },
      data: { status: 'EXPIRED' },
    });
    return seats.map((seat) => ({
      flightId: seat.flightId,
      seatNumber: seat.seatNumber,
      version: seat.version + 1,
    }));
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
    if (flightIds.length < 1 || flightIds.length > 2) throw new InvalidCheckoutError('Seat count');
    const flights = await tx.flight.findMany({
      where: { id: { in: flightIds } },
      include: {
        fares: true,
        route: { include: { origin: true, destination: true } },
      },
      orderBy: { departureAt: 'asc' },
    });
    if (
      flights.length !== flightIds.length ||
      flights.some(
        (flight) =>
          flight.departureAt.getTime() <= Date.now() ||
          (flight.status !== FlightStatus.SCHEDULED && flight.status !== FlightStatus.DELAYED),
      )
    ) {
      throw new CheckoutConflictError();
    }
    const outbound = flights[0];
    const inbound = flights[1];
    if (!outbound) throw new InvalidCheckoutError('Seat count');
    if (inbound) assertReturnTrip(outbound, inbound);

    const rules = await tx.passengerRule.findMany();
    const outboundSeats = new Set(
      seats.filter((seat) => seat.flightId === outbound.id).map((seat) => seat.seatNumber),
    );
    const inboundSeats = inbound
      ? new Set(seats.filter((seat) => seat.flightId === inbound.id).map((seat) => seat.seatNumber))
      : null;
    assertPassengers(
      command.passengers,
      outboundSeats,
      inboundSeats,
      rules,
      flights.map((flight) => calendarDate(flight.departureAt, flight.route.origin.timeZone)),
    );

    const priced = command.passengers.map((passenger) => {
      const amountCop = flights.reduce((sum, flight) => {
        const fare = flight.fares.find(
          (item) => item.passengerType === passenger.type && item.cabin === 'ECONOMY',
        );
        if (!fare) throw new InvalidCheckoutError('Fare');
        return sum + fare.amountCop;
      }, 0);
      return { passenger, amountCop };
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
        segments: { create: flights.map((flight) => ({ flightId: flight.id })) },
        passengers: {
          create: priced.map(({ passenger, amountCop }) => ({
            type: passenger.type as PassengerType,
            firstName: passenger.firstName,
            lastName: passenger.lastName,
            documentType: passenger.documentType,
            documentNumber: passenger.documentNumber,
            birthDate: new Date(`${passenger.birthDate}T00:00:00.000Z`),
            seatNumber: passenger.seatNumber,
            returnSeatNumber: inbound ? (passenger.returnSeatNumber ?? null) : null,
            appliedFareCop: amountCop,
          })),
        },
      },
      include: bookingInclude,
    });
    return toView(created);
  }
}

function assertReturnTrip(
  outbound: {
    arrivalAt: Date;
    route: { origin: { iataCode: string }; destination: { iataCode: string } };
  },
  inbound: {
    departureAt: Date;
    route: { origin: { iataCode: string }; destination: { iataCode: string } };
  },
): void {
  if (
    inbound.route.origin.iataCode !== outbound.route.destination.iataCode ||
    inbound.route.destination.iataCode !== outbound.route.origin.iataCode ||
    inbound.departureAt.getTime() < outbound.arrivalAt.getTime()
  ) {
    throw new InvalidCheckoutError('Return flight');
  }
}

function assertPassengers(
  passengers: CheckoutPassenger[],
  seatNumbers: Set<string>,
  returnSeatNumbers: Set<string> | null,
  rules: Array<{
    type: PassengerType;
    minAgeYears: number;
    maxAgeYears: number | null;
    requiresSeat: boolean;
  }>,
  onDates: string[],
): void {
  const adults = passengers.filter((passenger) => passenger.type === SharedPassengerType.Adult);
  const infants = passengers.filter((passenger) => passenger.type === SharedPassengerType.Infant);
  const seated = passengers.filter((passenger) => passenger.seatNumber);
  if (adults.length < 1 || infants.length > adults.length || passengers.length > 9) {
    throw new InvalidCheckoutError('Passenger count');
  }
  if (seated.length !== seatNumbers.size) throw new InvalidCheckoutError('Seat count');
  if (returnSeatNumbers) {
    const returning = passengers.filter((passenger) => passenger.returnSeatNumber);
    if (returning.length !== returnSeatNumbers.size) throw new InvalidCheckoutError('Seat count');
  }
  const used = new Set<string>();
  const usedReturn = new Set<string>();
  for (const passenger of passengers) {
    const rule = rules.find((item) => item.type === passenger.type);
    if (!rule) throw new InvalidCheckoutError('Passenger type');
    for (const onDate of onDates) {
      const age = ageYears(passenger.birthDate, onDate);
      if (age < rule.minAgeYears || (rule.maxAgeYears !== null && age > rule.maxAgeYears)) {
        throw new InvalidCheckoutError('Passenger age');
      }
    }
    if (!rule.requiresSeat) {
      if (passenger.seatNumber || passenger.returnSeatNumber) {
        throw new InvalidCheckoutError('Infant seat');
      }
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
    if (!returnSeatNumbers) {
      if (passenger.returnSeatNumber) throw new InvalidCheckoutError('Seat assignment');
      continue;
    }
    if (
      !passenger.returnSeatNumber ||
      !returnSeatNumbers.has(passenger.returnSeatNumber) ||
      usedReturn.has(passenger.returnSeatNumber)
    ) {
      throw new InvalidCheckoutError('Seat assignment');
    }
    usedReturn.add(passenger.returnSeatNumber);
  }
}

function toView(booking: BookingRecord): BookingView {
  const flights = [...booking.segments]
    .sort((left, right) => left.flight.departureAt.getTime() - right.flight.departureAt.getTime())
    .map((segment) => ({
      flightNumber: segment.flight.flightNumber,
      origin: segment.flight.route.origin.iataCode,
      destination: segment.flight.route.destination.iataCode,
      departureAt: segment.flight.departureAt.toISOString(),
      timeZone: segment.flight.route.origin.timeZone,
    }));
  const flight = flights[0];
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
    flight,
    flights,
    passengers: booking.passengers.map((passenger) => ({
      type: passenger.type,
      firstName: passenger.firstName,
      lastName: passenger.lastName,
      seatNumber: passenger.seatNumber,
      returnSeatNumber: passenger.returnSeatNumber,
      appliedFareCop: passenger.appliedFareCop,
    })),
    paymentStatus: latest ? toPaymentStatus(latest.status) : null,
    paymentProvider: latest?.provider ?? null,
    tickets:
      booking.status === 'CONFIRMED'
        ? booking.tickets.map((ticket) => {
            const passenger = booking.passengers.find((item) => item.id === ticket.passengerId);
            return {
              ticketNumber: ticket.ticketNumber,
              passengerName: passenger ? `${passenger.firstName} ${passenger.lastName}` : '',
            };
          })
        : [],
    qrSvg: null,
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
