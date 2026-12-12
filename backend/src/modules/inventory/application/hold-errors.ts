export class FlightNotFoundError extends Error {
  constructor() {
    super('Flight not found');
  }
}

export class SeatNotFoundError extends Error {
  constructor() {
    super('Seat not found');
  }
}

export class HoldNotFoundError extends Error {
  constructor() {
    super('Hold not found');
  }
}

export class SeatUnavailableError extends Error {
  constructor() {
    super('Seat is not available');
  }
}
