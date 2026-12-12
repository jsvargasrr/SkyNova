export const product = {
  name: 'SkyNova',
  defaultCurrency: 'COP',
  businessTimeZone: 'America/Bogota',
} as const;

export const defaultSettings = {
  maxAdults: 9,
  maxChildren: 8,
  maxInfants: 9,
  maxSeatedPassengers: 9,
  maxInfantsPerAdult: 1,
  minAdults: 1,
  seatHoldSeconds: 480,
  searchWindowDays: 90,
  defaultCurrency: product.defaultCurrency,
} as const;
