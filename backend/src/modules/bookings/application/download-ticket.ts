import { Injectable } from '@nestjs/common';
import { BookingNotFoundError } from './booking-errors';
import { BookingRepository } from './booking.repository';
import { FindBooking } from './find-booking';
import { GetBooking } from './get-booking';
import { ticketPdf } from './ticket-pdf';

@Injectable()
export class DownloadTicket {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly getBooking: GetBooking,
    private readonly findBooking: FindBooking,
  ) {}

  async execute(id: string, ownerToken: string): Promise<Buffer> {
    const booking = await this.bookings.findOwned(id, ownerToken);
    if (!booking || booking.status !== 'CONFIRMED' || !booking.view.code) {
      throw new BookingNotFoundError();
    }
    const view = await this.getBooking.execute(id, ownerToken);
    return ticketPdf(view);
  }

  async executeByCode(code: string, email: string): Promise<Buffer> {
    return ticketPdf(await this.findBooking.execute(code, email));
  }
}
