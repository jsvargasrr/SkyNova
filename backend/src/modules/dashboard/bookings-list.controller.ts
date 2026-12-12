import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { BookingStatus, type AdminBookingRow } from '@skynova/shared';
import { z } from 'zod';
import { AdminAuthGuard } from './admin-auth.guard';
import { firstString, isIsoDate } from './admin-date';
import { BookingsListQuery } from './bookings-list.query';

const dateSchema = z.string().refine(isIsoDate);
const statusSchema = z.enum([
  BookingStatus.Draft,
  BookingStatus.PendingPayment,
  BookingStatus.Confirmed,
  BookingStatus.Expired,
  BookingStatus.Cancelled,
]);

@Controller('admin/bookings')
@UseGuards(AdminAuthGuard)
export class BookingsListController {
  constructor(private readonly bookings: BookingsListQuery) {}

  @Get()
  list(
    @Query('date') date: unknown,
    @Query('status') status: unknown,
  ): Promise<AdminBookingRow[]> {
    const parsedDate = dateSchema.safeParse(firstString(date));
    if (!parsedDate.success) throw new BadRequestException('Invalid dashboard date');
    const rawStatus = firstString(status);
    if (rawStatus === undefined || rawStatus === '') {
      return this.bookings.forDate(parsedDate.data);
    }
    const parsedStatus = statusSchema.safeParse(rawStatus);
    if (!parsedStatus.success) throw new BadRequestException('Invalid booking status');
    return this.bookings.forDate(parsedDate.data, parsedStatus.data);
  }
}
