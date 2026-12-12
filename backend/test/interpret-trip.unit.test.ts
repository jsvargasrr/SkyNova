import { interpretTrip, type TripAirport } from '../src/modules/assistant/interpret-trip';

const airports: TripAirport[] = [
  { iataCode: 'BOG', city: 'Bogotá', name: 'El Dorado' },
  { iataCode: 'MDE', city: 'Medellín', name: 'José María Córdova' },
  { iataCode: 'CTG', city: 'Cartagena', name: 'Rafael Núñez' },
];

describe('interpretTrip', () => {
  it('reads a Spanish one-way phrase', () => {
    expect(
      interpretTrip('Quiero ir de Bogotá a Medellín el 12 de diciembre', airports, '2026-12-12'),
    ).toEqual({
      origin: 'BOG',
      destination: 'MDE',
      date: '2026-12-12',
      returnDate: null,
      adults: 1,
      children: 0,
      infants: 0,
    });
  });

  it('reads IATA codes and a round trip', () => {
    expect(
      interpretTrip(
        'ida y vuelta BOG a CTG el 2026-12-12 y el 2026-12-13, 2 adultos y 1 niño',
        airports,
        '2026-12-01',
      ),
    ).toEqual({
      origin: 'BOG',
      destination: 'CTG',
      date: '2026-12-12',
      returnDate: '2026-12-13',
      adults: 2,
      children: 1,
      infants: 0,
    });
  });

  it('rejects a phrase without a date, the same airport, or a round trip without return', () => {
    expect(interpretTrip('Quiero ir de Bogotá a Medellín', airports, '2026-12-12')).toBeNull();
    expect(interpretTrip('BOG a BOG el 12 de diciembre', airports, '2026-12-12')).toBeNull();
    expect(
      interpretTrip('ida y vuelta de Bogotá a Medellín el 12 de diciembre', airports, '2026-12-12'),
    ).toBeNull();
  });

  it('rejects more infants than adults', () => {
    expect(
      interpretTrip(
        'Bogotá a Medellín el 12 de diciembre, 1 adulto y 2 bebés',
        airports,
        '2026-12-12',
      ),
    ).toBeNull();
  });
});
