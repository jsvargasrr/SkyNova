import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Logo } from '@/components/layout/Logo';

const links = [
  { to: '/reservas', labelKey: 'header.reservations' },
  { to: '/asistente', labelKey: 'header.assistant' },
  { to: '/admin', labelKey: 'header.dashboard' },
] as const;

export function Header() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <header className="border-b border-line bg-white text-ink">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
        <NavLink to="/" aria-label={t('header.home')} onClick={() => setOpen(false)}>
          <Logo />
        </NavLink>
        <div className="hidden items-center gap-6 md:flex">
          <nav className="flex items-center gap-6" aria-label={t('header.account')}>
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `text-sm font-medium ${isActive ? 'text-primary' : 'text-muted hover:text-primary'}`
                }
              >
                {t(link.labelKey)}
              </NavLink>
            ))}
          </nav>
          <LanguageSwitcher />
        </div>
        <button
          type="button"
          className="rounded-full p-2 text-ink md:hidden"
          aria-expanded={open}
          aria-label={open ? t('header.closeMenu') : t('header.openMenu')}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open ? (
        <div className="flex flex-col gap-3 border-t border-line px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label={t('header.account')}>
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-canvas text-primary' : 'text-ink'
                  }`
                }
                onClick={() => setOpen(false)}
              >
                {t(link.labelKey)}
              </NavLink>
            ))}
          </nav>
          <LanguageSwitcher />
        </div>
      ) : null}
    </header>
  );
}
