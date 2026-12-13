import {
  RealtimeEventType,
  type ActivityEntry,
  type AdminFlightDetail,
  type AdminFlightSeat,
} from '@skynova/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Link, useParams } from 'react-router';
import {
  DashboardRequestError,
  adminToken,
  clearAdminToken,
  loadFlightDetail,
} from '@/features/dashboard/dashboard-api';
import { AdminLogin } from '@/features/dashboard/DashboardPage';
import { FlightActions } from '@/features/dashboard/FlightActions';
import {
  flightSocket,
  flightSocketConnected,
  joinAdminRoom,
  subscribeActivity,
  subscribeFlightSocket,
} from '@/features/holds/flight-socket';
import { formatClock, formatCop } from '@/features/search/format';

export function FlightDetailPage() {
  const { t, i18n } = useTranslation();
  const { flightId = '' } = useParams();
  const live = useSyncExternalStore(subscribeFlightSocket, flightSocketConnected);
  const [token, setToken] = useState(adminToken);
  const [detail, setDetail] = useState<AdminFlightDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!token || !flightId) return;
    const controller = new AbortController();
    loadFlightDetail(flightId, controller.signal)
      .then((next) => {
        setDetail(next);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (error instanceof DashboardRequestError && error.status === 401) {
          clearAdminToken();
          setToken('');
          return;
        }
        setFailed(true);
      });
    return () => controller.abort();
  }, [flightId, token]);

  useEffect(() => {
    if (!token || !flightId) return;
    const leave = joinAdminRoom(token);
    const socket = flightSocket();
    let timer = 0;
    const pull = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void loadFlightDetail(flightId)
          .then((next) => {
            setDetail(next);
            setFailed(false);
          })
          .catch(() => undefined);
      }, 50);
    };
    const onSeat = (payload: unknown) => {
      if (!payload || typeof payload !== 'object' || !('flightId' in payload)) return;
      if (payload.flightId === flightId) pull();
    };
    const join = () => {
      socket.emit('flight.join', { flightId });
      pull();
    };
    const unsubscribeActivity = subscribeActivity((entry) => {
      if (entry.flightId !== flightId) return;
      setDetail((current) =>
        current
          ? {
              ...current,
              activity: [entry, ...current.activity.filter((item) => item.id !== entry.id)].slice(0, 20),
            }
          : current,
      );
    });
    socket.on('connect', join);
    socket.on(RealtimeEventType.SeatHeld, onSeat);
    socket.on(RealtimeEventType.SeatReleased, onSeat);
    socket.on(RealtimeEventType.SeatExpired, onSeat);
    socket.on(RealtimeEventType.SeatBooked, onSeat);
    socket.on(RealtimeEventType.FlightStatusChanged, onSeat);
    join();
    return () => {
      window.clearTimeout(timer);
      unsubscribeActivity();
      socket.emit('flight.leave', { flightId });
      socket.off('connect', join);
      socket.off(RealtimeEventType.SeatHeld, onSeat);
      socket.off(RealtimeEventType.SeatReleased, onSeat);
      socket.off(RealtimeEventType.SeatExpired, onSeat);
      socket.off(RealtimeEventType.SeatBooked, onSeat);
      socket.off(RealtimeEventType.FlightStatusChanged, onSeat);
      leave();
    };
  }, [flightId, token]);

  if (!token) {
    return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <h1 className="text-3xl font-bold">{t('occupancy.flightDetail')}</h1>
        <AdminLogin
          onSignedIn={() => {
            setToken(adminToken());
          }}
        />
      </main>
    );
  }

  const flight = detail?.flight;
  const rows = detail ? groupRows(detail.seats) : [];

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <Link to="/admin" className="text-sm font-semibold text-primary">
        {t('occupancy.backToDashboard')}
      </Link>
      <div className="mt-3 flex items-center gap-2">
        <h1 className="text-3xl font-bold">{flight ? flight.flightNumber : t('occupancy.flightDetail')}</h1>
        {live ? (
          <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
            {t('occupancy.live')}
          </span>
        ) : null}
      </div>
      {failed ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {t('occupancy.detailError')}
        </p>
      ) : null}
      {!detail && !failed ? (
        <p className="mt-4 text-sm text-muted" role="status">
          {t('occupancy.loading')}
        </p>
      ) : null}
      {flight && detail ? (
        <>
          <p className="mt-2 text-sm text-muted">
            {flight.origin}–{flight.destination} · {flight.originCity} – {flight.destinationCity} ·{' '}
            {formatClock(flight.departureAt, flight.originTimeZone, i18n.language)}–
            {formatClock(flight.arrivalAt, flight.destinationTimeZone, i18n.language)} ·{' '}
            {t(`occupancy.status.${flight.status}`)}
          </p>
          <dl className="mt-6 grid gap-3 sm:grid-cols-4">
            <Metric label={t('occupancy.available')} value={String(flight.seats.available)} />
            <Metric label={t('occupancy.held')} value={String(flight.seats.held)} />
            <Metric label={t('occupancy.booked')} value={String(flight.seats.booked)} />
            <Metric label={t('occupancy.occupancy')} value={`${flight.occupancyPercent}%`} />
            <Metric label={t('occupancy.bookings')} value={String(flight.confirmedBookings)} />
            <Metric label={t('occupancy.sales')} value={formatCop(flight.revenueCop, i18n.language)} />
          </dl>
          <FlightActions
            flight={flight}
            onChanged={(metrics) =>
              setDetail((current) => (current ? { ...current, flight: metrics } : current))
            }
          />

          <section className="mt-6 rounded-3xl border border-line bg-white p-4">
            <h2 className="text-lg font-semibold">{t('occupancy.seatMap')}</h2>
            <ul className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
              <li>{t('occupancy.available')}</li>
              <li className="font-semibold text-warning">{t('occupancy.held')}</li>
              <li className="font-semibold text-primary">{t('occupancy.booked')}</li>
            </ul>
            <div className="mt-4 overflow-x-auto">
              <div className="mx-auto grid w-max gap-2">
                {rows.map((row) => (
                  <div
                    key={row.number}
                    className="grid grid-cols-[2rem_repeat(3,2.25rem)_1rem_repeat(3,2.25rem)] items-center gap-1"
                  >
                    <span className="text-xs text-muted">{row.number}</span>
                    {row.left.map((seat) => (
                      <SeatMark key={seat.seatNumber} seat={seat} />
                    ))}
                    <span />
                    {row.right.map((seat) => (
                      <SeatMark key={seat.seatNumber} seat={seat} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="mt-6 rounded-3xl border border-line bg-white p-4">
            <h2 className="text-lg font-semibold">{t('occupancy.activeHolds')}</h2>
            {detail.holds.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t('occupancy.noHolds')}</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {detail.holds.map((hold) => (
                  <li key={hold.seatNumber}>
                    {hold.seatNumber} · {t('seats.remaining', { time: remaining(hold.expiresAt, now) })}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-6 rounded-3xl border border-line bg-white p-4">
            <h2 className="text-lg font-semibold">{t('occupancy.activityTitle')}</h2>
            {detail.activity.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t('occupancy.activityEmpty')}</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {detail.activity.map((entry) => (
                  <li key={entry.id}>{activityLine(entry, i18n.language, t)}</li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}

function SeatMark({ seat }: { seat: AdminFlightSeat }) {
  const tone =
    seat.status === 'HELD'
      ? 'bg-warning text-ink'
      : seat.status === 'BOOKED'
        ? 'bg-primary text-white'
        : 'border border-line bg-white text-ink';
  return (
    <span
      title={seat.seatNumber}
      aria-label={`${seat.seatNumber} ${seat.status}`}
      className={`flex h-9 items-center justify-center rounded-md text-xs font-semibold ${tone}`}
    >
      {seat.column}
    </span>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-4 py-3">
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-xl font-bold">{value}</dd>
    </div>
  );
}

function groupRows(seats: AdminFlightSeat[]) {
  const byRow = new Map<number, AdminFlightSeat[]>();
  for (const seat of seats) {
    const row = byRow.get(seat.row) ?? [];
    row.push(seat);
    byRow.set(seat.row, row);
  }
  return [...byRow.entries()]
    .sort(([left], [right]) => left - right)
    .map(([number, row]) => ({
      number,
      left: row.filter((seat) => seat.column < 'D'),
      right: row.filter((seat) => seat.column >= 'D'),
    }));
}

function remaining(expiresAt: string, now: number): string {
  const total = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function activityLine(
  entry: ActivityEntry,
  language: string,
  t: TFunction,
): string {
  const clock = formatClock(entry.occurredAt, 'America/Bogota', language);
  const seat = entry.seatNumber ? ` · ${entry.seatNumber}` : '';
  const status = entry.status ? ` · ${entry.status}` : '';
  return `${clock}${seat}${status} · ${t(`occupancy.activity.${activityKey(entry.type)}`)}`;
}

function activityKey(type: ActivityEntry['type']): string {
  if (type === 'seat.held') return 'held';
  if (type === 'seat.released') return 'released';
  if (type === 'seat.expired') return 'expired';
  if (type === 'seat.booked') return 'booked';
  return 'status';
}
