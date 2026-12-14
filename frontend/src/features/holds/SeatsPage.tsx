import type { FlightOffer, FlightSearchResult } from '@skynova/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { SeatPanel } from '@/features/holds/SeatPanel';
import { readTrip, resultsPath, type TripQuery } from '@/features/holds/trip-params';
import { formatClock, formatCop, formatTravelDate } from '@/features/search/format';
import { searchFlights } from '@/features/search/search-flights';

export function SeatsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const trip = readTrip(params);
  const selectingReturn = Boolean(trip?.returnDate && trip.outboundFlightId && trip.holdId);
  const backHref = trip
    ? resultsPath({
        origin: trip.origin,
        destination: trip.destination,
        date: trip.date,
        returnDate: trip.returnDate,
        party: trip.party,
        outboundFlightId: trip.outboundFlightId,
        holdId: trip.holdId,
      })
    : '/';
  const [offer, setOffer] = useState<FlightOffer | null>(null);
  const [board, setBoard] = useState<FlightSearchResult | null>(null);
  const [outbound, setOutbound] = useState<FlightOffer | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!trip) return;
    const controller = new AbortController();
    const active = searchFlights(
      selectingReturn
        ? {
            origin: trip.destination,
            destination: trip.origin,
            date: trip.returnDate,
            party: trip.party,
          }
        : {
            origin: trip.origin,
            destination: trip.destination,
            date: trip.date,
            party: trip.party,
          },
      controller.signal,
    );
    const earlier = selectingReturn
      ? searchFlights(
          {
            origin: trip.origin,
            destination: trip.destination,
            date: trip.date,
            party: trip.party,
          },
          controller.signal,
        )
      : Promise.resolve(null);
    Promise.all([active, earlier])
      .then(([result, outboundResult]) => {
        const selected = result.offers.find((item) => item.id === trip.flightId) ?? null;
        setBoard(result);
        setOffer(selected);
        setOutbound(
          outboundResult?.offers.find((item) => item.id === trip.outboundFlightId) ?? null,
        );
        setMissing(selected === null);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setMissing(true);
      });
    return () => controller.abort();
  }, [
    selectingReturn,
    trip?.date,
    trip?.destination,
    trip?.flightId,
    trip?.origin,
    trip?.outboundFlightId,
    trip?.party.adults,
    trip?.party.children,
    trip?.party.infants,
    trip?.returnDate,
  ]);

  if (!trip) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-sm text-danger">{t('seats.missing')}</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-primary">
          {t('seats.back')}
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold">{t('seats.title')}</h1>
      {outbound && selectingReturn ? (
        <p className="mt-3 text-sm text-muted">
          {t('results.outboundChosen', {
            flight: `${outbound.flightNumber} · ${formatClock(outbound.departureAt, 'America/Bogota', i18n.language)}`,
          })}
        </p>
      ) : null}
      {offer && board?.origin && board.destination ? (
        <SelectedFlight offer={offer} result={board} leg={selectingReturn ? 'return' : 'outbound'} />
      ) : null}
      {missing ? <p className="mt-4 text-sm text-danger">{t('seats.missing')}</p> : null}
      <SeatPanel
        flightId={trip.flightId}
        flightNumber={offer?.flightNumber ?? ''}
        seatedCount={trip.party.adults + trip.party.children}
        party={trip.party}
        holdId={selectingReturn ? trip.holdId : undefined}
        continueLabel={
          trip.returnDate && !selectingReturn ? t('seats.continueReturn') : t('seats.continue')
        }
        checkoutSearch={{
          ...(selectingReturn
            ? { flightId: trip.outboundFlightId, returnFlightId: trip.flightId }
            : {}),
          date: trip.date,
          ...(trip.returnDate ? { returnDate: trip.returnDate } : {}),
        }}
        onContinue={
          trip.returnDate && !selectingReturn
            ? (nextHoldId) => navigate(returnResultsPath(trip, nextHoldId))
            : undefined
        }
        showTitle={false}
        onClose={() => navigate(backHref)}
      />
    </main>
  );
}

function returnResultsPath(trip: TripQuery, holdId: string): string {
  return resultsPath({
    origin: trip.origin,
    destination: trip.destination,
    date: trip.date,
    returnDate: trip.returnDate,
    party: trip.party,
    outboundFlightId: trip.flightId,
    holdId,
  });
}

function SelectedFlight({
  offer,
  result,
  leg,
}: {
  offer: FlightOffer;
  result: FlightSearchResult;
  leg: 'outbound' | 'return';
}) {
  const { t, i18n } = useTranslation();
  const origin = result.origin;
  const destination = result.destination;
  if (!origin || !destination) return null;
  return (
    <article className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
      <p className="border-b border-line px-4 py-3 text-sm font-semibold">{t('seats.chosen')}</p>
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
        <div className="w-28 shrink-0">
          <p className="text-xs font-semibold tracking-wide text-ink uppercase">
            {t(leg === 'return' ? 'results.return' : 'results.outbound')}
          </p>
          <p className="text-xs text-muted">{formatTravelDate(result.date, i18n.language)}</p>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            {offer.airline.name} · {offer.flightNumber}
          </p>
          <p className="mt-1 text-sm text-ink">
            {formatClock(offer.departureAt, origin.timeZone, i18n.language)} {origin.iataCode}
            <span className="px-2 text-muted">
              {offer.stops <= 0
                ? t('results.direct')
                : offer.stops === 1
                  ? t('results.oneStop')
                  : t('results.twoStops')}
            </span>
            {formatClock(offer.arrivalAt, destination.timeZone, i18n.language)} {destination.iataCode}
          </p>
        </div>
        <p className="text-xl font-bold">{formatCop(offer.amountCop, i18n.language)}</p>
      </div>
    </article>
  );
}
