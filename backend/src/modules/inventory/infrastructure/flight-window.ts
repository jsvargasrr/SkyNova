import {
  Cabin,
  FlightStatus,
  PassengerType,
  Prisma,
  SeatStatus,
} from '@prisma/client';
import {
  AIRCRAFT_CODE,
  EXTRA_CHOICE_DAYS,
  departureSlots,
  extraDepartureSlots,
  routePlans,
  simulatedAirlines,
} from './network';
import { addCalendarDays, zonedTimeToUtc } from './zoned-time';

const CHILD_FARE_PERCENT = 75;

export function todayInBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

export function flightWindowDays(source: NodeJS.ProcessEnv = process.env): number {
  const raw = source.FLIGHT_WINDOW_DAYS ?? '90';
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > 90) return 90;
  return days;
}

export function flightWindowEnabled(source: NodeJS.ProcessEnv = process.env): boolean {
  return source.FLIGHT_WINDOW_ENABLED !== 'false';
}

type FlightWindowDb = Prisma.TransactionClient;

export async function generateFlightWindow(
  prisma: FlightWindowDb,
  horizonDays: number,
): Promise<number> {
  const aircraft = await prisma.aircraft.findUniqueOrThrow({
    where: { code: AIRCRAFT_CODE },
    include: { seats: true },
  });
  const airlines = await prisma.airline.findMany();
  const airlineByCode = new Map(airlines.map((airline) => [airline.iataCode, airline.id]));
  const airports = await prisma.airport.findMany();
  const airportByCode = new Map(airports.map((airport) => [airport.iataCode, airport]));
  const routes = await prisma.route.findMany();
  const routeByPair = new Map(
    routes.map((route) => [`${route.originId}:${route.destinationId}`, route]),
  );

  const startDate = todayInBogota();
  const endDate = addCalendarDays(startDate, horizonDays);
  const rangeStart = zonedTimeToUtc(startDate, 0, 0, 'America/Bogota');
  const rangeEnd = zonedTimeToUtc(endDate, 0, 0, 'America/Bogota');
  const existing = await prisma.flight.findMany({
    where: { departureAt: { gte: rangeStart, lt: rangeEnd } },
    select: { flightNumber: true, departureAt: true },
  });
  const existingKeys = new Set(
    existing.map((flight) => `${flight.flightNumber}|${flight.departureAt.toISOString()}`),
  );

  const drafts: Array<{
    flight: Prisma.FlightCreateManyInput;
    occupancyPercent: number;
    soldOut: boolean;
    baseFareCop: number;
  }> = [];

  for (let dayIndex = 0; dayIndex < horizonDays; dayIndex += 1) {
    const serviceDate = addCalendarDays(startDate, dayIndex);
    routePlans.forEach((plan, routeIndex) => {
      const origin = airportByCode.get(plan.origin);
      const destination = airportByCode.get(plan.destination);
      if (!origin || !destination) return;
      const route = routeByPair.get(`${origin.id}:${destination.id}`);
      const airlineCode = simulatedAirlines[routeIndex % simulatedAirlines.length]?.iataCode;
      const airlineId = airlineCode ? airlineByCode.get(airlineCode) : undefined;
      if (!route || !airlineId || !airlineCode) return;

      for (const slot of departureSlots) {
        const departureAt = zonedTimeToUtc(serviceDate, slot.hours, slot.minutes, origin.timeZone);
        if (departureAt.getTime() <= Date.now()) continue;
        const status = flightCharacter(plan.origin, plan.destination, slot.id, dayIndex);
        const extraMinutes = status === FlightStatus.DELAYED ? 40 : 0;
        pushFlight(drafts, existingKeys, {
          occupancyPercent: plan.occupancyPercent,
          soldOut: status === FlightStatus.SOLD_OUT,
          baseFareCop: plan.baseFareCop,
          flightNumber: `${airlineCode}${plan.flightNumberBase}${slot.id}`,
          airlineId,
          routeId: route.id,
          aircraftId: aircraft.id,
          departureAt,
          durationMinutes: plan.durationMinutes + extraMinutes,
          stops: 0,
          status,
        });
      }

      if (dayIndex >= EXTRA_CHOICE_DAYS) return;
      for (const slot of extraDepartureSlots) {
        const choiceAirline =
          simulatedAirlines[(routeIndex + slot.airlineShift) % simulatedAirlines.length];
        const choiceAirlineId = choiceAirline
          ? airlineByCode.get(choiceAirline.iataCode)
          : undefined;
        if (!choiceAirline || !choiceAirlineId) continue;
        const departureAt = zonedTimeToUtc(serviceDate, slot.hours, slot.minutes, origin.timeZone);
        if (departureAt.getTime() <= Date.now()) continue;
        pushFlight(drafts, existingKeys, {
          occupancyPercent: plan.occupancyPercent,
          soldOut: false,
          baseFareCop: Math.round((plan.baseFareCop * slot.fareRatio) / 1000) * 1000,
          flightNumber: `${choiceAirline.iataCode}${plan.flightNumberBase}${slot.id}`,
          airlineId: choiceAirlineId,
          routeId: route.id,
          aircraftId: aircraft.id,
          departureAt,
          durationMinutes: plan.durationMinutes + slot.layoverMinutes,
          stops: slot.stops,
          status: FlightStatus.SCHEDULED,
        });
      }
    });
  }

  let created = 0;
  for (let offset = 0; offset < drafts.length; offset += 100) {
    const chunk = drafts.slice(offset, offset + 100);
    await prisma.flight.createMany({
      data: chunk.map((item) => item.flight),
      skipDuplicates: true,
    });
    const flights = await prisma.flight.findMany({
      where: {
        OR: chunk.map((item) => ({
          flightNumber: String(item.flight.flightNumber),
          departureAt: item.flight.departureAt,
        })),
      },
    });
    const flightByKey = new Map(
      flights.map((flight) => [
        `${flight.flightNumber}|${flight.departureAt.toISOString()}`,
        flight,
      ]),
    );
    const seatRows: Prisma.FlightSeatCreateManyInput[] = [];
    const fareRows: Prisma.FlightFareCreateManyInput[] = [];

    chunk.forEach((draft) => {
      const flight = flightByKey.get(
        `${draft.flight.flightNumber}|${new Date(draft.flight.departureAt).toISOString()}`,
      );
      if (!flight) return;
      const cancelled = draft.flight.status === FlightStatus.CANCELLED;
      for (const seat of aircraft.seats) {
        const occupancy = seat.isExit
          ? Math.max(draft.occupancyPercent - 20, 0)
          : draft.occupancyPercent;
        const booked =
          !cancelled &&
          (draft.soldOut ||
            hashPercent(
              `${flight.flightNumber}|${flight.departureAt.toISOString()}|${seat.seatNumber}`,
            ) < occupancy);
        seatRows.push({
          flightId: flight.id,
          seatNumber: seat.seatNumber,
          status: booked ? SeatStatus.BOOKED : SeatStatus.AVAILABLE,
        });
      }
      const adult = draft.baseFareCop;
      fareRows.push(
        {
          flightId: flight.id,
          cabin: Cabin.ECONOMY,
          passengerType: PassengerType.ADULT,
          amountCop: adult,
          baggagePieces: 1,
        },
        {
          flightId: flight.id,
          cabin: Cabin.ECONOMY,
          passengerType: PassengerType.CHILD,
          amountCop: Math.round(adult * (CHILD_FARE_PERCENT / 100)),
          baggagePieces: 1,
        },
        {
          flightId: flight.id,
          cabin: Cabin.ECONOMY,
          passengerType: PassengerType.INFANT,
          amountCop: 0,
          baggagePieces: 0,
        },
      );
    });

    for (let seatOffset = 0; seatOffset < seatRows.length; seatOffset += 2000) {
      await prisma.flightSeat.createMany({
        data: seatRows.slice(seatOffset, seatOffset + 2000),
        skipDuplicates: true,
      });
    }
    await prisma.flightFare.createMany({ data: fareRows, skipDuplicates: true });
    created += flights.length;
  }

  return created;
}

