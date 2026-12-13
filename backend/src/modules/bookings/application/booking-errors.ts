export class BookingNotFoundError extends Error {
  constructor() {
    super('Booking not found');
  }
}

export class InvalidCheckoutError extends Error {
  constructor(message = 'Invalid checkout') {
    super(message);
  }
}

export class HoldExpiredError extends Error {
  constructor(
    readonly released: Array<{ flightId: string; seatNumber: string; version: number }> = [],
  ) {
    super('Hold expired');
  }
}

export class HoldNotFoundError extends Error {
  constructor() {
    super('Hold not found');
  }
}

export class CheckoutConflictError extends Error {
  constructor() {
    super('Seat is not available');
  }
}
