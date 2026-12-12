import { Injectable } from '@nestjs/common';
import { BookingNotFoundError } from './booking-errors';
import { BookingRepository } from './booking.repository';
import { GetBooking } from './get-booking';
import { ticketPdf } from './ticket-pdf';

@Injectable()
export class DownloadTicket {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly getBooking: GetBooking,
  ) {}

  async execute(id: string, ownerToken: string): Promise<Buffer> {
    const booking = await this.bookings.findOwned(id, ownerToken);
    if (!booking || booking.status !== 'CONFIRMED' || !booking.view.code) {
      throw new BookingNotFoundError();
    }
    const view = await this.getBooking.execute(id, ownerToken);
    return ticketPdf(view);
  }
}
