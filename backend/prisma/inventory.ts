import {
  Cabin,
  FlightStatus,
  PassengerType,
  Prisma,
  PrismaClient,
  SeatStatus,
} from '@prisma/client';
import { defaultSettings } from '@skynova/shared';
import {
  AIRCRAFT_CODE,
  AIRCRAFT_NAME,
  EXIT_ROWS,
  PREFERENTIAL_ROWS,
  SEAT_COLUMNS,
  SEAT_ROWS,
  departureSlots,
  operationalAirports,
  routePlans,
  simulatedAirlines,
} from './data/network';

const CHILD_FARE_PERCENT = 75;

export function todayInBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

export function addCalendarDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function zonedTimeToUtc(
  isoDate: string,
  hours: number,
  minutes: number,
  timeZone: string,
): Date {
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const asUtc = new Date(`${isoDate}T${hh}:${mm}:00Z`);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(asUtc).map((part) => [part.type, part.value]),
  );
  const zonedAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return new Date(asUtc.getTime() - (zonedAsUtc - asUtc.getTime()));
}

function hashPercent(value: string): number {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 33 + value.charCodeAt(index)) >>> 0;
  }
  return hash % 100;
}

function cabinLayout() {
  const seats = [];
  for (let row = 1; row <= SEAT_ROWS; row += 1) {
    for (const column of SEAT_COLUMNS) {
      seats.push({
        seatNumber: `${row}${column}`,
        rowNumber: row,
        columnLetter: column,
        isExit: EXIT_ROWS.has(row),
        isPreferential: PREFERENTIAL_ROWS.has(row),
      });
    }
  }
  return seats;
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

export async function seedReferenceData(prisma: PrismaClient): Promise<void> {
  for (const airport of operationalAirports) {
    await prisma.airport.upsert({
      where: { iataCode: airport.iataCode },
      update: {
        name: airport.name,
        city: airport.city,
        countryCode: airport.countryCode,
        timeZone: airport.timeZone,
      },
      create: airport,
    });
  }

  for (const airline of simulatedAirlines) {
    await prisma.airline.upsert({
      where: { iataCode: airline.iataCode },
      update: { name: airline.name },
      create: airline,
    });
  }

  const aircraft = await prisma.aircraft.upsert({
    where: { code: AIRCRAFT_CODE },
    update: { name: AIRCRAFT_NAME },
    create: { code: AIRCRAFT_CODE, name: AIRCRAFT_NAME },
  });

  const seatCount = await prisma.aircraftSeat.count({ where: { aircraftId: aircraft.id } });
  if (seatCount === 0) {
    await prisma.aircraftSeat.createMany({
      data: cabinLayout().map((seat) => ({ ...seat, aircraftId: aircraft.id })),
    });
  }

  const airports = await prisma.airport.findMany();
  const airportByCode = new Map(airports.map((airport) => [airport.iataCode, airport.id]));

  for (const route of routePlans) {
    const originId = airportByCode.get(route.origin);
    const destinationId = airportByCode.get(route.destination);
    if (!originId || !destinationId) {
      throw new Error(`Missing airport for ${route.origin}-${route.destination}`);
    }
    await prisma.route.upsert({
      where: { originId_destinationId: { originId, destinationId } },
      update: { durationMinutes: route.durationMinutes, distanceKm: route.distanceKm },
      create: {
        originId,
        destinationId,
        durationMinutes: route.durationMinutes,
        distanceKm: route.distanceKm,
      },
    });
  }

  const rules = [
    {
      type: PassengerType.ADULT,
      minAgeYears: 12,
      maxAgeYears: null,
      fareBasisPercent: 100,
      requiresSeat: true,
    },
    {
      type: PassengerType.CHILD,
      minAgeYears: 2,
      maxAgeYears: 11,
      fareBasisPercent: CHILD_FARE_PERCENT,
      requiresSeat: true,
    },
    {
      type: PassengerType.INFANT,
      minAgeYears: 0,
      maxAgeYears: 1,
      fareBasisPercent: 0,
      requiresSeat: false,
    },
  ];
  for (const rule of rules) {
    await prisma.passengerRule.upsert({
      where: { type: rule.type },
      update: rule,
      create: rule,
    });
  }

  const settings: Record<string, string> = {
    MAX_ADULTS: String(defaultSettings.maxAdults),
    MAX_CHILDREN: String(defaultSettings.maxChildren),
    MAX_INFANTS: String(defaultSettings.maxInfants),
    MAX_SEATED_PASSENGERS: String(defaultSettings.maxSeatedPassengers),
    MAX_INFANTS_PER_ADULT: String(defaultSettings.maxInfantsPerAdult),
    MIN_ADULTS: String(defaultSettings.minAdults),
    SEAT_HOLD_SECONDS: String(defaultSettings.seatHoldSeconds),
    SEARCH_WINDOW_DAYS: String(defaultSettings.searchWindowDays),
    DEFAULT_CURRENCY: defaultSettings.defaultCurrency,
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.systemSetting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }
}

export async function generateFlightWindow(
  prisma: PrismaClient,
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
        const arrivalAt = new Date(
          departureAt.getTime() + (plan.durationMinutes + extraMinutes) * 60_000,
        );
        const flightNumber = `${airlineCode}${plan.flightNumberBase}${slot.id}`;
        const key = `${flightNumber}|${departureAt.toISOString()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);
        drafts.push({
          occupancyPercent: plan.occupancyPercent,
          soldOut: status === FlightStatus.SOLD_OUT,
          baseFareCop: plan.baseFareCop,
          flight: {
            flightNumber,
            airlineId,
            routeId: route.id,
            aircraftId: aircraft.id,
            departureAt,
            arrivalAt,
            status,
          },
        });
      }
    });
  }

  let created = 0;
  for (let offset = 0; offset < drafts.length; offset += 100) {
    const chunk = drafts.slice(offset, offset + 100);
    await prisma.flight.createMany({ data: chunk.map((item) => item.flight) });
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
      await prisma.flightSeat.createMany({ data: seatRows.slice(seatOffset, seatOffset + 2000) });
    }
    await prisma.flightFare.createMany({ data: fareRows });
    created += flights.length;
  }

  return created;
}
