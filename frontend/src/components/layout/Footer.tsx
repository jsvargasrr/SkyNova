import { product } from '@skynova/shared';
import { useTranslation } from 'react-i18next';
import { Logo } from '@/components/layout/Logo';

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="mt-auto bg-primary text-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <Logo inverted />
        <p className="text-sm text-white/80">
          {product.name} · {t('footer.prices')}
        </p>
      </div>
    </footer>
  );
}
