import type { FlightSearchResult } from '@skynova/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { readParty } from '@/features/home/party';
import { flightSocket, joinCatalog, subscribeFlightStatus } from '@/features/holds/flight-socket';
import { SearchWidget } from '@/features/home/SearchWidget';
import { FlightBoard } from '@/features/search/FlightBoard';
import { searchFlights } from '@/features/search/search-flights';

type LoadedResults =
  | { key: string; status: 'error' }
  | {
      key: string;
      status: 'ready';
      result: FlightSearchResult;
      returnResult: FlightSearchResult | null;
    };

export function SearchPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const origin = (params.get('origin') ?? '').toUpperCase();
  const destination = (params.get('destination') ?? '').toUpperCase();
  const date = params.get('date') ?? '';
  const returnDate = params.get('returnDate') ?? '';
  const party = readParty(params);
  const adults = party?.adults;
  const children = party?.children;
  const infants = party?.infants;
  const valid =
    isSearch(origin, destination, date) &&
    party !== null &&
    (returnDate === '' || (isIsoDate(returnDate) && returnDate >= date));
  const hasParams = origin.length > 0 || destination.length > 0 || date.length > 0;
  const requestKey = `${origin}|${destination}|${date}|${returnDate}|${adults ?? ''}|${children ?? ''}|${infants ?? ''}`;
  const [loaded, setLoaded] = useState<LoadedResults | null>(null);
  const state = !valid
    ? ({ status: 'idle' } as const)
    : loaded?.key === requestKey
      ? loaded
      : ({ status: 'loading' } as const);

  useEffect(() => {
    if (!valid || adults === undefined || children === undefined || infants === undefined) return;
    const controller = new AbortController();
    const key = requestKey;
    const partyQuery = { adults, children, infants };
    const outbound = searchFlights(
      { origin, destination, date, party: partyQuery },
      controller.signal,
    );
    const inbound = returnDate
      ? searchFlights(
          { origin: destination, destination: origin, date: returnDate, party: partyQuery },
          controller.signal,
        )
      : Promise.resolve(null);
    Promise.all([outbound, inbound])
      .then(([result, returnResult]) => setLoaded({ key, status: 'ready', result, returnResult }))
      .catch((error: unknown) => {
        if (isAbort(error)) return;
        setLoaded({ key, status: 'error' });
      });
    return () => controller.abort();
  }, [adults, children, date, destination, infants, origin, requestKey, returnDate, valid]);

  useEffect(() => {
    if (!valid || adults === undefined || children === undefined || infants === undefined) return;
    const leave = joinCatalog();
    const socket = flightSocket();
    const refresh = () => {
      const partyQuery = { adults, children, infants };
      const outbound = searchFlights({ origin, destination, date, party: partyQuery });
      const inbound = returnDate
        ? searchFlights({
            origin: destination,
            destination: origin,
            date: returnDate,
            party: partyQuery,
          })
        : Promise.resolve(null);
      void Promise.all([outbound, inbound]).then(([result, returnResult]) => {
        setLoaded((current) => {
          if (!current || current.key !== requestKey) return current;
          return { key: requestKey, status: 'ready', result, returnResult };
        });
      });
    };
    socket.on('connect', refresh);
    const unsubscribe = subscribeFlightStatus((flightId) => {
      const partyQuery = { adults, children, infants };
      const outbound = searchFlights({ origin, destination, date, party: partyQuery });
      const inbound = returnDate
        ? searchFlights({
            origin: destination,
            destination: origin,
            date: returnDate,
            party: partyQuery,
          })
        : Promise.resolve(null);
      void Promise.all([outbound, inbound]).then(([result, returnResult]) => {
        setLoaded((current) => {
          if (!current || current.status !== 'ready' || current.key !== requestKey) return current;
          const known =
            current.result.offers.some((offer) => offer.id === flightId) ||
            Boolean(current.returnResult?.offers.some((offer) => offer.id === flightId));
          if (!known) return current;
          return { key: requestKey, status: 'ready', result, returnResult };
        });
      });
    });
    return () => {
      unsubscribe();
      socket.off('connect', refresh);
      leave();
    };
  }, [adults, children, date, destination, infants, origin, requestKey, returnDate, valid]);

  return (
    <main className={valid && state.status === 'ready' ? 'lg:flex lg:h-[calc(100dvh-6.75rem)] lg:flex-col lg:overflow-hidden' : undefined}>
      <section className="bg-brand">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-4">
          <p className="mb-3 text-xl font-bold text-white">{t('results.explore')}</p>
          <SearchWidget
            variant="bar"
            key={requestKey}
            draft={
              valid && party
                ? {
                    origin,
                    destination,
                    date,
                    party,
                    trip: returnDate ? 'roundTrip' : 'oneWay',
                    returnDate: returnDate || date,
                  }
                : undefined
            }
          />
        </div>
      </section>

      {valid && state.status === 'ready' ? (
        <FlightBoard
          key={requestKey}
          result={state.result}
          returnResult={state.returnResult}
          queried={{ origin, destination }}
          seatedCount={(adults ?? 0) + (children ?? 0)}
          party={{ adults: adults ?? 1, children: children ?? 0, infants: infants ?? 0 }}
        />
      ) : (
        <section className="mx-auto max-w-7xl px-4 py-8">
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
        </section>
      )}
    </main>
  );
}

function isSearch(origin: string, destination: string, date: string): boolean {
  return (
    /^[A-Z0-9]{3}$/.test(origin) &&
    /^[A-Z0-9]{3}$/.test(destination) &&
    origin !== destination &&
    isIsoDate(date)
  );
}

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
