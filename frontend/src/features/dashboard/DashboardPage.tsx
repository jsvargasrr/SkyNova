import {
  defaultSettings,
  FlightStatus,
  type ActivityEntry,
  type AdminBookingRow,
  type AdminPaymentRow,
  type DashboardCharts,
  type FlightMetrics,
} from '@skynova/shared';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { FlightActions } from '@/features/dashboard/FlightActions';
import { HoldDurationCard } from '@/features/dashboard/HoldDurationCard';
import { OccupancyCharts } from '@/features/dashboard/OccupancyCharts';
import { DateField } from '@/features/home/DateField';
import { addCalendarDays } from '@/features/home/calendar';
import {
  DashboardRequestError,
  adminToken,
  clearAdminToken,
  loadActivity,
  loadAdminBookings,
  loadAdminPayments,
  loadCharts,
  loadDashboard,
  loadFlightMetrics,
  loadHoldDuration,
  loginAdmin,
} from '@/features/dashboard/dashboard-api';
import {
  flightSocket,
  flightSocketConnected,
  joinAdminRoom,
  subscribeActivity,
  subscribeDashboardUpdates,
  subscribeFlightSocket,
} from '@/features/holds/flight-socket';
import { formatClock, formatCop } from '@/features/search/format';

type Loaded =
  { date: string; status: 'error' } | { date: string; status: 'ready'; flights: FlightMetrics[] };

