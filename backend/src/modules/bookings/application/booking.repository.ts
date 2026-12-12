import type { BookingView, CheckoutPassenger } from '@skynova/shared';
import type { PaymentDecision } from '../../payments/application/payment-gateway';

export interface CreateBookingCommand {
  ownerToken: string;
  holdId: string;
  contactEmail: string;
  contactPhone: string;
  passengers: CheckoutPassenger[];
}

export interface OwnedBooking {
  view: BookingView;
  totalCop: number;
  status: BookingView['status'];
  paymentKeys: string[];
  contactEmail: string;
  expiresAt: string;
}

export interface LatePaymentCommand {
  bookingId: string;
  ownerToken: string;
  idempotencyKey: string;
  decision: PaymentDecision;
}

export interface ConfirmBookingCommand {
  bookingId: string;
  ownerToken: string;
  idempotencyKey: string;
  decision: PaymentDecision;
}

export interface ConfirmBookingResult {
  view: BookingView;
  bookedSeats: Array<{ flightId: string; seatNumber: string; version: number }>;
  fresh: boolean;
}

export abstract class BookingRepository {
  abstract create(command: CreateBookingCommand): Promise<BookingView>;
  abstract findOwned(id: string, ownerToken: string): Promise<OwnedBooking | null>;
  abstract findConfirmed(code: string, email: string): Promise<BookingView | null>;
  abstract confirm(command: ConfirmBookingCommand): Promise<ConfirmBookingResult>;
  abstract recordLatePayment(command: LatePaymentCommand): Promise<void>;
  abstract recordProviderLatePayment(
    bookingId: string,
    idempotencyKey: string,
    decision: PaymentDecision,
  ): Promise<void>;
  abstract settleProviderPayment(command: ConfirmBookingCommand): Promise<ConfirmBookingResult>;
}
