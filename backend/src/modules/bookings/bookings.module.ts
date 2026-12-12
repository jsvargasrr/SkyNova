import { Module } from '@nestjs/common';
import { InventoryModule } from '../inventory/inventory.module';
import { PaymentsModule } from '../payments/payments.module';
import { BookingRepository } from './application/booking.repository';
import { ConfirmBooking } from './application/confirm-booking';
import { CreateBooking } from './application/create-booking';
import { GetBooking } from './application/get-booking';
import { PrismaBookingRepository } from './infrastructure/prisma-booking.repository';
import { BookingsController } from './presentation/bookings.controller';

@Module({
  imports: [InventoryModule, PaymentsModule],
  controllers: [BookingsController],
  providers: [
    CreateBooking,
    ConfirmBooking,
    GetBooking,
    { provide: BookingRepository, useClass: PrismaBookingRepository },
  ],
})
export class BookingsModule {}