function pushFlight(
  drafts: Array<{
    flight: Prisma.FlightCreateManyInput;
    occupancyPercent: number;
    soldOut: boolean;
    baseFareCop: number;
  }>,
  existingKeys: Set<string>,
  input: {
    occupancyPercent: number;
    soldOut: boolean;
    baseFareCop: number;
    flightNumber: string;
    airlineId: string;
    routeId: string;
    aircraftId: string;
    departureAt: Date;
    durationMinutes: number;
    stops: number;
    status: FlightStatus;
  },
): void {
  const key = `${input.flightNumber}|${input.departureAt.toISOString()}`;
  if (existingKeys.has(key)) return;
  existingKeys.add(key);
  drafts.push({
    occupancyPercent: input.occupancyPercent,
    soldOut: input.soldOut,
    baseFareCop: input.baseFareCop,
    flight: {
      flightNumber: input.flightNumber,
      airlineId: input.airlineId,
      routeId: input.routeId,
      aircraftId: input.aircraftId,
      departureAt: input.departureAt,
      arrivalAt: new Date(input.departureAt.getTime() + input.durationMinutes * 60_000),
      stops: input.stops,
      status: input.status,
    },
  });
}

function hashPercent(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash % 100;
}

function flightCharacter(origin: string, destination: string, slot: number, dayIndex: number) {
  const soldOut = origin === 'BOG' && destination === 'CTG' && slot === 1 && dayIndex % 4 === 0;
  const delayed = origin === 'BOG' && destination === 'MIA' && slot === 0 && dayIndex % 5 === 0;
  const cancelled = origin === 'BAQ' && destination === 'BOG' && slot === 0 && dayIndex % 6 === 0;
  if (soldOut) return FlightStatus.SOLD_OUT;
  if (cancelled) return FlightStatus.CANCELLED;
  if (delayed) return FlightStatus.DELAYED;
  return FlightStatus.SCHEDULED;
}