const panels = ['live', 'sales', 'charts', 'billing', 'settings'] as const;
type Panel = (typeof panels)[number];

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const live = useSyncExternalStore(subscribeFlightSocket, flightSocketConnected);
  const minDate = todayInBogota();
  const maxDate = addCalendarDays(minDate, defaultSettings.searchWindowDays);
  const [date, setDate] = useState(minDate);
  const [token, setToken] = useState(adminToken);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [charts, setCharts] = useState<DashboardCharts | null>(null);
  const [panel, setPanel] = useState<Panel>('live');
  const state = !token
    ? ({ status: 'signedOut' } as const)
    : loaded?.date === date
      ? loaded
      : ({ status: 'loading' } as const);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const requested = date;
    loadDashboard(requested, controller.signal)
      .then((flights) => setLoaded({ date: requested, status: 'ready', flights }))
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        if (error instanceof DashboardRequestError && error.status === 401) {
          clearAdminToken();
          setToken('');
          return;
        }
        setLoaded({ date: requested, status: 'error' });
      });
    return () => controller.abort();
  }, [date, token]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const requested = date;
    loadCharts(requested, controller.signal)
      .then((next) => {
        if (next.date === requested) setCharts(next);
      })
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        if (error instanceof DashboardRequestError && error.status === 401) {
          clearAdminToken();
          setToken('');
        }
      });
    return () => controller.abort();
  }, [date, token]);

  useEffect(() => {
    if (!token) return;
    const requested = token;
    loadActivity()
      .then((entries) => {
        if (adminToken() !== requested) return;
        setActivity(entries);
      })
      .catch((error: unknown) => {
        if (error instanceof DashboardRequestError && error.status === 401) {
          clearAdminToken();
          setToken('');
        }
      });
  }, [token]);

  useEffect(() => {
    if (!token) return;
    const leave = joinAdminRoom(token);
    const unsubscribeActivity = subscribeActivity((entry) => {
      setActivity((current) => [entry, ...current.filter((item) => item.id !== entry.id)].slice(0, 12));
    });
    const unsubscribe = subscribeDashboardUpdates((flightId) => {
      void loadFlightMetrics(flightId)
        .then((metrics) => {
          setLoaded((current) => replaceFlight(current, date, metrics));
        })
        .catch(() => undefined);
      void loadCharts(date)
        .then((next) => {
          if (next.date === date) setCharts(next);
        })
        .catch(() => undefined);
    });
    const socket = flightSocket();
    const refresh = () => {
      void loadDashboard(date)
        .then((flights) => setLoaded({ date, status: 'ready', flights }))
        .catch(() => undefined);
      void loadCharts(date)
        .then((next) => {
          if (next.date === date) setCharts(next);
        })
        .catch(() => undefined);
      void loadActivity()
        .then((entries) => setActivity(entries))
        .catch(() => undefined);
    };
    socket.on('connect', refresh);
    return () => {
      unsubscribeActivity();
      unsubscribe();
      socket.off('connect', refresh);
      leave();
    };
  }, [date, token]);

  const flights = state.status === 'ready' ? state.flights : [];
  const totals = summarize(flights);

  const signedOut = state.status === 'signedOut';

  return (
    <main
      className={
        signedOut
          ? 'mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 py-16'
          : 'mx-auto w-full max-w-7xl flex-1 px-4 py-8'
      }
    >
      <div
        className={
          signedOut
            ? 'flex flex-col items-center text-center'
            : 'flex flex-wrap items-end justify-between gap-4'
        }
      >
        <div className={signedOut ? 'flex flex-col items-center' : undefined}>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">{t('occupancy.title')}</h1>
            {live ? (
              <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                {t('occupancy.live')}
              </span>
            ) : null}
          </div>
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

      {token ? (
        <>
          <div className="mt-6 flex gap-2 overflow-x-auto" role="tablist" aria-label={t('occupancy.sectionsLabel')}>
            {panels.map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={panel === item}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                  panel === item ? 'bg-primary text-white' : 'border border-line bg-white text-ink'
                }`}
                onClick={() => setPanel(item)}
              >
                {t(`occupancy.tabs.${item}`)}
              </button>
            ))}
          </div>

          {panel === 'live' ? (
            <>
              <HoldStory />
              <ActivityList entries={activity} />
              {state.status === 'loading' ? (
                <p className="mt-6 text-sm text-muted" role="status">
                  {t('occupancy.loading')}
                </p>
              ) : null}
              {state.status === 'error' ? (
                <p className="mt-6 text-sm text-danger" role="alert">
                  {t('occupancy.error')}
                </p>
              ) : null}
              {state.status === 'ready' && flights.length === 0 ? (
                <p className="mt-6 text-sm text-muted">{t('occupancy.empty')}</p>
              ) : null}
              {state.status === 'ready' && flights.length > 0 ? (
                <>
                  <dl className="mt-6 grid gap-3 sm:grid-cols-4">
                    <Total label={t('occupancy.flights')} value={String(flights.length)} />
                    <Total label={t('occupancy.held')} value={String(totals.held)} />
                    <Total label={t('occupancy.booked')} value={String(totals.booked)} />
                    <Total
                      label={t('occupancy.revenue')}
                      value={formatCop(totals.revenueCop, i18n.language)}
                    />
                  </dl>
                  <h2 className="mt-6 text-lg font-semibold">{t('occupancy.flightsOfDay')}</h2>
                  <ul className="mt-3 space-y-3">
                    {flights.map((flight) => (
                      <li key={flight.flightId}>
                        <FlightRow
                          flight={flight}
                          onChanged={(metrics) =>
                            setLoaded((current) => replaceFlight(current, date, metrics))
                          }
                        />
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </>
          ) : null}

          {panel === 'sales' ? (
            <RecordPanel
              date={date}
              kind="sales"
              onDenied={() => {
                setToken('');
                setLoaded(null);
              }}
            />
          ) : null}
          {panel === 'charts' ? (
            charts?.date === date ? (
              <OccupancyCharts charts={charts} />
            ) : (
              <p className="mt-6 text-sm text-muted" role="status">
                {t('occupancy.loading')}
              </p>
            )
          ) : null}
          {panel === 'billing' ? (
            <RecordPanel
              date={date}
              kind="billing"
              onDenied={() => {
                setToken('');
                setLoaded(null);
              }}
            />
          ) : null}
          {panel === 'settings' ? (
            <section className="mt-6 max-w-xl">
              <p className="mb-3 text-sm text-muted">{t('occupancy.settingsLead')}</p>
              <HoldDurationCard
                onDenied={() => {
                  setToken('');
                  setLoaded(null);
                }}
              />
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  );
}

function HoldStory() {
  const { t } = useTranslation();
  const [minutes, setMinutes] = useState(defaultSettings.seatHoldSeconds / 60);

  useEffect(() => {
    let active = true;
    loadHoldDuration()
      .then((seconds) => {
        if (active) setMinutes(seconds / 60);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const steps = [
    ['holdStepChooseTitle', 'holdStepChooseBody'],
    ['holdStepHoldTitle', 'holdStepHoldBody'],
    ['holdStepReleaseTitle', 'holdStepReleaseBody'],
    ['holdStepSellTitle', 'holdStepSellBody'],
  ] as const;

  return (
    <section className="mt-6">
      <h2 className="text-lg font-semibold">{t('occupancy.holdStoryTitle')}</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">{t('occupancy.holdStoryLead')}</p>
      <ol className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map(([title, body]) => (
          <li key={title} className="rounded-3xl border border-line bg-white p-4">
            <h3 className="text-sm font-semibold">{t(`occupancy.${title}`)}</h3>
            <p className="mt-2 text-sm text-muted">{t(`occupancy.${body}`, { minutes })}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ActivityList({ entries }: { entries: ActivityEntry[] }) {
  const { t, i18n } = useTranslation();
  return (
    <section className="mt-6 rounded-3xl border border-line bg-white p-4">
      <h2 className="text-lg font-semibold">{t('occupancy.activityTitle')}</h2>
      <p className="mt-1 text-sm text-muted">{t('occupancy.watchActivity')}</p>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{t('occupancy.activityEmpty')}</p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {entries.map((entry) => {
            const key = activityKey(entry.type);
            return (
              <li key={entry.id} className={`rounded-2xl border-l-4 bg-canvas px-3 py-2 ${activityTone(key)}`}>
                <span className="font-semibold">{t(`occupancy.activity.${key}`)}</span>
                {' · '}
                {formatClock(entry.occurredAt, 'America/Bogota', i18n.language)} ·{' '}
                {entry.flightNumber || entry.flightId}
                {entry.seatNumber ? ` · ${entry.seatNumber}` : ''}
                {entry.type === 'flight.status_changed' && entry.status
                  ? ` · ${t(`occupancy.status.${entry.status}`, { defaultValue: entry.status })}`
                  : ''}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function activityTone(key: string): string {
  if (key === 'held') return 'border-warning';
  if (key === 'booked') return 'border-success';
  if (key === 'expired') return 'border-danger';
  if (key === 'status') return 'border-primary';
  return 'border-line';
}

function RecordPanel({
  date,
  kind,
  onDenied,
}: {
  date: string;
  kind: 'sales' | 'billing';
  onDenied: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [rows, setRows] = useState<AdminBookingRow[] | AdminPaymentRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const denied = useRef(onDenied);
  useEffect(() => {
    denied.current = onDenied;
  });

  useEffect(() => {
    const controller = new AbortController();
    const load = kind === 'sales' ? loadAdminBookings(date, '', controller.signal) : loadAdminPayments(date, '', controller.signal);
    void load
      .then((next) => {
        setRows(next);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        if (error instanceof DashboardRequestError && error.status === 401) {
          clearAdminToken();
          denied.current();
          return;
        }
        setFailed(true);
      });
    const unsubscribe = subscribeDashboardUpdates(() => {
      const again = kind === 'sales' ? loadAdminBookings(date, '') : loadAdminPayments(date, '');
      void again.then(setRows).catch(() => undefined);
    });
    return () => {
      controller.abort();
      unsubscribe();
    };
  }, [date, kind]);

  const listHref = kind === 'sales' ? '/admin/bookings' : '/admin/payments';
  const lead = kind === 'sales' ? t('occupancy.bookingsLead') : t('occupancy.paymentsLead');
  const empty = kind === 'sales' ? t('occupancy.bookingsEmpty') : t('occupancy.paymentsEmpty');
  const error = kind === 'sales' ? t('occupancy.bookingsError') : t('occupancy.paymentsError');
  const loading = kind === 'sales' ? t('occupancy.bookingsLoading') : t('occupancy.paymentsLoading');

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">{lead}</p>
        <Link to={listHref} className="text-sm font-semibold text-primary">
          {t('occupancy.openFullList')}
        </Link>
      </div>
      {rows === null && !failed ? (
        <p className="mt-4 text-sm text-muted" role="status">
          {loading}
        </p>
      ) : null}
      {failed ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {rows && rows.length === 0 ? <p className="mt-4 text-sm text-muted">{empty}</p> : null}
      {kind === 'sales' && rows && rows.length > 0 ? (
        <BookingCards rows={rows as AdminBookingRow[]} />
      ) : null}
      {kind === 'billing' && rows && rows.length > 0 ? (
        <PaymentCards rows={rows as AdminPaymentRow[]} language={i18n.language} />
      ) : null}
    </section>
  );
}

function BookingCards({ rows }: { rows: AdminBookingRow[] }) {
  const { t, i18n } = useTranslation();
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((booking) => (
        <li key={booking.id} className="rounded-3xl border border-line bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold">{booking.code ?? t('occupancy.hiddenCode')}</p>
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
                <Link to={`/admin/flights/${segment.flightId}`} className="font-semibold text-primary">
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
  );
}

function PaymentCards({ rows, language }: { rows: AdminPaymentRow[]; language: string }) {
  const { t } = useTranslation();
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((payment) => (
        <li key={payment.id} className="rounded-3xl border border-line bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-lg font-semibold">{payment.bookingCode ?? t('occupancy.hiddenCode')}</p>
              <p className="text-sm text-muted">
                {formatClock(payment.createdAt, 'America/Bogota', language)} · {payment.provider}
                {payment.providerReference ? ` · ${payment.providerReference}` : ''}
              </p>
            </div>
            <span className="rounded-full bg-canvas px-2 py-0.5 text-xs font-semibold">
              {t(`occupancy.paymentStatus.${payment.status}`)}
            </span>
          </div>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t('occupancy.total')}</dt>
              <dd className="font-semibold">{formatCop(payment.amountCop, language)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('occupancy.booking')}</dt>
              <dd className="font-semibold">{t(`occupancy.bookingStatus.${payment.bookingStatus}`)}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

function activityKey(type: ActivityEntry['type']): string {
  if (type === 'seat.held') return 'held';
  if (type === 'seat.released') return 'released';
  if (type === 'seat.expired') return 'expired';
  if (type === 'seat.booked') return 'booked';
  return 'status';
}

export function AdminLogin({ onSignedIn }: { onSignedIn: () => void }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      await loginAdmin(username.trim(), password);
      onSignedIn();
    } catch (error) {
      setNotice(
        error instanceof DashboardRequestError && error.status === 503
          ? t('occupancy.unconfigured')
          : error instanceof DashboardRequestError && error.status === 429
            ? t('occupancy.limited')
            : t('occupancy.denied'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="mx-auto mt-8 w-full max-w-md space-y-3 rounded-3xl border border-line bg-white p-4 text-left"
      onSubmit={submit}
    >
      <label className="block text-sm">
        <span className="font-semibold">{t('occupancy.user')}</span>
        <input
          required
          autoComplete="username"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className={fieldClass}
        />
      </label>
      <label className="block text-sm">
        <span className="font-semibold">{t('occupancy.password')}</span>
        <input
          required
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className={fieldClass}
        />
      </label>
      {notice ? (
        <p className="text-sm text-danger" role="alert">
          {notice}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? t('occupancy.signingIn') : t('occupancy.signIn')}
      </Button>
    </form>
  );
}

function FlightRow({
  flight,
  onChanged,
}: {
  flight: FlightMetrics;
  onChanged: (metrics: FlightMetrics) => void;
}) {
  const { t, i18n } = useTranslation();
  const bookedWidth = widthOf(flight.seats.booked, flight.seats.total);
  const heldWidth = widthOf(flight.seats.held, flight.seats.total);

  return (
    <article className="rounded-3xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{flight.airline.name}</p>
          <h2 className="text-lg font-semibold">
            {flight.flightNumber} · {flight.origin}–{flight.destination}
          </h2>
          <p className="text-sm text-muted">
            {formatClock(flight.departureAt, flight.originTimeZone, i18n.language)}–
            {formatClock(flight.arrivalAt, flight.destinationTimeZone, i18n.language)} ·{' '}
            {flight.originCity} – {flight.destinationCity}
          </p>
        </div>
        <span className={statusClass(flight.status)}>{t(`occupancy.status.${flight.status}`)}</span>
      </div>
      <div
        className="mt-4 flex h-2 overflow-hidden rounded-full bg-canvas"
        role="img"
        aria-label={t('occupancy.bar', { percent: flight.occupancyPercent })}
      >
        <span className="bg-primary" style={{ width: bookedWidth }} />
        <span className="bg-warning" style={{ width: heldWidth }} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Metric label={t('occupancy.available')} value={String(flight.seats.available)} />
        <Metric label={t('occupancy.held')} value={String(flight.seats.held)} />
        <Metric label={t('occupancy.booked')} value={String(flight.seats.booked)} />
        <Metric label={t('occupancy.sales')} value={formatCop(flight.revenueCop, i18n.language)} />
      </dl>
      <Link
        to={`/admin/flights/${flight.flightId}`}
        className="mt-4 inline-block text-sm font-semibold text-primary"
      >
        {t('occupancy.openFlight')}
      </Link>
      <FlightActions flight={flight} onChanged={onChanged} />
    </article>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-xl font-bold">{value}</dd>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function summarize(flights: FlightMetrics[]) {
  return flights.reduce(
    (totals, flight) => ({
      held: totals.held + flight.seats.held,
      booked: totals.booked + flight.seats.booked,
      revenueCop: totals.revenueCop + flight.revenueCop,
    }),
    { held: 0, booked: 0, revenueCop: 0 },
  );
}

function replaceFlight(
  current: Loaded | null,
  date: string,
  metrics: FlightMetrics,
): Loaded | null {
  if (!current || current.status !== 'ready' || current.date !== date) return current;
  if (bogotaDate(metrics.departureAt) !== date) return current;
  const exists = current.flights.some((flight) => flight.flightId === metrics.flightId);
  const flights = exists
    ? current.flights.map((flight) => (flight.flightId === metrics.flightId ? metrics : flight))
    : [...current.flights, metrics].sort((left, right) =>
        left.departureAt.localeCompare(right.departureAt),
      );
  return { ...current, flights };
}

function widthOf(count: number, total: number): string {
  if (total === 0) return '0%';
  return `${(count / total) * 100}%`;
}

function statusClass(status: FlightStatus): string {
  const base = 'rounded-full px-2 py-0.5 text-xs font-semibold';
  if (status === FlightStatus.Delayed) return `${base} bg-warning/15 text-warning`;
  if (status === FlightStatus.Cancelled || status === FlightStatus.SoldOut) {
    return `${base} bg-danger/10 text-danger`;
  }
  return `${base} bg-canvas text-ink`;
}

const fieldClass =
  'mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary';

function todayInBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

function bogotaDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(iso));
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
