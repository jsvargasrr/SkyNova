export interface OperationalAirport {
  iataCode: string;
  name: string;
  city: string;
  countryCode: string;
  timeZone: string;
}

export interface SimulatedAirline {
  iataCode: string;
  name: string;
}

export interface RoutePlan {
  origin: string;
  destination: string;
  durationMinutes: number;
  distanceKm: number;
  baseFareCop: number;
  occupancyPercent: number;
  flightNumberBase: number;
}

export const operationalAirports: OperationalAirport[] = [
  {
    iataCode: 'MDE',
    name: 'José María Córdova',
    city: 'Medellín',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'BOG',
    name: 'El Dorado',
    city: 'Bogotá',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'CTG',
    name: 'Rafael Núñez',
    city: 'Cartagena',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'SMR',
    name: 'Simón Bolívar',
    city: 'Santa Marta',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'CLO',
    name: 'Alfonso Bonilla Aragón',
    city: 'Cali',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'BAQ',
    name: 'Ernesto Cortissoz',
    city: 'Barranquilla',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'MTR',
    name: 'Los Garzones',
    city: 'Montería',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'ADZ',
    name: 'Gustavo Rojas Pinilla',
    city: 'San Andrés',
    countryCode: 'CO',
    timeZone: 'America/Bogota',
  },
  {
    iataCode: 'PUJ',
    name: 'Punta Cana',
    city: 'Punta Cana',
    countryCode: 'DO',
    timeZone: 'America/Santo_Domingo',
  },
  {
    iataCode: 'MIA',
    name: 'Miami',
    city: 'Miami',
    countryCode: 'US',
    timeZone: 'America/New_York',
  },
  {
    iataCode: 'PTY',
    name: 'Tocumen',
    city: 'Ciudad de Panamá',
    countryCode: 'PA',
    timeZone: 'America/Panama',
  },
  {
    iataCode: 'CUN',
    name: 'Cancún',
    city: 'Cancún',
    countryCode: 'MX',
    timeZone: 'America/Cancun',
  },
];

export const simulatedAirlines: SimulatedAirline[] = [
  { iataCode: 'NV', name: 'Avianca' },
  { iataCode: 'CJ', name: 'LATAM Airlines' },
  { iataCode: 'ZD', name: 'JetSMART' },
];

export const catalogAirlines: SimulatedAirline[] = [
  ...simulatedAirlines,
  { iataCode: 'P5', name: 'Wingo' },
];

export const AIRCRAFT_CODE = 'A320N';
export const AIRCRAFT_NAME = 'Nova 320';
export const SEAT_COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
export const SEAT_ROWS = 18;
export const EXIT_ROWS = new Set([10, 11]);
export const PREFERENTIAL_ROWS = new Set([1, 2, 3]);

