import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { products } from '@/components/layout/products';

export function ProductNav() {
  const { t } = useTranslation();

  return (
    <nav className="border-b border-line bg-white" aria-label={t('menu.products')}>
      <ul className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2">
        {products.map((product) => {
          const Icon = product.icon;
          return (
            <li key={product.id}>
              <NavLink
                to={product.to}
                end={product.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium ${
                    isActive
                      ? 'border-secondary text-secondary'
                      : 'border-transparent text-muted hover:text-primary'
                  }`
                }
              >
                <Icon size={16} aria-hidden="true" />
                {t(product.labelKey)}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
