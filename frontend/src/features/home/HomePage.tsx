import { Clock3, ShieldCheck, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DealCarousel } from '@/features/home/DealCarousel';
import { loadDeals, type FlightDeals } from '@/features/home/deals';
import { SearchWidget } from '@/features/home/SearchWidget';

const benefits = [
  { id: 'live', icon: Clock3 },
  { id: 'hold', icon: ShieldCheck },
  { id: 'prices', icon: Wallet },
] as const;

export function HomePage() {
  const { t } = useTranslation();
  const [deals, setDeals] = useState<FlightDeals | null>(null);

  useEffect(() => {
    let active = true;
    void loadDeals()
      .then((next) => {
        if (active) setDeals(next);
      })
      .catch(() => {
        if (active) setDeals({ offers: [], promos: [] });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <section className="bg-brand">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-6">
          <h1 className="max-w-3xl text-xl font-bold tracking-tight text-white sm:text-2xl">
            {t('home.title')}
          </h1>
          <div className="mt-4">
            <SearchWidget />
          </div>
        </div>
      </section>

      {deals ? (
        <>
          <DealCarousel
            title={t('home.deals.offersTitle')}
            subtitle={t('home.deals.offersSubtitle')}
            deals={deals.offers}
            variant="offer"
          />
          <DealCarousel
            title={t('home.deals.promosTitle')}
            subtitle={t('home.deals.promosSubtitle')}
            deals={deals.promos}
            variant="promo"
          />
        </>
      ) : null}

      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-10 sm:grid-cols-3">
          {benefits.map((benefit) => {
            const Icon = benefit.icon;
            return (
              <article key={benefit.id} className="rounded-3xl border border-line bg-white p-5">
                <Icon className="text-primary" size={22} aria-hidden="true" />
                <h2 className="mt-3 text-base font-semibold">
                  {t(`home.benefits.${benefit.id}.title`)}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {t(`home.benefits.${benefit.id}.description`)}
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
