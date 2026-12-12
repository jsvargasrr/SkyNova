import { Injectable } from '@nestjs/common';
import {
  BookingStatus as PrismaBookingStatus,
  PaymentStatus as PrismaPaymentStatus,
} from '@prisma/client';
import { BookingStatus, PaymentStatus, type AdminPaymentRow } from '@skynova/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { addCalendarDays, zonedTimeToUtc } from '../inventory/infrastructure/zoned-time';

@Injectable()
export class PaymentsListQuery {
  constructor(private readonly prisma: PrismaService) {}

  async forDate(date: string, status?: PaymentStatus): Promise<AdminPaymentRow[]> {
    const from = zonedTimeToUtc(date, 0, 0, 'America/Bogota');
    const until = zonedTimeToUtc(addCalendarDays(date, 1), 0, 0, 'America/Bogota');
    const payments = await this.prisma.payment.findMany({
      where: {
        createdAt: { gte: from, lt: until },
        ...(status ? { status: status as PrismaPaymentStatus } : {}),
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        amountCop: true,
        provider: true,
        providerReference: true,
        createdAt: true,
        booking: { select: { id: true, code: true, status: true } },
      },
    });

    return payments.map((payment) => ({
      id: payment.id,
      bookingId: payment.booking.id,
      bookingCode:
        payment.booking.status === PrismaBookingStatus.CONFIRMED ? payment.booking.code : null,
      bookingStatus: payment.booking.status as BookingStatus,
      status: payment.status as PaymentStatus,
      amountCop: payment.amountCop,
      provider: payment.provider,
      providerReference: payment.providerReference,
      createdAt: payment.createdAt.toISOString(),
    }));
  }
}
