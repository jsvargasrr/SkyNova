import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { destinationCover } from '@/features/home/covers';
import type { FlightDeal } from '@/features/home/deals';
import { formatCop } from '@/features/search/format';

const GAP = 16;

export function DealCarousel({
  title,
  subtitle,
  deals,
  variant,
}: {
  title: string;
  subtitle: string;
  deals: FlightDeal[];
  variant: 'offer' | 'promo';
}) {
  const { t } = useTranslation();
  const frame = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [sliding, setSliding] = useState(false);
  const [layout, setLayout] = useState({ count: 1, card: 280 });

  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;

    function measure() {
      const width = node?.clientWidth ?? 0;
      if (width <= 0) return;
      const minCard = width >= 640 ? 280 : 240;
      const count = Math.max(1, Math.min(deals.length, Math.floor((width + GAP) / (minCard + GAP))));
      const card = (width - GAP * (count - 1)) / count;
      setLayout((current) =>
        current.count === count && Math.abs(current.card - card) < 0.5 ? current : { count, card },
      );
      setIndex((current) => Math.min(current, Math.max(0, deals.length - count)));
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [deals.length]);

  const maxIndex = Math.max(0, deals.length - layout.count);
  const offset = index * (layout.card + GAP);

  function step(direction: -1 | 1) {
    setSliding(true);
    setIndex((current) => Math.min(maxIndex, Math.max(0, current + direction)));
  }

  if (deals.length === 0) return null;

  return (
    <section className={variant === 'offer' ? 'bg-white' : 'bg-[#e7eef2]'}>
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">{title}</h2>
            <p className="mt-1 text-sm text-muted">{subtitle}</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-ink disabled:text-line"
              aria-label={t('home.deals.prev')}
              disabled={index === 0}
              onClick={() => step(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="bg-brand flex h-10 w-10 items-center justify-center rounded-full text-white disabled:opacity-40"
              aria-label={t('home.deals.next')}
              disabled={index >= maxIndex}
              onClick={() => step(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div ref={frame} className="overflow-hidden">
          <div
            className={`flex gap-4 ${
              sliding
                ? 'transition-transform duration-500 ease-out motion-reduce:transition-none'
                : ''
            }`}
            style={{ transform: `translateX(-${offset}px)` }}
          >
            {deals.map((deal) => (
              <DealCard key={deal.flightId} deal={deal} variant={variant} width={layout.card} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function DealCard({
  deal,
  variant,
  width,
}: {
  deal: FlightDeal;
  variant: 'offer' | 'promo';
  width: number;
}) {
  const { t, i18n } = useTranslation();
  const cover = destinationCover(deal.destinationCode);
  const href = `/buscar?origin=${deal.originCode}&destination=${deal.destinationCode}&date=${deal.date}&adults=1&children=0&infants=0`;

  return (
    <Link
      to={href}
      className="shrink-0 overflow-hidden rounded-3xl border border-line bg-white shadow-sm"
      style={{ width }}
    >
      <div className={`relative bg-brand ${variant === 'offer' ? 'h-52' : 'h-36'}`}>
        {cover ? (
          <img src={cover} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-end p-4 text-lg font-bold text-white">
            {deal.destinationCity}
          </div>
        )}
        {variant === 'offer' ? (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4 text-white">
            <p className="text-lg font-bold">{deal.destinationCity}</p>
            <p className="text-xs">{t('home.deals.departing', { city: deal.originCity })}</p>
          </div>
        ) : null}
        <span className="absolute top-3 left-3 rounded-full bg-white px-2 py-1 text-[11px] font-semibold text-primary">
          {t('home.deals.flights')}
        </span>
        {variant === 'offer' ? (
          <span className="absolute top-3 right-3 rounded-full bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink">
            {t('home.deals.oneWay')}
          </span>
        ) : null}
      </div>
      <div className="space-y-1 p-4">
        {variant === 'promo' ? (
          <>
            <p className="text-base font-bold">{deal.destinationCity}</p>
            <p className="text-xs text-muted">
              {t('home.deals.departing', { city: deal.originCity })}
            </p>
            <p className="text-sm">{t('home.deals.direct')}</p>
          </>
        ) : null}
        <p className="text-lg font-bold text-primary">
          {t('home.deals.from')} {formatCop(deal.amountCop, i18n.language)}
        </p>
        <p className="text-xs text-muted">
          {deal.airline} · {deal.flightNumber}
        </p>
      </div>
    </Link>
  );
}
