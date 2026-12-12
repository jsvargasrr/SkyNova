import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Response } from 'express';
import { PassengerType, type BookingView } from '@skynova/shared';
import { z } from 'zod';
import {
  BookingNotFoundError,
  CheckoutConflictError,
  HoldExpiredError,
  HoldNotFoundError,
  InvalidCheckoutError,
} from '../application/booking-errors';
import { ConfirmBooking } from '../application/confirm-booking';
import { CreateBooking } from '../application/create-booking';
import { DownloadTicket } from '../application/download-ticket';
import { FindBooking } from '../application/find-booking';
import { GetBooking } from '../application/get-booking';
import { PaymentUnavailableError } from '../../payments/application/payment-errors';

const uuid = z.string().uuid();
const passengerSchema = z.object({
  type: z.enum([PassengerType.Adult, PassengerType.Child, PassengerType.Infant]),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  documentType: z.enum(['CC', 'CE', 'PA', 'TI']),
  documentNumber: z.string().trim().min(4).max(20),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  seatNumber: z
    .string()
    .regex(/^[0-9]{1,2}[A-F]$/)
    .nullable(),
  returnSeatNumber: z
    .string()
    .regex(/^[0-9]{1,2}[A-F]$/)
    .nullable()
    .optional(),
});

const createSchema = z.object({
  holdId: uuid,
  contactEmail: z.string().trim().email().max(120),
  countryCode: z.string().trim().min(2).max(3),
  contactPhone: z
    .string()
    .trim()
    .regex(/^\d{6,15}$/),
  passengers: z.array(passengerSchema).min(1).max(9),
});

const confirmSchema = z.object({
  idempotencyKey: uuid,
  outcome: z.enum(['APPROVED', 'DECLINED']).optional(),
  acceptedTerms: z.boolean().optional(),
  card: z
    .object({
      number: z.string().regex(/^\d{13,19}$/),
      cvc: z.string().regex(/^\d{3,4}$/),
      expMonth: z.string().regex(/^(0[1-9]|1[0-2])$/),
      expYear: z.string().regex(/^\d{2}$/),
      holder: z.string().trim().min(3).max(80),
    })
    .optional(),
});

@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly createBooking: CreateBooking,
    private readonly confirmBooking: ConfirmBooking,
    private readonly getBooking: GetBooking,
    private readonly findBooking: FindBooking,
    private readonly downloadTicket: DownloadTicket,
  ) {}

  @Get('lookup/ticket.pdf')
  async lookupTicket(
    @Query('code') code: string | undefined,
    @Query('email') email: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const lookup = parseLookup(code, email);
    const pdf = await this.run(() => this.downloadTicket.executeByCode(lookup.code, lookup.email));
    response.setHeader('content-type', 'application/pdf');
    response.setHeader('content-disposition', 'attachment; filename="skynova-ticket.pdf"');
    response.send(pdf);
  }

  @Get('lookup')
  lookup(
    @Query('code') code: string | undefined,
    @Query('email') email: string | undefined,
  ): Promise<BookingView> {
    const lookup = parseLookup(code, email);
    return this.run(() => this.findBooking.execute(lookup.code, lookup.email));
  }

  @Post()
  create(
    @Headers('x-skynova-owner') ownerHeader: string | undefined,
    @Body() body: unknown,
  ): Promise<BookingView> {
    const owner = parseUuid(ownerHeader, 'Invalid hold owner');
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid checkout');
    return this.run(() => this.createBooking.execute({ ...parsed.data, ownerToken: owner }));
  }

  @Get(':id/ticket.pdf')
  async ticket(
    @Param('id') id: string,
    @Headers('x-skynova-owner') ownerHeader: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    const bookingId = parseUuid(id, 'Invalid booking');
    const owner = parseUuid(ownerHeader, 'Invalid hold owner');
    const pdf = await this.run(() => this.downloadTicket.execute(bookingId, owner));
    response.setHeader('content-type', 'application/pdf');
    response.setHeader('content-disposition', 'attachment; filename="skynova-ticket.pdf"');
    response.send(pdf);
  }

  @Get(':id')
  get(
    @Param('id') id: string,
    @Headers('x-skynova-owner') ownerHeader: string | undefined,
  ): Promise<BookingView> {
    const bookingId = parseUuid(id, 'Invalid booking');
    const owner = parseUuid(ownerHeader, 'Invalid hold owner');
    return this.run(() => this.getBooking.execute(bookingId, owner));
  }

  @Post(':id/confirm')
  confirm(
    @Param('id') id: string,
    @Headers('x-skynova-owner') ownerHeader: string | undefined,
    @Body() body: unknown,
  ): Promise<BookingView> {
    const bookingId = parseUuid(id, 'Invalid booking');
    const owner = parseUuid(ownerHeader, 'Invalid hold owner');
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid checkout');
    return this.run(() =>
      this.confirmBooking.execute({ ...parsed.data, bookingId, ownerToken: owner }),
    );
  }

  private async run<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (error instanceof HoldNotFoundError || error instanceof BookingNotFoundError) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof InvalidCheckoutError) throw new BadRequestException(error.message);
      if (error instanceof HoldExpiredError || error instanceof CheckoutConflictError) {
        throw new ConflictException(error.message);
      }
      if (error instanceof PaymentUnavailableError) {
        throw new ServiceUnavailableException(error.message);
      }
      throw error;
    }
  }
}

function parseUuid(value: string | undefined, message: string): string {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new BadRequestException(message);
  return parsed.data;
}

function parseLookup(code: string | undefined, email: string | undefined): {
  code: string;
  email: string;
} {
  const parsed = z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9]{6}$/),
      email: z.string().trim().email().max(120),
    })
    .safeParse({ code, email });
  if (!parsed.success) throw new BadRequestException('Invalid booking lookup');
  return parsed.data;
}
