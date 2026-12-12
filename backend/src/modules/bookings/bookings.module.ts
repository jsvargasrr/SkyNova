import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { PaymentsModule } from '../payments/payments.module';
import { BookingRepository } from './application/booking.repository';
import { ConfirmBooking } from './application/confirm-booking';
import { CreateBooking } from './application/create-booking';
import { DownloadTicket } from './application/download-ticket';
import { FindBooking } from './application/find-booking';
import { GetBooking } from './application/get-booking';
import { PrismaBookingRepository } from './infrastructure/prisma-booking.repository';
import { BookingsController } from './presentation/bookings.controller';
import { WompiEventsController } from './presentation/wompi-events.controller';

@Module({
  imports: [InventoryModule, PaymentsModule],
  controllers: [BookingsController, WompiEventsController],
  providers: [
    CreateBooking,
    ConfirmBooking,
    GetBooking,
    FindBooking,
    DownloadTicket,
    { provide: BookingRepository, useClass: PrismaBookingRepository },
  ],
})
export class BookingsModule {}
