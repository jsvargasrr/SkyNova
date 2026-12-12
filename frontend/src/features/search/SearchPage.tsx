import type { FlightOffer, FlightSearchResult } from '@skynova/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { SearchWidget } from '@/features/home/SearchWidget';
import { formatClock, formatCop, formatTravelDate } from '@/features/search/format';
import { searchFlights } from '@/features/search/search-flights';

type LoadedResults =
  { key: string; status: 'error' } | { key: string; status: 'ready'; result: FlightSearchResult };

export function SearchPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const origin = (params.get('origin') ?? '').toUpperCase();
  const destination = (params.get('destination') ?? '').toUpperCase();
  const date = params.get('date') ?? '';
  const valid = isSearch(origin, destination, date);
  const hasParams = origin.length > 0 || destination.length > 0 || date.length > 0;
  const requestKey = `${origin}|${destination}|${date}`;
  const [loaded, setLoaded] = useState<LoadedResults | null>(null);
  const state = !valid
    ? ({ status: 'idle' } as const)
    : loaded?.key === requestKey
      ? loaded
      : ({ status: 'loading' } as const);

  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    const key = requestKey;
    searchFlights({ origin, destination, date }, controller.signal)
      .then((result) => setLoaded({ key, status: 'ready', result }))
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        setLoaded({ key, status: 'error' });
      });
    return () => controller.abort();
  }, [date, destination, origin, requestKey, valid]);

  return (
    <main>
      <section className="bg-brand">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:pt-10">
          <h1 className="text-3xl font-bold tracking-tight text-white">{t('results.title')}</h1>
          <div className="mt-6">
            <SearchWidget
              key={`${origin}-${destination}-${date}`}
              draft={valid ? { origin, destination, date } : undefined}
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-8">
        {!hasParams ? <p className="text-sm text-muted">{t('results.prompt')}</p> : null}
        {hasParams && !valid ? (
          <p className="text-sm text-danger" role="alert">
            {t('results.invalid')}
          </p>
        ) : null}
        {valid && state.status === 'loading' ? (
          <p className="text-sm text-muted" role="status">
            {t('results.loading')}
          </p>
        ) : null}
        {valid && state.status === 'error' ? (
          <p className="text-sm text-danger" role="alert">
            {t('results.error')}
          </p>
        ) : null}
        {valid && state.status === 'ready' ? (
          <ResultList result={state.result} queried={{ origin, destination }} />
        ) : null}
      </section>
    </main>
  );
}

function ResultList({
  result,
  queried,
}: {
  result: FlightSearchResult;
  queried: { origin: string; destination: string };
}) {
  const { t, i18n } = useTranslation();
  const outside = result.origin === null || result.destination === null;

  return (
    <div>
      <h2 className="text-lg font-semibold">
        {t('results.route', {
          origin: result.origin?.city ?? queried.origin,
          destination: result.destination?.city ?? queried.destination,
        })}
      </h2>
      <p className="mt-1 text-sm text-muted">{formatTravelDate(result.date, i18n.language)}</p>

      {outside ? (
        <p className="mt-6 text-sm text-muted" role="status">
          {t('results.outside')}
        </p>
      ) : null}
      {!outside && result.offers.length === 0 ? (
        <p className="mt-6 text-sm text-muted" role="status">
          {t('results.empty')}
        </p>
      ) : null}

      <ul className="mt-6 space-y-4">
        {result.offers.map((offer) => (
          <li key={offer.id}>
            <FlightCard offer={offer} result={result} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function FlightCard({ offer, result }: { offer: FlightOffer; result: FlightSearchResult }) {
  const { t, i18n } = useTranslation();
  const origin = result.origin;
  const destination = result.destination;
  if (!origin || !destination) return null;

  const hours = Math.floor(offer.durationMinutes / 60);
  const minutes = offer.durationMinutes % 60;
  const duration =
    hours === 0
      ? t('results.minutes', { count: minutes })
      : t('results.duration', { hours, minutes });

  return (
    <article className="rounded-3xl border border-line bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">
            {offer.airline.name}
            <span className="ml-2 font-medium text-muted">{offer.flightNumber}</span>
          </p>
          {offer.status !== 'SCHEDULED' ? (
            <p
              className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${statusClass(offer.status)}`}
            >
              {t(`results.status.${offer.status}`)}
            </p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-primary">
            {formatCop(offer.amountCop, i18n.language)}
          </p>
          <p className="text-xs text-muted">{t('results.perAdult')}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div>
          <p className="text-2xl font-bold">
            {formatClock(offer.departureAt, origin.timeZone, i18n.language)}
          </p>
          <p className="text-sm font-semibold">{origin.iataCode}</p>
          <p className="text-xs text-muted">{origin.city}</p>
        </div>
        <div className="text-center text-xs text-muted">
          <p>{duration}</p>
          <p>{t('results.direct')}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold">
            {formatClock(offer.arrivalAt, destination.timeZone, i18n.language)}
          </p>
          <p className="text-sm font-semibold">{destination.iataCode}</p>
          <p className="text-xs text-muted">{destination.city}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>{t('results.baggage', { count: offer.baggagePieces })}</span>
        <span>{t('results.seats', { count: offer.availableSeats })}</span>
        {offer.selectable ? null : (
          <span className="font-semibold text-danger">{t('results.unavailable')}</span>
        )}
      </div>
    </article>
  );
}

function statusClass(status: FlightOffer['status']): string {
  if (status === 'DELAYED') return 'bg-warning/20 text-ink';
  if (status === 'CANCELLED') return 'bg-danger/10 text-danger';
  if (status === 'SOLD_OUT') return 'bg-canvas text-muted';
  return 'bg-success/10 text-success';
}

function isSearch(origin: string, destination: string, date: string): boolean {
  return (
    /^[A-Z0-9]{3}$/.test(origin) &&
    /^[A-Z0-9]{3}$/.test(destination) &&
    origin !== destination &&
    /^\d{4}-\d{2}-\d{2}$/.test(date)
  );
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
