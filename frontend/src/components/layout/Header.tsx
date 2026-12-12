import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router';
import { Logo } from '@/components/layout/Logo';

const links = [
  { to: '/reservas', label: 'Mis reservas' },
  { to: '/asistente', label: 'Asistente Nova AI' },
  { to: '/admin', label: 'Dashboard' },
];

export function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <NavLink to="/" aria-label="SkyNova inicio" onClick={() => setOpen(false)}>
          <Logo />
        </NavLink>
        <nav className="hidden items-center gap-6 md:flex" aria-label="Cuenta">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className="text-sm font-medium text-muted hover:text-primary"
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          className="rounded-full p-2 text-primary md:hidden"
          aria-expanded={open}
          aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open ? (
        <nav
          className="flex flex-col gap-1 border-t border-line px-4 py-3 md:hidden"
          aria-label="Cuenta"
        >
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className="rounded-xl px-3 py-2 text-sm font-medium text-primary"
              onClick={() => setOpen(false)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
