import {
  RealtimeEventType,
  type FlightSeatMap,
  type FlightSeatView,
  type SeatChangedPayload,
} from '@skynova/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import type { Party } from '@/features/home/party';
import {
  flightSocket,
  flightSocketConnected,
  subscribeFlightSocket,
} from '@/features/holds/flight-socket';
import { HoldRequestError, holdSeat, loadSeatMap, releaseHold } from '@/features/holds/hold-api';

export function SeatPanel({
  flightId,
  flightNumber,
  seatedCount,
  party,
  holdId,
  continueLabel,
  checkoutSearch,
  onContinue,
  onClose,
  showTitle = true,
}: {
  flightId: string;
  flightNumber: string;
  seatedCount: number;
  party: Party;
  holdId?: string;
  continueLabel?: string;
  checkoutSearch?: Record<string, string>;
  onContinue?: (holdId: string) => void;
  onClose: () => void;
  showTitle?: boolean;
}) {
  const { t } = useTranslation();
  const [map, setMap] = useState<FlightSeatMap | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const live = useSyncExternalStore(subscribeFlightSocket, flightSocketConnected);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSeatMap(flightId, controller.signal)
      .then((next) => {
        setMap(next);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setFailed(true);
      });
    return () => controller.abort();
  }, [flightId]);

  useEffect(() => {
    const socket = flightSocket();
    let timer = 0;
    const pull = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void loadSeatMap(flightId)
          .then((next) => {
            setMap(next);
            setFailed(false);
          })
          .catch(() => setFailed(true));
      }, 50);
    };
    const onChange = (payload: SeatChangedPayload) => {
      if (payload.flightId !== flightId) return;
      pull();
    };
    const join = () => {
      socket.emit('flight.join', { flightId });
      pull();
    };
    socket.on('connect', join);
    socket.on(RealtimeEventType.SeatHeld, onChange);
    socket.on(RealtimeEventType.SeatReleased, onChange);
    socket.on(RealtimeEventType.SeatExpired, onChange);
    socket.on(RealtimeEventType.SeatBooked, onChange);
    join();
    return () => {
      window.clearTimeout(timer);
      socket.emit('flight.leave', { flightId });
      socket.off('connect', join);
      socket.off(RealtimeEventType.SeatHeld, onChange);
      socket.off(RealtimeEventType.SeatReleased, onChange);
      socket.off(RealtimeEventType.SeatExpired, onChange);
      socket.off(RealtimeEventType.SeatBooked, onChange);
    };
  }, [flightId]);

  const mine = map?.seats.filter((seat) => seat.heldByYou) ?? [];
  const expiresAt = mine.find((seat) => seat.expiresAt)?.expiresAt;
  const remainingMs = expiresAt ? new Date(expiresAt).getTime() - now : 0;
  const expired = Boolean(expiresAt) && remainingMs <= 0;
  const rows = map ? groupRows(map.seats) : [];

  async function refresh(): Promise<FlightSeatMap | null> {
    try {
      const next = await loadSeatMap(flightId);
      setMap(next);
      setFailed(false);
      return next;
    } catch {
      setFailed(true);
      return null;
    }
  }

  async function choose(seat: FlightSeatView) {
    if (!map || busy || seat.heldByYou || mine.length >= seatedCount) return;
    setBusy(true);
    setNotice('');
    try {
      await holdSeat(flightId, seat.seatNumber, mine[0]?.holdId ?? holdId);
      await refresh();
    } catch (error) {
      const status = error instanceof HoldRequestError ? error.status : 0;
      await refresh();
      setNotice(status === 409 ? t('seats.unavailable') : t('seats.error'));
    } finally {
      setBusy(false);
    }
  }

  async function release() {
    const holdId = mine[0]?.holdId;
    if (!holdId || busy) return;
    setBusy(true);
    setNotice('');
    try {
      await releaseHold(holdId);
      await refresh();
    } catch {
      setNotice(t('seats.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="mt-4 rounded-3xl border border-line bg-white p-4"
      aria-label={t('seats.title')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            {showTitle ? <h2 className="text-lg font-semibold">{t('seats.title')}</h2> : null}
            {live ? (
              <span className="rounded-full bg-success/10 px-2 py-0.5 text-xs font-semibold text-success">
                {t('seats.live')}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted">
            {flightNumber}. {t('seats.need', { count: seatedCount, minutes: holdMinutes(map) })}
          </p>
        </div>
        <button type="button" className="text-sm font-semibold text-primary" onClick={onClose}>
          {t('seats.back')}
        </button>
      </div>

      {expiresAt && !expired ? (
        <p className="mt-3 text-sm font-semibold text-primary" role="status">
          {t('seats.remaining', { time: formatRemaining(remainingMs) })}
        </p>
      ) : null}
      {expired ? (
        <p className="mt-3 text-sm text-danger" role="status">
          {t('seats.expired')}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 text-sm text-danger" role="alert">
          {notice}
        </p>
      ) : null}
      {failed ? <p className="mt-3 text-sm text-danger">{t('seats.error')}</p> : null}
      {!map && !failed ? <p className="mt-3 text-sm text-muted">{t('seats.loading')}</p> : null}

      {map ? (
        <div className="mt-4 overflow-x-auto">
          <div className="mx-auto grid w-max gap-2">
            {rows.map((row) => (
              <div
                key={row.number}
                className="grid grid-cols-[2rem_repeat(3,2.25rem)_1rem_repeat(3,2.25rem)] items-center gap-1"
              >
                <span className="text-xs text-muted">{row.number}</span>
                {row.left.map((seat) => (
                  <SeatButton
                    key={seat.seatNumber}
                    seat={seat}
                    disabled={busy || expired}
                    onChoose={choose}
                  />
                ))}
                <span />
                {row.right.map((seat) => (
                  <SeatButton
                    key={seat.seatNumber}
                    seat={seat}
                    disabled={busy || expired}
                    onChoose={choose}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {t('seats.progress', { held: mine.length, count: seatedCount })}
        </p>
        {mine.length > 0 ? (
          <Button variant="ghost" onClick={() => void release()} disabled={busy}>
            {t('seats.release')}
          </Button>
        ) : null}
      </div>
      {mine.length === seatedCount && !expired && mine[0]?.holdId ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-success">{t('seats.ready')}</p>
          {onContinue ? (
            <button
              type="button"
              className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white"
              onClick={() => onContinue(mine[0]?.holdId ?? '')}
            >
              {continueLabel ?? t('seats.continue')}
            </button>
          ) : (
            <Link
              to={`/reservar?${new URLSearchParams({
                holdId: mine[0].holdId,
                flightId,
                adults: String(party.adults),
                children: String(party.children),
                infants: String(party.infants),
                ...checkoutSearch,
              })}`}
              className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-3 text-sm font-semibold text-white"
            >
              {continueLabel ?? t('seats.continue')}
            </Link>
          )}
        </div>
      ) : null}
    </section>
  );
}

function SeatButton({
  seat,
  disabled,
  onChoose,
}: {
  seat: FlightSeatView;
  disabled: boolean;
  onChoose: (seat: FlightSeatView) => void;
}) {
  const { t } = useTranslation();
  const taken = seat.status !== 'AVAILABLE' && !seat.heldByYou;
  return (
    <button
      type="button"
      disabled={disabled || taken}
      aria-pressed={seat.heldByYou}
      aria-label={`${seat.seatNumber}${seat.exit ? `, ${t('seats.exit')}` : ''}`}
      className={`h-9 rounded-md text-xs font-semibold ${
        seat.heldByYou
          ? 'bg-primary text-white'
          : taken
            ? 'bg-canvas text-line'
            : 'border border-line bg-white text-ink hover:border-primary'
      }`}
      onClick={() => void onChoose(seat)}
    >
      {seat.column}
    </button>
  );
}

function groupRows(
  seats: FlightSeatView[],
): Array<{ number: number; left: FlightSeatView[]; right: FlightSeatView[] }> {
  const byRow = new Map<number, FlightSeatView[]>();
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

function holdMinutes(map: FlightSeatMap | null): number {
  const seconds = map?.holdSeconds ?? 480;
  return Math.max(1, Math.round(seconds / 60));
}

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
