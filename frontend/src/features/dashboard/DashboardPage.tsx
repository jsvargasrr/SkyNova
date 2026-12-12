import { defaultSettings, FlightStatus, type FlightMetrics } from '@skynova/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { DateField } from '@/features/home/DateField';
import { addCalendarDays } from '@/features/home/calendar';
import {
  changeFlightStatus,
  loadDashboard,
  loadFlightMetrics,
} from '@/features/dashboard/dashboard-api';
import {
  flightSocketConnected,
  joinAdminRoom,
  subscribeDashboardUpdates,
  subscribeFlightSocket,
} from '@/features/holds/flight-socket';
import { formatClock, formatCop } from '@/features/search/format';

type Loaded =
  { date: string; status: 'error' } | { date: string; status: 'ready'; flights: FlightMetrics[] };

export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const live = useSyncExternalStore(subscribeFlightSocket, flightSocketConnected);
  const minDate = todayInBogota();
  const maxDate = addCalendarDays(minDate, defaultSettings.searchWindowDays);
  const [date, setDate] = useState(minDate);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const state = loaded?.date === date ? loaded : ({ status: 'loading' } as const);

  useEffect(() => {
    const controller = new AbortController();
    const requested = date;
    loadDashboard(requested, controller.signal)
      .then((flights) => setLoaded({ date: requested, status: 'ready', flights }))
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        setLoaded({ date: requested, status: 'error' });
      });
    return () => controller.abort();
  }, [date]);

  useEffect(() => {
    const leave = joinAdminRoom();
    const unsubscribe = subscribeDashboardUpdates((flightId) => {
      void loadFlightMetrics(flightId)
        .then((metrics) => {
          setLoaded((current) => replaceFlight(current, date, metrics));
        })
        .catch(() => undefined);
    });
    return () => {
      unsubscribe();
      leave();
    };
  }, [date]);

  const flights = state.status === 'ready' ? state.flights : [];
  const totals = summarize(flights);

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">{t('occupancy.title')}</h1>
            {live ? (
              <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                {t('occupancy.live')}
              </span>
            ) : null}
          </div>
          <p className="mt-2 max-w-xl text-sm text-muted">{t('occupancy.lead')}</p>
        </div>
        <div className="w-full max-w-xs">
          <DateField
            label={t('occupancy.date')}
            value={date}
            min={minDate}
            max={maxDate}
            onChange={setDate}
          />
        </div>
      </div>

      {state.status === 'loading' ? (
        <p className="mt-8 text-sm text-muted" role="status">
          {t('occupancy.loading')}
        </p>
      ) : null}
      {state.status === 'error' ? (
        <p className="mt-8 text-sm text-danger" role="alert">
          {t('occupancy.error')}
        </p>
      ) : null}
      {state.status === 'ready' && flights.length === 0 ? (
        <p className="mt-8 text-sm text-muted">{t('occupancy.empty')}</p>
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
          <ul className="mt-6 space-y-3">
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
    </main>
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
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const bookedWidth = widthOf(flight.seats.booked, flight.seats.total);
  const heldWidth = widthOf(flight.seats.held, flight.seats.total);

  async function change(status: 'DELAYED' | 'CANCELLED') {
    setPending(true);
    setFailed(false);
    try {
      onChanged(await changeFlightStatus(flight.flightId, status));
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="rounded-3xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{flight.airline.name}</p>
          <h2 className="text-lg font-semibold">
            {flight.flightNumber} · {flight.origin}–{flight.destination}
          </h2>
          <p className="text-sm text-muted">
            {formatClock(flight.departureAt, flight.originTimeZone, i18n.language)} ·{' '}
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
      {flight.status !== FlightStatus.Cancelled ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {flight.status === FlightStatus.Scheduled ? (
            <button
              type="button"
              className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold text-ink disabled:opacity-60"
              disabled={pending}
              onClick={() => void change('DELAYED')}
            >
              {t('occupancy.delay')}
            </button>
          ) : null}
          <button
            type="button"
            className="rounded-full border border-danger/30 px-3 py-1.5 text-sm font-semibold text-danger disabled:opacity-60"
            disabled={pending}
            onClick={() => void change('CANCELLED')}
          >
            {t('occupancy.cancelFlight')}
          </button>
        </div>
      ) : null}
      {failed ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {t('occupancy.statusFailed')}
        </p>
      ) : null}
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

function todayInBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

function bogotaDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date(iso));
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
