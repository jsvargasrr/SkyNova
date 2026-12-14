import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { products, type ProductLink } from '@/components/layout/products';

const flightPaths = ['/', '/buscar', '/asientos', '/reservar'];

function productIsCurrent(pathname: string, product: ProductLink): boolean {
  if (product.id === 'flights') return flightPaths.includes(pathname);
  return pathname === product.to;
}

export function ProductNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  return (
    <nav className="border-b border-line bg-white" aria-label={t('menu.products')}>
      <ul className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-3 py-2">
        {products.map((product) => {
          const Icon = product.icon;
          const current = productIsCurrent(pathname, product);
          return (
            <li key={product.id}>
              <Link
                to={product.to}
                aria-current={current ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap ${
                  current
                    ? 'bg-primary text-white'
                    : 'text-muted hover:bg-canvas hover:text-ink'
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                {t(product.labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
