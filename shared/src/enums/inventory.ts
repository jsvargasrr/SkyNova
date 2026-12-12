export const SeatStatus = {
  Available: 'AVAILABLE',
  Held: 'HELD',
  Booked: 'BOOKED',
} as const;

export type SeatStatus = (typeof SeatStatus)[keyof typeof SeatStatus];

export const BookingStatus = {
  Draft: 'DRAFT',
  PendingPayment: 'PENDING_PAYMENT',
  Confirmed: 'CONFIRMED',
  Expired: 'EXPIRED',
  Cancelled: 'CANCELLED',
} as const;

export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export const PaymentStatus = {
  Pending: 'PENDING',
  Approved: 'APPROVED',
  Declined: 'DECLINED',
  Failed: 'FAILED',
  RefundPending: 'REFUND_PENDING',
  Refunded: 'REFUNDED',
} as const;

export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const PassengerType = {
  Adult: 'ADULT',
  Child: 'CHILD',
  Infant: 'INFANT',
} as const;

export type PassengerType = (typeof PassengerType)[keyof typeof PassengerType];

export const FlightStatus = {
  Scheduled: 'SCHEDULED',
  Delayed: 'DELAYED',
  Cancelled: 'CANCELLED',
  SoldOut: 'SOLD_OUT',
} as const;

export type FlightStatus = (typeof FlightStatus)[keyof typeof FlightStatus];
