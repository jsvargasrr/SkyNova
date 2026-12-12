import { Injectable } from '@nestjs/common';
import type { BookingView } from '@skynova/shared';
import { BookingNotFoundError } from './booking-errors';
import { BookingRepository } from './booking.repository';

@Injectable()
export class GetBooking {
  constructor(private readonly bookings: BookingRepository) {}

  async execute(id: string, ownerToken: string): Promise<BookingView> {
    const booking = await this.bookings.findOwned(id, ownerToken);
    if (!booking) throw new BookingNotFoundError();
    return booking.view;
  }
}
