import type { FlightOffer, FlightSearchResult } from '@skynova/shared';
import type { TFunction } from 'i18next';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import {
  applyFilters,
  cheapestByAirline,
  countPeriod,
  countStops,
  initialFilters,
  toggleValue,
  type DayPeriod,
  type OfferFilters,
  type SortKey,
} from '@/features/search/apply-filters';
import type { Party } from '@/features/home/party';
import { SeatPanel } from '@/features/holds/SeatPanel';
import { formatClock, formatCop, formatTravelDate } from '@/features/search/format';

export function FlightBoard({
  result,
  returnResult,
  queried,
  seatedCount,
  party,
}: {
  result: FlightSearchResult;
  returnResult?: FlightSearchResult | null;
  queried: { origin: string; destination: string };
  seatedCount: number;
  party: Party;
}) {
  const { t, i18n } = useTranslation();
  const [leg, setLeg] = useState<'outbound' | 'return'>('outbound');
  const [outbound, setOutbound] = useState<FlightOffer | null>(null);
  const [holdId, setHoldId] = useState<string | null>(null);
  const showingReturn = Boolean(returnResult) && leg === 'return';
  const board = showingReturn && returnResult ? returnResult : result;
  const offers = useMemo(() => {
    if (!showingReturn || !outbound) return board.offers;
    return board.offers.filter((offer) => offer.departureAt >= outbound.arrivalAt);
  }, [board.offers, outbound, showingReturn]);
  const [filters, setFilters] = useState<OfferFilters>(() => initialFilters(result.offers));
  const [sort, setSort] = useState<SortKey>('recommended');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const timeZone = board.origin?.timeZone ?? 'America/Bogota';
  const outside = board.origin === null || board.destination === null;
  const visible = useMemo(
    () => applyFilters(offers, filters, sort, timeZone),
    [filters, offers, sort, timeZone],
  );
  const airlines = cheapestByAirline(offers);
  const city = board.destination?.city ?? (showingReturn ? queried.origin : queried.destination);
  const selected = offers.find((offer) => offer.id === selectedId) ?? null;

  function openReturn(nextHoldId: string) {
    if (!selected) return;
    setOutbound(selected);
    setHoldId(nextHoldId);
    setLeg('return');
    setSelectedId(null);
    setFilters(initialFilters(returnResult?.offers ?? []));
  }

  return (
    <div className="mx-auto grid w-full max-w-7xl items-start gap-6 px-4 py-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
      <FlightFilters
        offers={offers}
        filters={filters}
        timeZone={timeZone}
        onChange={setFilters}
        onClear={() => setFilters(initialFilters(offers))}
      />
      <section className="flex min-h-0 flex-col lg:h-full lg:overflow-hidden">
        <h1 className="text-xl font-semibold">
          {showingReturn ? t('results.chooseReturn', { city }) : t('results.choose', { city })}
        </h1>
        {outbound && showingReturn ? (
          <p className="mt-2 text-sm text-muted">
            {t('results.outboundChosen', {
              flight: `${outbound.flightNumber} · ${formatClock(outbound.departureAt, result.origin?.timeZone ?? timeZone, i18n.language)}`,
            })}
            <button
              type="button"
              className="ml-3 font-semibold text-primary"
              onClick={() => {
                setLeg('outbound');
                setSelectedId(outbound.id);
              }}
            >
              {t('results.changeOutbound')}
            </button>
          </p>
        ) : null}
        {selected ? (
          <SeatPanel
            key={selected.id}
            flightId={selected.id}
            flightNumber={selected.flightNumber}
            seatedCount={seatedCount}
            party={party}
            holdId={showingReturn ? (holdId ?? undefined) : undefined}
            continueLabel={
              returnResult && !showingReturn ? t('seats.continueReturn') : t('seats.continue')
            }
            checkoutSearch={
              showingReturn && outbound
                ? {
                    flightId: outbound.id,
                    returnFlightId: selected.id,
                  }
                : undefined
            }
            onContinue={returnResult && !showingReturn ? openReturn : undefined}
            onClose={() => setSelectedId(null)}
          />
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t('results.choose', { city })}>
          {(
            [
              ['recommended', 'results.sortRecommended'],
              ['price', 'results.sortCheap'],
              ['direct', 'results.sortDirect'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={sort === key}
              onClick={() => setSort(key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${
                sort === key ? 'bg-primary text-white' : 'border border-line bg-white text-ink'
              }`}
            >
              {t(label)}
            </button>
          ))}
        </div>

        {airlines.length > 0 ? (
          <div className="mt-4">
            <p className="text-sm font-semibold">{t('results.pricesByAirline')}</p>
            <div className="mt-2 flex gap-2 overflow-x-auto">
              {airlines.map((airline) => {
                const active = filters.airlines.includes(airline.code);
                return (
                  <button
                    key={airline.code}
                    type="button"
                    onClick={() =>
                      setFilters((current) => ({
                        ...current,
                        airlines: toggleValue(current.airlines, airline.code),
                      }))
                    }
                    className={`min-w-36 rounded-2xl border px-3 py-2 text-left ${
                      active ? 'border-primary bg-primary/5' : 'border-line bg-white'
                    }`}
                  >
                    <p className="text-sm font-semibold">{airline.name}</p>
                    <p className="text-sm text-primary">
                      {formatCop(airline.amountCop, i18n.language)}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {outside ? (
          <p className="mt-6 text-sm text-muted" role="status">
            {t('results.outside')}
          </p>
        ) : null}
        {!outside && offers.length === 0 ? (
          <p className="mt-6 text-sm text-muted" role="status">
            {t('results.empty')}
          </p>
        ) : null}
        {!outside && offers.length > 0 && visible.length === 0 ? (
          <p className="mt-6 text-sm text-muted" role="status">
            {t('results.noFilterMatches')}
          </p>
        ) : null}

        <ul className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {visible.map((offer) => (
            <li key={offer.id}>
              <FlightCard
                offer={offer}
                result={board}
                leg={showingReturn ? 'return' : 'outbound'}
                selected={selectedId === offer.id}
                onSelect={() => setSelectedId(offer.id)}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function FlightFilters({
  offers,
  filters,
  timeZone,
  onChange,
  onClear,
}: {
  offers: FlightOffer[];
  filters: OfferFilters;
  timeZone: string;
  onChange: (filters: OfferFilters) => void;
  onClear: () => void;
}) {
  const { t, i18n } = useTranslation();
  const priceSpan = filters.priceMax > filters.priceMin;
  const durationSpan = filters.durationMax > filters.durationMin;
  const airlineCounts = new Map<string, number>();
  for (const offer of offers) {
    airlineCounts.set(offer.airline.code, (airlineCounts.get(offer.airline.code) ?? 0) + 1);
  }

  return (
    <aside className="h-fit rounded-3xl border border-line bg-white px-3 py-2 lg:max-h-full lg:overflow-y-auto">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{t('results.filters')}</h2>
        <button type="button" className="text-xs font-semibold text-primary" onClick={onClear}>
          {t('results.clear')}
        </button>
      </div>

      <FilterGroup title={t('results.stops')}>
        <CheckRow
          label={t('results.direct')}
          count={countStops(offers, 0)}
          checked={filters.stops.includes(0)}
          onChange={() => onChange({ ...filters, stops: toggleValue(filters.stops, 0) })}
        />
        <CheckRow
          label={t('results.oneStop')}
          count={countStops(offers, 1)}
          checked={filters.stops.includes(1)}
          onChange={() => onChange({ ...filters, stops: toggleValue(filters.stops, 1) })}
        />
        <CheckRow
          label={t('results.twoStops')}
          count={countStops(offers, 2)}
          checked={filters.stops.includes(2)}
          onChange={() => onChange({ ...filters, stops: toggleValue(filters.stops, 2) })}
        />
      </FilterGroup>

      <FilterGroup title={t('results.price')}>
        <p className="text-xs text-muted">
          {formatCop(filters.priceMin, i18n.language)} –{' '}
          {formatCop(filters.priceMax, i18n.language)}
        </p>
        {priceSpan ? (
          <div className="mt-1 grid grid-cols-2 gap-2">
            <Range
              label={t('results.minimum')}
              min={Math.min(...offers.map((offer) => offer.amountCop))}
              max={Math.max(...offers.map((offer) => offer.amountCop))}
              value={filters.priceMin}
              onChange={(priceMin) =>
                onChange({ ...filters, priceMin: Math.min(priceMin, filters.priceMax) })
              }
            />
            <Range
              label={t('results.maximum')}
              min={Math.min(...offers.map((offer) => offer.amountCop))}
              max={Math.max(...offers.map((offer) => offer.amountCop))}
              value={filters.priceMax}
              onChange={(priceMax) =>
                onChange({ ...filters, priceMax: Math.max(priceMax, filters.priceMin) })
              }
            />
          </div>
        ) : null}
      </FilterGroup>

      <FilterGroup title={t('results.schedule')}>
        <CheckRow
          label={t('results.morning')}
          count={countPeriod(offers, 'morning', timeZone)}
          checked={filters.periods.includes('morning')}
          onChange={() =>
            onChange({
              ...filters,
              periods: toggleValue(filters.periods, 'morning' satisfies DayPeriod),
            })
          }
        />
        <CheckRow
          label={t('results.afternoon')}
          count={countPeriod(offers, 'afternoon', timeZone)}
          checked={filters.periods.includes('afternoon')}
          onChange={() =>
            onChange({
              ...filters,
              periods: toggleValue(filters.periods, 'afternoon' satisfies DayPeriod),
            })
          }
        />
      </FilterGroup>

      <FilterGroup title={t('results.airline')}>
        {[...airlineCounts.entries()].map(([code, count]) => {
          const name = offers.find((offer) => offer.airline.code === code)?.airline.name ?? code;
          return (
            <CheckRow
              key={code}
              label={name}
              count={count}
              checked={filters.airlines.includes(code)}
              onChange={() =>
                onChange({ ...filters, airlines: toggleValue(filters.airlines, code) })
              }
            />
          );
        })}
      </FilterGroup>

      <FilterGroup title={t('results.durationTitle')}>
        <p className="text-xs text-muted">
          {durationText(filters.durationMin, t)}
          {' – '}
          {durationText(filters.durationMax, t)}
        </p>
        {durationSpan ? (
          <div className="mt-1 grid grid-cols-2 gap-2">
            <Range
              label={t('results.minimum')}
              min={Math.min(...offers.map((offer) => offer.durationMinutes))}
              max={Math.max(...offers.map((offer) => offer.durationMinutes))}
              value={filters.durationMin}
              onChange={(durationMin) =>
                onChange({ ...filters, durationMin: Math.min(durationMin, filters.durationMax) })
              }
            />
            <Range
              label={t('results.maximum')}
              min={Math.min(...offers.map((offer) => offer.durationMinutes))}
              max={Math.max(...offers.map((offer) => offer.durationMinutes))}
              value={filters.durationMax}
              onChange={(durationMax) =>
                onChange({ ...filters, durationMax: Math.max(durationMax, filters.durationMin) })
              }
            />
          </div>
        ) : null}
      </FilterGroup>
    </aside>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-line py-1.5">
      <h3 className="mb-1 text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function CheckRow({
  label,
  count,
  checked,
  onChange,
}: {
  label: string;
  count: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 py-0.5 text-sm">
      <span className="flex items-center gap-2">
        <input type="checkbox" checked={checked} onChange={onChange} className="accent-primary" />
        {label}
      </span>
      <span className="min-w-8 rounded-md border border-line px-1 text-center text-xs">
        {count}
      </span>
    </label>
  );
}

function Range({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-xs text-muted">
      {label}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-primary"
      />
    </label>
  );
}

function stopLabel(stops: number, t: TFunction): string {
  if (stops <= 0) return t('results.direct');
  if (stops === 1) return t('results.oneStop');
  return t('results.twoStops');
}

function durationText(total: number, t: TFunction): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return hours === 0
    ? t('results.minutes', { count: minutes })
    : t('results.duration', { hours, minutes });
}

function FlightCard({
  offer,
  result,
  leg,
  selected,
  onSelect,
}: {
  offer: FlightOffer;
  result: FlightSearchResult;
  leg: 'outbound' | 'return';
  selected: boolean;
  onSelect: () => void;
}) {
  const { t, i18n } = useTranslation();
  const origin = result.origin;
  const destination = result.destination;
  if (!origin || !destination) return null;
  const duration = durationText(offer.durationMinutes, t);

  return (
    <article
      className={`rounded-2xl border bg-white p-4 ${selected ? 'border-primary' : 'border-line'}`}
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="rounded-md bg-canvas px-2 py-1 font-semibold text-ink">
          {t(leg === 'return' ? 'results.return' : 'results.outbound')}
        </span>
        <span>{formatTravelDate(result.date, i18n.language)}</span>
        <span className="font-medium text-ink">{origin.city}</span>
        <span className="font-medium text-ink">{destination.city}</span>
      </div>
      <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="lg:w-36">
          <p className="text-sm font-semibold">{offer.airline.name}</p>
          <p className="text-xs text-muted">{offer.flightNumber}</p>
          {offer.status !== 'SCHEDULED' ? (
            <p
              className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass(offer.status)}`}
            >
              {t(`results.status.${offer.status}`)}
            </p>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div>
            <p className="text-lg font-bold">
              {formatClock(offer.departureAt, origin.timeZone, i18n.language)}
            </p>
            <p className="text-xs text-muted">{origin.iataCode}</p>
          </div>
          <div className="min-w-24 flex-1 text-center text-xs text-muted">
            <p>{duration}</p>
            <div className="my-1 border-t border-dashed border-line" />
            <p>{stopLabel(offer.stops, t)}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold">
              {formatClock(offer.arrivalAt, destination.timeZone, i18n.language)}
            </p>
            <p className="text-xs text-muted">{destination.iataCode}</p>
          </div>
        </div>
        <p className="text-xs text-muted">{t('results.baggage', { count: offer.baggagePieces })}</p>
        <div className="lg:w-40 lg:text-right">
          <p className="text-xl font-bold text-ink">{formatCop(offer.amountCop, i18n.language)}</p>
          <p className="text-xs text-muted">{t('results.perAdult')}</p>
          <p className="text-xs text-muted">
            {t('results.seats', { count: offer.availableSeats })}
          </p>
          <Button
            variant="primary"
            className="mt-2 w-full"
            disabled={!offer.selectable}
            onClick={onSelect}
          >
            {offer.selectable ? t('results.select') : t('results.unavailable')}
          </Button>
        </div>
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