const oneWayRoutes: RoutePlan[] = [
  {
    origin: 'BOG',
    destination: 'MDE',
    durationMinutes: 55,
    distanceKm: 240,
    baseFareCop: 189000,
    occupancyPercent: 40,
    flightNumberBase: 210,
  },
  {
    origin: 'BOG',
    destination: 'CTG',
    durationMinutes: 80,
    distanceKm: 660,
    baseFareCop: 229000,
    occupancyPercent: 55,
    flightNumberBase: 220,
  },
  {
    origin: 'BOG',
    destination: 'SMR',
    durationMinutes: 90,
    distanceKm: 720,
    baseFareCop: 249000,
    occupancyPercent: 35,
    flightNumberBase: 230,
  },
  {
    origin: 'BOG',
    destination: 'CLO',
    durationMinutes: 60,
    distanceKm: 300,
    baseFareCop: 199000,
    occupancyPercent: 30,
    flightNumberBase: 240,
  },
  {
    origin: 'BOG',
    destination: 'BAQ',
    durationMinutes: 85,
    distanceKm: 700,
    baseFareCop: 219000,
    occupancyPercent: 25,
    flightNumberBase: 250,
  },
  {
    origin: 'BOG',
    destination: 'MTR',
    durationMinutes: 70,
    distanceKm: 450,
    baseFareCop: 209000,
    occupancyPercent: 20,
    flightNumberBase: 260,
  },
  {
    origin: 'BOG',
    destination: 'ADZ',
    durationMinutes: 125,
    distanceKm: 1100,
    baseFareCop: 329000,
    occupancyPercent: 60,
    flightNumberBase: 270,
  },
  {
    origin: 'MDE',
    destination: 'CTG',
    durationMinutes: 70,
    distanceKm: 430,
    baseFareCop: 199000,
    occupancyPercent: 35,
    flightNumberBase: 310,
  },
  {
    origin: 'MDE',
    destination: 'SMR',
    durationMinutes: 80,
    distanceKm: 520,
    baseFareCop: 219000,
    occupancyPercent: 30,
    flightNumberBase: 320,
  },
  {
    origin: 'CTG',
    destination: 'SMR',
    durationMinutes: 45,
    distanceKm: 200,
    baseFareCop: 179000,
    occupancyPercent: 25,
    flightNumberBase: 330,
  },
  {
    origin: 'BOG',
    destination: 'MIA',
    durationMinutes: 240,
    distanceKm: 2420,
    baseFareCop: 890000,
    occupancyPercent: 45,
    flightNumberBase: 410,
  },
  {
    origin: 'BOG',
    destination: 'PTY',
    durationMinutes: 95,
    distanceKm: 760,
    baseFareCop: 420000,
    occupancyPercent: 30,
    flightNumberBase: 420,
  },
  {
    origin: 'BOG',
    destination: 'CUN',
    durationMinutes: 185,
    distanceKm: 1860,
    baseFareCop: 720000,
    occupancyPercent: 50,
    flightNumberBase: 430,
  },
  {
    origin: 'BOG',
    destination: 'PUJ',
    durationMinutes: 155,
    distanceKm: 1680,
    baseFareCop: 680000,
    occupancyPercent: 40,
    flightNumberBase: 440,
  },
  {
    origin: 'MDE',
    destination: 'MIA',
    durationMinutes: 255,
    distanceKm: 2480,
    baseFareCop: 940000,
    occupancyPercent: 35,
    flightNumberBase: 450,
  },
  {
    origin: 'CTG',
    destination: 'PTY',
    durationMinutes: 85,
    distanceKm: 490,
    baseFareCop: 390000,
    occupancyPercent: 20,
    flightNumberBase: 460,
  },
  {
    origin: 'MDE',
    destination: 'ADZ',
    durationMinutes: 95,
    distanceKm: 720,
    baseFareCop: 279000,
    occupancyPercent: 40,
    flightNumberBase: 470,
  },
  {
    origin: 'MDE',
    destination: 'PTY',
    durationMinutes: 100,
    distanceKm: 530,
    baseFareCop: 399000,
    occupancyPercent: 25,
    flightNumberBase: 480,
  },
  {
    origin: 'MDE',
    destination: 'BAQ',
    durationMinutes: 55,
    distanceKm: 330,
    baseFareCop: 189000,
    occupancyPercent: 30,
    flightNumberBase: 490,
  },
];

export const routePlans: RoutePlan[] = oneWayRoutes.flatMap((route) => [
  route,
  {
    ...route,
    origin: route.destination,
    destination: route.origin,
    flightNumberBase: route.flightNumberBase + 1,
  },
]);

export const departureSlots = [
  { id: 0, hours: 6, minutes: 40 },
  { id: 1, hours: 16, minutes: 20 },
] as const;

export const EXTRA_CHOICE_DAYS = 21;

export const extraDepartureSlots = [
  { id: 2, hours: 9, minutes: 5, stops: 0, fareRatio: 1.18, airlineShift: 1, layoverMinutes: 0 },
  { id: 3, hours: 11, minutes: 35, stops: 1, fareRatio: 0.76, airlineShift: 2, layoverMinutes: 75 },
  { id: 4, hours: 13, minutes: 50, stops: 0, fareRatio: 1.34, airlineShift: 2, layoverMinutes: 0 },
  { id: 5, hours: 19, minutes: 10, stops: 2, fareRatio: 0.62, airlineShift: 1, layoverMinutes: 140 },
  { id: 6, hours: 7, minutes: 15, stops: 0, fareRatio: 1.08, airlineShift: 0, layoverMinutes: 0 },
  { id: 7, hours: 8, minutes: 20, stops: 1, fareRatio: 0.81, airlineShift: 1, layoverMinutes: 60 },
  { id: 8, hours: 10, minutes: 10, stops: 0, fareRatio: 1.05, airlineShift: 2, layoverMinutes: 0 },
  { id: 9, hours: 12, minutes: 25, stops: 1, fareRatio: 0.7, airlineShift: 0, layoverMinutes: 90 },
  { id: 10, hours: 14, minutes: 40, stops: 2, fareRatio: 0.58, airlineShift: 2, layoverMinutes: 160 },
  { id: 11, hours: 15, minutes: 30, stops: 0, fareRatio: 1.22, airlineShift: 1, layoverMinutes: 0 },
  { id: 12, hours: 17, minutes: 45, stops: 1, fareRatio: 0.88, airlineShift: 0, layoverMinutes: 50 },
  { id: 13, hours: 21, minutes: 5, stops: 0, fareRatio: 0.95, airlineShift: 2, layoverMinutes: 0 },
] as const;
