import { Injectable } from '@nestjs/common';
import { findCountryByCode, type BookingView, type CheckoutPassenger } from '@skynova/shared';
import { InvalidCheckoutError } from './booking-errors';
import { BookingRepository } from './booking.repository';

export interface CreateBookingInput {
  ownerToken: string;
  holdId: string;
  contactEmail: string;
  countryCode: string;
  contactPhone: string;
  passengers: CheckoutPassenger[];
}

@Injectable()
export class CreateBooking {
  constructor(private readonly bookings: BookingRepository) {}

  execute(input: CreateBookingInput): Promise<BookingView> {
    const country = findCountryByCode(input.countryCode);
    if (!country || !safeTest(country.phoneRegex, input.contactPhone)) {
      throw new InvalidCheckoutError('Invalid phone');
    }
    return this.bookings.create({
      ownerToken: input.ownerToken,
      holdId: input.holdId,
      contactEmail: input.contactEmail.trim().toLowerCase(),
      contactPhone: `+${country.phone}${input.contactPhone}`,
      passengers: input.passengers.map((passenger) => ({
        ...passenger,
        firstName: passenger.firstName.trim(),
        lastName: passenger.lastName.trim(),
        documentNumber: passenger.documentNumber.trim(),
      })),
    });
  }
}

function safeTest(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern).test(value);
  } catch {
    return false;
  }
}
