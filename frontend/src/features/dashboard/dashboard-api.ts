import type {
  ActivityEntry,
  AdminBookingRow,
  AdminFlightDetail,
  AdminPaymentRow,
  BookingStatus,
  DashboardCharts,
  FlightMetrics,
  PaymentStatus,
} from '@skynova/shared';

const TOKEN_KEY = 'skynova.adminToken';

export class DashboardRequestError extends Error {
  constructor(readonly status: number) {
    super('Dashboard failed');
  }
}

export function adminToken(): string {
  return sessionStorage.getItem(TOKEN_KEY) ?? '';
}

export function storeAdminToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
}

export async function loginAdmin(username: string, password: string): Promise<void> {
  const response = await fetch('/api/v1/admin/session', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  const body = (await response.json()) as { token?: string };
  if (!body.token) throw new DashboardRequestError(500);
  storeAdminToken(body.token);
}

export async function loadDashboard(date: string, signal?: AbortSignal): Promise<FlightMetrics[]> {
  const response = await fetch(`/api/v1/admin/flights?date=${date}`, {
    signal,
    headers: authHeaders(),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<FlightMetrics[]>;
}

export async function changeFlightStatus(
  flightId: string,
  status: 'DELAYED' | 'CANCELLED' | 'SCHEDULED',
): Promise<FlightMetrics> {
  const response = await fetch(`/api/v1/admin/flights/${flightId}/status`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ status }),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<FlightMetrics>;
}

export async function loadCharts(date: string, signal?: AbortSignal): Promise<DashboardCharts> {
  const response = await fetch(`/api/v1/admin/charts?date=${date}`, {
    signal,
    headers: authHeaders(),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<DashboardCharts>;
}

export async function loadActivity(): Promise<ActivityEntry[]> {
  const response = await fetch('/api/v1/admin/activity', { headers: authHeaders() });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<ActivityEntry[]>;
}

export async function loadHoldDuration(): Promise<number> {
  const response = await fetch('/api/v1/admin/settings', { headers: authHeaders() });
  if (!response.ok) throw new DashboardRequestError(response.status);
  const body = (await response.json()) as { seatHoldSeconds?: number };
  if (typeof body.seatHoldSeconds !== 'number') throw new DashboardRequestError(500);
  return body.seatHoldSeconds;
}

export async function saveHoldDuration(seatHoldSeconds: number): Promise<number> {
  const response = await fetch('/api/v1/admin/settings/hold-duration', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ seatHoldSeconds }),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  const body = (await response.json()) as { seatHoldSeconds?: number };
  if (typeof body.seatHoldSeconds !== 'number') throw new DashboardRequestError(500);
  return body.seatHoldSeconds;
}

export async function loadFlightDetail(
  flightId: string,
  signal?: AbortSignal,
): Promise<AdminFlightDetail> {
  const response = await fetch(`/api/v1/admin/flights/${flightId}`, {
    signal,
    headers: authHeaders(),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<AdminFlightDetail>;
}

export async function loadAdminBookings(
  date: string,
  status: BookingStatus | '',
  signal?: AbortSignal,
): Promise<AdminBookingRow[]> {
  const query = new URLSearchParams({ date });
  if (status) query.set('status', status);
  const response = await fetch(`/api/v1/admin/bookings?${query}`, {
    signal,
    headers: authHeaders(),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<AdminBookingRow[]>;
}

export async function loadAdminPayments(
  date: string,
  status: PaymentStatus | '',
  signal?: AbortSignal,
): Promise<AdminPaymentRow[]> {
  const query = new URLSearchParams({ date });
  if (status) query.set('status', status);
  const response = await fetch(`/api/v1/admin/payments?${query}`, {
    signal,
    headers: authHeaders(),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<AdminPaymentRow[]>;
}

export async function loadFlightMetrics(flightId: string): Promise<FlightMetrics> {
  const response = await fetch(`/api/v1/admin/flights/${flightId}/metrics`, {
    headers: authHeaders(),
  });
  if (!response.ok) throw new DashboardRequestError(response.status);
  return response.json() as Promise<FlightMetrics>;
}

function authHeaders(): Record<string, string> {
  const token = adminToken();
  return token ? { authorization: `Bearer ${token}` } : {};
}
