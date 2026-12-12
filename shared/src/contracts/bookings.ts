import type { BookingStatus, PassengerType, PaymentStatus } from '../enums/inventory';

export interface CheckoutPassenger {
  type: PassengerType;
  firstName: string;
  lastName: string;
  documentType: 'CC' | 'CE' | 'PA' | 'TI';
  documentNumber: string;
  birthDate: string;
  seatNumber: string | null;
  returnSeatNumber?: string | null;
}

export interface CreateBookingRequest {
  holdId: string;
  contactEmail: string;
  countryCode: string;
  contactPhone: string;
  passengers: CheckoutPassenger[];
}

export interface ConfirmBookingRequest {
  idempotencyKey: string;
  outcome: 'APPROVED' | 'DECLINED';
}

export interface BookingPassengerView {
  type: PassengerType;
  firstName: string;
  lastName: string;
  seatNumber: string | null;
  returnSeatNumber: string | null;
  appliedFareCop: number;
}

export interface BookingFlightView {
  flightNumber: string;
  origin: string;
  destination: string;
  departureAt: string;
  timeZone: string;
}

export interface BookingView {
  id: string;
  code: string | null;
  status: BookingStatus;
  currency: 'COP';
  totalCop: number;
  holdId: string;
  expiresAt: string;
  contactEmail: string;
  flight: BookingFlightView;
  flights: BookingFlightView[];
  passengers: BookingPassengerView[];
  paymentStatus: PaymentStatus | null;
}
