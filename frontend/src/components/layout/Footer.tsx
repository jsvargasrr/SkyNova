import { product } from '@skynova/shared';
import { Facebook, Instagram, Twitter, Youtube } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Logo } from '@/components/layout/Logo';

const columns = [
  {
    titleKey: 'footer.company',
    links: [
      { to: '/', labelKey: 'menu.flights' },
      { to: '/buscar', labelKey: 'footer.search' },
      { to: '/reservas', labelKey: 'header.reservations' },
      { to: '/asistente', labelKey: 'header.assistant' },
    ],
  },
  {
    titleKey: 'footer.products',
    links: [
      { to: '/proximamente/hoteles', labelKey: 'menu.hotels' },
      { to: '/proximamente/paquetes', labelKey: 'menu.packages' },
      { to: '/proximamente/carros', labelKey: 'menu.cars' },
      { to: '/proximamente/actividades', labelKey: 'menu.activities' },
    ],
  },
  {
    titleKey: 'footer.help',
    links: [
      { to: '/reservas', labelKey: 'header.reservations' },
      { to: '/asistente', labelKey: 'header.assistant' },
      { to: '/admin', labelKey: 'footer.operations' },
    ],
  },
] as const;

const socials = [
  { icon: Facebook, label: 'Facebook' },
  { icon: Instagram, label: 'Instagram' },
  { icon: Twitter, label: 'X' },
  { icon: Youtube, label: 'YouTube' },
] as const;

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="mt-auto">
      <div className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
          {columns.map((column) => (
            <nav key={column.titleKey} aria-label={t(column.titleKey)}>
              <h2 className="text-sm font-bold">{t(column.titleKey)}</h2>
              <ul className="mt-4 space-y-2">
                {column.links.map((link) => (
                  <li key={`${column.titleKey}-${link.to}-${link.labelKey}`}>
                    <Link to={link.to} className="text-sm text-muted hover:text-primary">
                      {t(link.labelKey)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <section aria-label={t('footer.contact')}>
            <h2 className="text-sm font-bold">{t('footer.contact')}</h2>
            <p className="mt-4 text-sm text-muted">{t('footer.contactLead')}</p>
            <p className="mt-2 text-sm text-muted">{t('footer.contactDetail')}</p>
            <p className="mt-4 text-sm font-semibold">{t('footer.hoursTitle')}</p>
            <p className="mt-1 text-sm text-muted">{t('footer.hours')}</p>
            <p className="mt-4 text-sm font-semibold">{t('footer.follow')}</p>
            <ul className="mt-2 flex gap-3 text-ink">
              {socials.map((social) => {
                const Icon = social.icon;
                return (
                  <li key={social.label}>
                    <span className="flex h-8 w-8 items-center justify-center" aria-hidden="true">
                      <Icon size={16} />
                    </span>
                    <span className="sr-only">{social.label}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <p className="mx-auto max-w-3xl px-4 pb-10 text-center text-xs leading-5 text-muted">
          {t('footer.note')}
        </p>
      </div>
      <div className="border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <Logo />
          <p className="text-sm text-muted">
            {product.name} · {t('footer.prices')}
          </p>
        </div>
      </div>
    </footer>
  );
}
