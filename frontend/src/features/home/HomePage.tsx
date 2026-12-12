import { Clock3, ShieldCheck, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SearchWidget } from '@/features/home/SearchWidget';

const benefits = [
  { id: 'live', icon: Clock3 },
  { id: 'hold', icon: ShieldCheck },
  { id: 'prices', icon: Wallet },
] as const;

export function HomePage() {
  const { t } = useTranslation();

  return (
    <main>
      <section className="bg-primary">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:pt-10">
          <p className="text-sm font-medium text-white/70">{t('home.eyebrow')}</p>
          <h1 className="mt-1 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {t('home.title')}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-white/80 sm:text-base">{t('home.subtitle')}</p>
          <div className="mt-6">
            <SearchWidget />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 py-10 sm:grid-cols-3">
        {benefits.map((benefit) => {
          const Icon = benefit.icon;
          return (
            <article key={benefit.id} className="rounded-3xl border border-line bg-white p-5">
              <Icon className="text-secondary" size={22} aria-hidden="true" />
              <h2 className="mt-3 text-base font-semibold">
                {t(`home.benefits.${benefit.id}.title`)}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {t(`home.benefits.${benefit.id}.description`)}
              </p>
            </article>
          );
        })}
      </section>
    </main>
  );
}
