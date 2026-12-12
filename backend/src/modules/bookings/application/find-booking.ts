import { Injectable } from '@nestjs/common';
import type { BookingView } from '@skynova/shared';
import { BookingNotFoundError } from './booking-errors';
import { bookingQrSvg } from './booking-qr';
import { BookingRepository } from './booking.repository';

@Injectable()
export class FindBooking {
  constructor(private readonly bookings: BookingRepository) {}

  async execute(code: string, email: string): Promise<BookingView> {
    const view = await this.bookings.findConfirmed(code, email.trim().toLowerCase());
    if (!view?.code) throw new BookingNotFoundError();
    return { ...view, qrSvg: await bookingQrSvg(view.code) };
  }
}
