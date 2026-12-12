import type { FlightSeatMap, SeatHoldView } from '@skynova/shared';
import { holdOwner } from '@/features/holds/owner';

export class HoldRequestError extends Error {
  constructor(readonly status: number) {
    super('Hold request failed');
  }
}

export function loadSeatMap(flightId: string, signal?: AbortSignal): Promise<FlightSeatMap> {
  return request<FlightSeatMap>(`/api/v1/flights/${flightId}/seats`, { signal });
}

export function holdSeat(
  flightId: string,
  seatNumber: string,
  holdId?: string,
): Promise<SeatHoldView> {
  return request<SeatHoldView>(`/api/v1/flights/${flightId}/seats/${seatNumber}/hold`, {
    method: 'POST',
    body: JSON.stringify(holdId ? { holdId } : {}),
  });
}

export async function releaseHold(holdId: string): Promise<void> {
  await request<undefined>(`/api/v1/holds/${holdId}`, { method: 'DELETE' });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('x-skynova-owner', holdOwner());
  if (init?.body) headers.set('content-type', 'application/json');
  const response = await fetch(path, { ...init, headers });
  if (!response.ok) throw new HoldRequestError(response.status);
  if (response.status === 204 || response.headers.get('content-length') === '0')
    return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
