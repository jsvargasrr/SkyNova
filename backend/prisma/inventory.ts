import { PassengerType, PrismaClient } from '@prisma/client';
import { defaultSettings } from '@skynova/shared';
import {
  AIRCRAFT_CODE,
  AIRCRAFT_NAME,
  EXIT_ROWS,
  PREFERENTIAL_ROWS,
  SEAT_COLUMNS,
  SEAT_ROWS,
  operationalAirports,
  routePlans,
  simulatedAirlines,
} from '../src/modules/inventory/infrastructure/network';

export {
  generateFlightWindow,
  todayInBogota,
} from '../src/modules/inventory/infrastructure/flight-window';

const CHILD_FARE_PERCENT = 75;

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
      update: key === 'SEAT_HOLD_SECONDS' ? {} : { value },
      create: { key, value },
    });
  }
}
