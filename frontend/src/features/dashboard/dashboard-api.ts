import type { FlightMetrics } from '@skynova/shared';

export async function loadDashboard(date: string, signal?: AbortSignal): Promise<FlightMetrics[]> {
  const response = await fetch(`/api/v1/admin/flights?date=${date}`, { signal });
  if (!response.ok) throw new Error('Dashboard failed');
  return response.json() as Promise<FlightMetrics[]>;
}

export async function loadFlightMetrics(flightId: string): Promise<FlightMetrics> {
  const response = await fetch(`/api/v1/admin/flights/${flightId}/metrics`);
  if (!response.ok) throw new Error('Flight metrics failed');
  return response.json() as Promise<FlightMetrics>;
}
