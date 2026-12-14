import type { FlightOffer, FlightSearchResult } from '@skynova/shared';
import type { TFunction } from 'i18next';
import { ChevronUp, Luggage } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import {
  applyFilters,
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
      <section className="relative flex min-h-0 flex-col lg:h-full lg:overflow-y-auto lg:[scrollbar-width:none] lg:[-ms-overflow-style:none] lg:[&::-webkit-scrollbar]:hidden">
        <h1 className="shrink-0 text-xl font-semibold">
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
        <div className="mt-4 flex shrink-0 flex-wrap gap-2" role="radiogroup" aria-label={t('results.choose', { city })}>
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

        <AirlinePriceTable
          offers={offers}
          filters={filters}
          onSelect={(code, bucket) =>
            setFilters((current) => {
              const active =
                current.airlines.length === 1 &&
                current.airlines[0] === code &&
                current.stops.length === 1 &&
                current.stops[0] === bucket;
              return {
                ...current,
                airlines: active ? [] : [code],
                stops: active ? [] : [bucket],
              };
            })
          }
        />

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

        <ul className="mt-4 shrink-0 space-y-3">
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
  const prices = offers.map((offer) => offer.amountCop);
  const durations = offers.map((offer) => offer.durationMinutes);
  const priceMin = prices.length > 0 ? Math.min(...prices) : 0;
  const priceMax = prices.length > 0 ? Math.max(...prices) : 0;
  const durationMin = durations.length > 0 ? Math.min(...durations) : 0;
  const durationMax = durations.length > 0 ? Math.max(...durations) : 0;
  const airlineCounts = new Map<string, { name: string; count: number }>();
  for (const offer of offers) {
    const current = airlineCounts.get(offer.airline.code);
    airlineCounts.set(offer.airline.code, {
      name: offer.airline.name,
      count: (current?.count ?? 0) + 1,
    });
  }
  const airlines = [...airlineCounts.entries()].sort((left, right) => {
    const rank = airlineRank(left[0]) - airlineRank(right[0]);
    return rank !== 0 ? rank : left[1].name.localeCompare(right[1].name);
  });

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
        <DualRange
          min={priceMin}
          max={priceMax}
          low={filters.priceMin}
          high={filters.priceMax}
          lowLabel={formatCop(filters.priceMin, i18n.language)}
          highLabel={formatCop(filters.priceMax, i18n.language)}
          onChange={(low, high) => onChange({ ...filters, priceMin: low, priceMax: high })}
        />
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
        {airlines.map(([code, airline]) => (
          <CheckRow
            key={code}
            label={airline.name}
            mark={<AirlineMark code={code} />}
            count={airline.count}
            checked={filters.airlines.includes(code)}
            onChange={() =>
              onChange({ ...filters, airlines: toggleValue(filters.airlines, code) })
            }
          />
        ))}
      </FilterGroup>

      <FilterGroup title={t('results.durationTitle')}>
        <DualRange
          min={durationMin}
          max={durationMax}
          low={filters.durationMin}
          high={filters.durationMax}
          lowLabel={durationText(filters.durationMin, t)}
          highLabel={durationText(filters.durationMax, t)}
          onChange={(low, high) => onChange({ ...filters, durationMin: low, durationMax: high })}
        />
      </FilterGroup>
    </aside>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);

  return (
    <div className="border-t border-line py-1.5">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <h3 className="text-sm font-semibold">{title}</h3>
        <ChevronUp className={`h-4 w-4 text-muted ${open ? '' : 'rotate-180'}`} />
      </button>
      {open ? <div className="mt-1.5">{children}</div> : null}
    </div>
  );
}

function CheckRow({
  label,
  count,
  checked,
  mark,
  onChange,
}: {
  label: string;
  count: number;
  checked: boolean;
  mark?: ReactNode;
  onChange: () => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 py-0.5 text-sm">
      <span className="flex min-w-0 items-center gap-2">
        <input type="checkbox" checked={checked} onChange={onChange} className="accent-primary" />
        {mark}
        <span className="truncate">{label}</span>
      </span>
      <span className="min-w-8 rounded-md border border-line px-1 text-center text-xs text-muted">
        {count}
      </span>
    </label>
  );
}

