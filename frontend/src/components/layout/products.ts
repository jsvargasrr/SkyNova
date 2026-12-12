import { BedDouble, Bus, Car, LifeBuoy, Luggage, Plane, Ship, Ticket } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface ProductLink {
  id: string;
  labelKey: `menu.${string}`;
  to: string;
  icon: LucideIcon;
  available: boolean;
}

export const products: ProductLink[] = [
  { id: 'flights', labelKey: 'menu.flights', to: '/', icon: Plane, available: true },
  {
    id: 'hotels',
    labelKey: 'menu.hotels',
    to: '/proximamente/hoteles',
    icon: BedDouble,
    available: false,
  },
  {
    id: 'packages',
    labelKey: 'menu.packages',
    to: '/proximamente/paquetes',
    icon: Luggage,
    available: false,
  },
  { id: 'cars', labelKey: 'menu.cars', to: '/proximamente/carros', icon: Car, available: false },
  {
    id: 'activities',
    labelKey: 'menu.activities',
    to: '/proximamente/actividades',
    icon: Ticket,
    available: false,
  },
  {
    id: 'transfers',
    labelKey: 'menu.transfers',
    to: '/proximamente/traslados',
    icon: Bus,
    available: false,
  },
  {
    id: 'assistance',
    labelKey: 'menu.assistance',
    to: '/proximamente/asistencias',
    icon: LifeBuoy,
    available: false,
  },
  {
    id: 'cruises',
    labelKey: 'menu.cruises',
    to: '/proximamente/cruceros',
    icon: Ship,
    available: false,
  },
];
