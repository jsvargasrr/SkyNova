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
} from '@nestjs/common';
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
import { GetBooking } from '../application/get-booking';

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
  outcome: z.enum(['APPROVED', 'DECLINED']),
});

@Controller('bookings')
export class BookingsController {
  constructor(
    private readonly createBooking: CreateBooking,
    private readonly confirmBooking: ConfirmBooking,
    private readonly getBooking: GetBooking,
  ) {}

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
      throw error;
    }
  }
}

function parseUuid(value: string | undefined, message: string): string {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw new BadRequestException(message);
  return parsed.data;
}
