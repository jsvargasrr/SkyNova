import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { products } from '@/components/layout/products';

const pages = {
  reservas: 'reservations',
  asistente: 'assistant',
  admin: 'dashboard',
} as const;

export function ComingSoonPage() {
  const { t } = useTranslation();
  const params = useParams();
  const product = products.find((item) => item.to === `/proximamente/${params.product ?? ''}`);
  const pageKey = pages[params.page as keyof typeof pages];

  const title = product
    ? t(product.labelKey)
    : pageKey
      ? t(`comingSoon.${pageKey}.title`)
      : t('comingSoon.fallbackTitle');
  const description = product
    ? t('comingSoon.productDescription')
    : pageKey
      ? t(`comingSoon.${pageKey}.description`)
      : t('comingSoon.fallbackDescription');

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-wide text-secondary">
        {t('comingSoon.kicker')}
      </p>
      <h1 className="mt-2 text-3xl font-bold text-primary">{title}</h1>
      <p className="mt-3 text-muted">{description}</p>
      <Link to="/" className="mt-6 text-sm font-semibold text-secondary">
        {t('comingSoon.back')}
      </Link>
    </main>
  );
}
