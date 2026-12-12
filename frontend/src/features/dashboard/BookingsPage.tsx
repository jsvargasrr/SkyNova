import {
  BookingStatus,
  defaultSettings,
  type AdminBookingRow,
} from '@skynova/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { DateField } from '@/features/home/DateField';
import { addCalendarDays } from '@/features/home/calendar';
import {
  DashboardRequestError,
  adminToken,
  clearAdminToken,
  loadAdminBookings,
} from '@/features/dashboard/dashboard-api';
import { AdminLogin } from '@/features/dashboard/DashboardPage';
import {
  flightSocketConnected,
  joinAdminRoom,
  subscribeDashboardUpdates,
  subscribeFlightSocket,
} from '@/features/holds/flight-socket';
import { formatClock, formatCop } from '@/features/search/format';

type Loaded =
  | { key: string; status: 'error' }
  | { key: string; status: 'ready'; bookings: AdminBookingRow[] };

const bookingStatuses = Object.values(BookingStatus);

export function BookingsPage() {
  const { t, i18n } = useTranslation();
  const live = useSyncExternalStore(subscribeFlightSocket, flightSocketConnected);
  const today = todayInBogota();
  const minDate = addCalendarDays(today, -90);
  const maxDate = addCalendarDays(today, defaultSettings.searchWindowDays);
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [token, setToken] = useState(adminToken);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = `${date}:${status}`;
  const state = !token
    ? ({ status: 'signedOut' } as const)
    : loaded?.key === key
      ? loaded
      : ({ status: 'loading' } as const);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const requested = key;
    loadAdminBookings(date, status, controller.signal)
      .then((bookings) => setLoaded({ key: requested, status: 'ready', bookings }))
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        if (error instanceof DashboardRequestError && error.status === 401) {
          clearAdminToken();
          setToken('');
          return;
        }
        setLoaded({ key: requested, status: 'error' });
      });
    return () => controller.abort();
  }, [date, key, status, token]);

  useEffect(() => {
    if (!token) return;
    const leave = joinAdminRoom(token);
    const unsubscribe = subscribeDashboardUpdates(() => {
      void loadAdminBookings(date, status)
        .then((bookings) => setLoaded({ key, status: 'ready', bookings }))
        .catch(() => undefined);
    });
    return () => {
      unsubscribe();
      leave();
    };
  }, [date, key, status, token]);

  const bookings = state.status === 'ready' ? state.bookings : [];

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <Link to="/admin" className="text-sm font-semibold text-primary">
        {t('occupancy.backToDashboard')}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">{t('occupancy.bookingsTitle')}</h1>
            {live ? (
              <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                {t('occupancy.live')}
              </span>
            ) : null}
          </div>
          <p className="mt-2 max-w-xl text-sm text-muted">{t('occupancy.bookingsLead')}</p>
        </div>
        {token ? (
          <div className="flex w-full max-w-xs flex-col gap-3">
            <DateField
              label={t('occupancy.date')}
              value={date}
              min={minDate}
              max={maxDate}
              onChange={setDate}
            />
            <label className="block text-sm">
              <span className="font-semibold">{t('occupancy.bookingFilter')}</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as BookingStatus | '')}
                className={fieldClass}
              >
                <option value="">{t('occupancy.allStatuses')}</option>
                {bookingStatuses.map((item) => (
                  <option key={item} value={item}>
                    {t(`occupancy.bookingStatus.${item}`)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="self-start text-sm font-semibold text-primary"
              onClick={() => {
                clearAdminToken();
                setToken('');
                setLoaded(null);
              }}
            >
              {t('occupancy.logout')}
            </button>
          </div>
        ) : null}
      </div>

      {state.status === 'signedOut' ? (
        <AdminLogin
          onSignedIn={() => {
            setLoaded(null);
            setToken(adminToken());
          }}
        />
      ) : null}
      {state.status === 'loading' ? (
        <p className="mt-8 text-sm text-muted" role="status">
          {t('occupancy.bookingsLoading')}
        </p>
      ) : null}
      {state.status === 'error' ? (
        <p className="mt-8 text-sm text-danger" role="alert">
          {t('occupancy.bookingsError')}
        </p>
      ) : null}
      {state.status === 'ready' && bookings.length === 0 ? (
        <p className="mt-8 text-sm text-muted">{t('occupancy.bookingsEmpty')}</p>
      ) : null}
      {state.status === 'ready' && bookings.length > 0 ? (
        <ul className="mt-6 space-y-3">
          {bookings.map((booking) => (
            <li key={booking.id} className="rounded-3xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">
                    {booking.code ?? t('occupancy.hiddenCode')}
                  </p>
                  <p className="text-sm text-muted">{booking.contactEmail}</p>
                </div>
                <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-semibold">
                  {t(`occupancy.bookingStatus.${booking.status}`)}
                </span>
              </div>
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted">{t('occupancy.passengers')}</dt>
                  <dd className="font-semibold">{booking.passengerCount}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t('occupancy.total')}</dt>
                  <dd className="font-semibold">{formatCop(booking.totalCop, i18n.language)}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t('occupancy.payment')}</dt>
                  <dd className="font-semibold">
                    {booking.paymentStatus
                      ? t(`occupancy.paymentStatus.${booking.paymentStatus}`)
                      : t('occupancy.noPayment')}
                  </dd>
                </div>
              </dl>
              <ul className="mt-3 space-y-1 text-sm">
                {booking.segments.map((segment) => (
                  <li key={segment.flightId}>
                    <Link
                      to={`/admin/flights/${segment.flightId}`}
                      className="font-semibold text-primary"
                    >
                      {segment.flightNumber}
                    </Link>
                    {` · ${segment.origin}–${segment.destination} · ${formatClock(segment.departureAt, 'America/Bogota', i18n.language)}`}
                    {segment.seats.length > 0 ? ` · ${segment.seats.join(', ')}` : ''}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}

const fieldClass =
  'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary';

function todayInBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
