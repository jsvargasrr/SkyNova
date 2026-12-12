import type { BookingView, CheckoutPassenger } from '@skynova/shared';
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

export function confirmBooking(
  id: string,
  idempotencyKey: string,
  outcome: 'APPROVED' | 'DECLINED',
): Promise<BookingView> {
  return request<BookingView>(`/api/v1/bookings/${id}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ idempotencyKey, outcome }),
  });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('x-skynova-owner', holdOwner());
  if (init?.body) headers.set('content-type', 'application/json');
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) throw new CheckoutRequestError(response.status);
  return (await response.json()) as T;
}
