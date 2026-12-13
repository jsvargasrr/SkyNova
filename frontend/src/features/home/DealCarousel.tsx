import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { destinationCover } from '@/features/home/covers';
import type { FlightDeal } from '@/features/home/deals';
import { formatCop } from '@/features/search/format';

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
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  function scrollByCard(direction: -1 | 1) {
    const node = scroller.current;
    if (!node) return;
    node.scrollBy({ left: direction * Math.min(node.clientWidth * 0.8, 640) });
    syncEdges();
  }

  function syncEdges() {
    const node = scroller.current;
    if (!node) return;
    setEdges({
      start: node.scrollLeft <= 4,
      end: node.scrollLeft + node.clientWidth >= node.scrollWidth - 4,
    });
  }

  if (deals.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-8">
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
            disabled={edges.start}
            onClick={() => scrollByCard(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="bg-brand flex h-10 w-10 items-center justify-center rounded-full text-white disabled:opacity-40"
            aria-label={t('home.deals.next')}
            disabled={edges.end}
            onClick={() => scrollByCard(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div
        ref={scroller}
        className="flex snap-x gap-4 overflow-x-auto pb-2 [scrollbar-width:none]"
        onScroll={syncEdges}
      >
        {deals.map((deal) => (
          <DealCard key={deal.flightId} deal={deal} variant={variant} />
        ))}
      </div>
    </section>
  );
}

function DealCard({ deal, variant }: { deal: FlightDeal; variant: 'offer' | 'promo' }) {
  const { t, i18n } = useTranslation();
  const cover = destinationCover(deal.destinationCode);
  const href = `/buscar?origin=${deal.originCode}&destination=${deal.destinationCode}&date=${deal.date}&adults=1&children=0&infants=0`;

  return (
    <Link
      to={href}
      className="w-64 shrink-0 snap-start overflow-hidden rounded-3xl border border-line bg-white shadow-sm sm:w-72"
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
