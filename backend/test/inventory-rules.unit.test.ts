import { firstString, isIsoDate } from '../src/modules/dashboard/admin-date';
import {
  flightWindowDays,
  flightWindowEnabled,
} from '../src/modules/inventory/infrastructure/flight-window';
import { validSeconds } from '../src/modules/inventory/infrastructure/hold-duration';
import {
  addCalendarDays,
  zonedTimeToUtc,
} from '../src/modules/inventory/infrastructure/zoned-time';

describe('inventory rules', () => {
  it('accepts a hold duration between 60 and 1800 seconds', () => {
    expect(validSeconds(60)).toBe(60);
    expect(validSeconds(480)).toBe(480);
    expect(validSeconds(1800)).toBe(1800);
    expect(validSeconds(30)).toBeNull();
    expect(validSeconds(1801)).toBeNull();
    expect(validSeconds(120.5)).toBeNull();
  });

  it('keeps the Bogota calendar and the morning departure in UTC', () => {
    expect(addCalendarDays('2026-12-12', 90)).toBe('2027-03-12');
    expect(zonedTimeToUtc('2026-12-12', 6, 40, 'America/Bogota').toISOString()).toBe(
      '2026-12-12T11:40:00.000Z',
    );
  });

  it('falls back when the flight window setting is out of range', () => {
    expect(flightWindowDays({ FLIGHT_WINDOW_DAYS: '90' })).toBe(90);
    expect(flightWindowDays({ FLIGHT_WINDOW_DAYS: '0' })).toBe(90);
    expect(flightWindowDays({ FLIGHT_WINDOW_DAYS: '91' })).toBe(90);
    expect(flightWindowEnabled({ FLIGHT_WINDOW_ENABLED: 'false' })).toBe(false);
    expect(flightWindowEnabled({})).toBe(true);
  });

  it('accepts a real calendar date and the first query string', () => {
    expect(isIsoDate('2026-12-12')).toBe(true);
    expect(isIsoDate('2026-02-31')).toBe(false);
    expect(isIsoDate('12-12-2026')).toBe(false);
    expect(firstString(['2026-12-12', '2026-12-13'])).toBe('2026-12-12');
    expect(firstString(1)).toBeUndefined();
  });
});