function DualRange({
  min,
  max,
  low,
  high,
  lowLabel,
  highLabel,
  onChange,
}: {
  min: number;
  max: number;
  low: number;
  high: number;
  lowLabel: string;
  highLabel: string;
  onChange: (low: number, high: number) => void;
}) {
  const span = Math.max(max - min, 1);
  const start = ((Math.min(low, high) - min) / span) * 100;
  const end = ((Math.max(low, high) - min) / span) * 100;

  return (
    <div>
      <div className="dual-range relative mx-1 h-5">
        <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-line" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink"
          style={{ left: `${start}%`, width: `${Math.max(end - start, 0)}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          value={low}
          aria-label={lowLabel}
          style={{ zIndex: low >= high && low > min ? 5 : 3 }}
          onChange={(event) => onChange(Math.min(Number(event.target.value), high), high)}
        />
        <input
          type="range"
          min={min}
          max={max}
          value={high}
          aria-label={highLabel}
          style={{ zIndex: 4 }}
          onChange={(event) => onChange(low, Math.max(Number(event.target.value), low))}
        />
      </div>
      <div className="mt-1 flex justify-between gap-2 text-xs text-muted">
        <span>{lowLabel}</span>
        <span>{highLabel}</span>
      </div>
    </div>
  );
}

const airlineOrder = ['NV', 'CJ', 'ZD', 'P5'];

function airlineRank(code: string): number {
  const index = airlineOrder.indexOf(code);
  return index === -1 ? airlineOrder.length : index;
}

function AirlineMark({ code }: { code: string }) {
  if (code === 'NV') {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#e1111c] text-[10px] font-bold text-white">
        a
      </span>
    );
  }
  if (code === 'CJ') {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#10004f] text-[9px] font-bold text-white">
        LA
      </span>
    );
  }
  if (code === 'ZD') {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#ff5a00] text-[10px] font-bold text-white">
        j
      </span>
    );
  }
  if (code === 'P5') {
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#6d28d9] text-[10px] font-bold text-white">
        W
      </span>
    );
  }
  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ink text-[9px] font-bold text-white">
      {code.slice(0, 1)}
    </span>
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

const stopRows = [
  { bucket: 0, label: 'results.direct' },
  { bucket: 1, label: 'results.oneStop' },
  { bucket: 2, label: 'results.twoStops' },
] as const;

function stopBucket(stops: number): 0 | 1 | 2 {
  if (stops <= 0) return 0;
  if (stops === 1) return 1;
  return 2;
}

function AirlinePriceTable({
  offers,
  filters,
  onSelect,
}: {
  offers: FlightOffer[];
  filters: OfferFilters;
  onSelect: (code: string, bucket: 0 | 1 | 2) => void;
}) {
  const { t, i18n } = useTranslation();
  const columns = new Map<string, string>();
  const cheapest = new Map<string, number>();
  for (const offer of offers) {
    columns.set(offer.airline.code, offer.airline.name);
    const key = `${offer.airline.code}|${stopBucket(offer.stops)}`;
    const current = cheapest.get(key);
    if (current === undefined || offer.amountCop < current) cheapest.set(key, offer.amountCop);
  }
  const airlines = [...columns.entries()].sort(
    (left, right) => airlineRank(left[0]) - airlineRank(right[0]),
  );
  if (airlines.length === 0) return null;

  return (
    <div className="mt-4 shrink-0 overflow-hidden rounded-2xl border border-line bg-white">
      <p className="border-b border-line px-4 py-3 text-center text-sm font-semibold">
        {t('results.pricesByAirline')}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line">
              <th className="px-3 py-3 text-left font-semibold">{t('results.airline')}</th>
              {airlines.map(([code, name]) => (
                <th key={code} className="px-3 py-3 text-center font-semibold">
                  <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <AirlineMark code={code} />
                    {name}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {stopRows.map((row) => (
              <tr key={row.bucket} className="border-t border-line">
                <th className="px-3 py-3 text-left font-medium">{t(row.label)}</th>
                {airlines.map(([code]) => {
                  const amount = cheapest.get(`${code}|${row.bucket}`);
                  const active =
                    filters.airlines.length === 1 &&
                    filters.airlines[0] === code &&
                    filters.stops.length === 1 &&
                    filters.stops[0] === row.bucket;
                  return (
                    <td key={code} className="px-3 py-3 text-center">
                      {amount === undefined ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <button
                          type="button"
                          aria-pressed={active}
                          onClick={() => onSelect(code, row.bucket)}
                          className={`font-medium ${active ? 'text-primary' : 'text-ink'}`}
                        >
                          {formatCop(amount, i18n.language)}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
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
  const direct = offer.stops <= 0;

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white ${selected ? 'border-primary' : 'border-line'}`}
    >
      <div className="flex flex-col lg:flex-row lg:items-stretch">
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:flex-row sm:items-center">
          <div className="w-28 shrink-0">
            <p className="text-xs font-semibold tracking-wide text-ink uppercase">
              {t(leg === 'return' ? 'results.return' : 'results.outbound')}
            </p>
            <p className="text-xs text-muted">{formatTravelDate(result.date, i18n.language)}</p>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex w-40 shrink-0 items-center gap-2">
              <AirlineMark code={offer.airline.code} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{offer.airline.name}</p>
                <p className="text-xs text-muted">{offer.flightNumber}</p>
                {offer.status !== 'SCHEDULED' ? (
                  <p
                    className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${statusClass(offer.status)}`}
                  >
                    {t(`results.status.${offer.status}`)}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(5rem,1fr)_auto_auto] items-center gap-3">
              <div>
                <p className="text-lg font-bold">
                  {formatClock(offer.departureAt, origin.timeZone, i18n.language)}
                </p>
                <p className="text-xs font-semibold">{origin.iataCode}</p>
                <p className="max-w-24 truncate text-xs text-muted">{origin.city}</p>
              </div>
              <div className="text-center">
                <p className="text-xs font-semibold">{stopLabel(offer.stops, t)}</p>
                <div className="relative my-1">
                  <div className={`border-t ${direct ? 'border-ink' : 'border-line'}`} />
                  {direct ? null : (
                    <span className="absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" />
                  )}
                </div>
              </div>
              <div>
                <p className="text-lg font-bold">
                  {formatClock(offer.arrivalAt, destination.timeZone, i18n.language)}
                </p>
                <p className="text-xs font-semibold">{destination.iataCode}</p>
                <p className="max-w-24 truncate text-xs text-muted">{destination.city}</p>
              </div>
              <p className="text-xs whitespace-nowrap text-muted">{duration}</p>
            </div>
            <p className="flex shrink-0 items-center gap-1 text-success" title={t('results.baggage', { count: offer.baggagePieces })}>
              <span className="sr-only">{t('results.baggage', { count: offer.baggagePieces })}</span>
              {Array.from({ length: offer.baggagePieces }, (_, index) => (
                <Luggage key={index} className="h-4 w-4" aria-hidden="true" />
              ))}
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 lg:w-48 lg:flex-col lg:items-stretch lg:justify-center lg:border-t-0 lg:border-l">
          <div className="lg:text-right">
            <p className="text-xs text-muted">{t('results.perAdult')}</p>
            <p className="text-xl font-bold">{formatCop(offer.amountCop, i18n.language)}</p>
            <p className="text-xs text-muted">{t('results.seats', { count: offer.availableSeats })}</p>
          </div>
          <Button variant="primary" className="px-4 py-2" disabled={!offer.selectable} onClick={onSelect}>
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
