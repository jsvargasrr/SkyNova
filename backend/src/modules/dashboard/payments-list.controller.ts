import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { PaymentStatus, type AdminPaymentRow } from '@skynova/shared';
import { z } from 'zod';
import { AdminAuthGuard } from './admin-auth.guard';
import { firstString, isIsoDate } from './admin-date';
import { PaymentsListQuery } from './payments-list.query';

const dateSchema = z.string().refine(isIsoDate);
const statusSchema = z.enum([
  PaymentStatus.Pending,
  PaymentStatus.Approved,
  PaymentStatus.Declined,
  PaymentStatus.Failed,
  PaymentStatus.RefundPending,
  PaymentStatus.Refunded,
]);

@Controller('admin/payments')
@UseGuards(AdminAuthGuard)
export class PaymentsListController {
  constructor(private readonly payments: PaymentsListQuery) {}

  @Get()
  list(
    @Query('date') date: unknown,
    @Query('status') status: unknown,
  ): Promise<AdminPaymentRow[]> {
    const parsedDate = dateSchema.safeParse(firstString(date));
    if (!parsedDate.success) throw new BadRequestException('Invalid dashboard date');
    const rawStatus = firstString(status);
    if (rawStatus === undefined || rawStatus === '') {
      return this.payments.forDate(parsedDate.data);
    }
    const parsedStatus = statusSchema.safeParse(rawStatus);
    if (!parsedStatus.success) throw new BadRequestException('Invalid payment status');
    return this.payments.forDate(parsedDate.data, parsedStatus.data);
  }
}
