import { Injectable } from '@nestjs/common';
import type { BookingView } from '@skynova/shared';
import { BookingNotFoundError } from './booking-errors';
import { bookingQrSvg } from './booking-qr';
import { BookingRepository } from './booking.repository';

@Injectable()
export class GetBooking {
  constructor(private readonly bookings: BookingRepository) {}

  async execute(id: string, ownerToken: string): Promise<BookingView> {
    const booking = await this.bookings.findOwned(id, ownerToken);
    if (!booking) throw new BookingNotFoundError();
    if (!booking.view.code) return booking.view;
    return { ...booking.view, qrSvg: await bookingQrSvg(booking.view.code) };
  }
}
