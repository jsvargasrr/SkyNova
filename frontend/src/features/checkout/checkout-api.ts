import type { BookingView, CheckoutPassenger, PaymentCard, PaymentConfig } from '@skynova/shared';
import { holdOwner } from '@/features/holds/owner';

export class CheckoutRequestError extends Error {
  constructor(readonly status: number) {
    super('Checkout request failed');
  }
}

export function createBooking(input: {
  holdId: string;
  contactEmail: string;
  countryCode: string;
  contactPhone: string;
  passengers: CheckoutPassenger[];
}): Promise<BookingView> {
  return request<BookingView>('/api/v1/bookings', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function loadBooking(id: string): Promise<BookingView> {
  return request<BookingView>(`/api/v1/bookings/${id}`);
}

export function paymentConfig(): Promise<PaymentConfig> {
  return request<PaymentConfig>('/api/v1/payments/config');
}

export function confirmBooking(
  id: string,
  idempotencyKey: string,
  payment: { outcome?: 'APPROVED' | 'DECLINED'; acceptedTerms?: boolean; card?: PaymentCard },
): Promise<BookingView> {
  return request<BookingView>(`/api/v1/bookings/${id}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ idempotencyKey, ...payment }),
  });
}

export async function downloadTicket(id: string): Promise<void> {
  const headers = new Headers();
  headers.set('x-skynova-owner', holdOwner());
  const response = await fetch(`/api/v1/bookings/${id}/ticket.pdf`, { headers });
  if (!response.ok) throw new CheckoutRequestError(response.status);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'skynova-ticket.pdf';
  link.click();
  URL.revokeObjectURL(url);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('x-skynova-owner', holdOwner());
  if (init?.body) headers.set('content-type', 'application/json');
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) throw new CheckoutRequestError(response.status);
  return (await response.json()) as T;
}
