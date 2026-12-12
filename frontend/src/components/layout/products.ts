import { BedDouble, Bus, Car, LifeBuoy, Luggage, Plane, Ship, Ticket } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface ProductLink {
  id: string;
  label: string;
  to: string;
  icon: LucideIcon;
  available: boolean;
}

export const products: ProductLink[] = [
  { id: 'flights', label: 'Vuelos', to: '/', icon: Plane, available: true },
  {
    id: 'hotels',
    label: 'Hoteles',
    to: '/proximamente/hoteles',
    icon: BedDouble,
    available: false,
  },
  {
    id: 'packages',
    label: 'Paquetes',
    to: '/proximamente/paquetes',
    icon: Luggage,
    available: false,
  },
  { id: 'cars', label: 'Carros', to: '/proximamente/carros', icon: Car, available: false },
  {
    id: 'activities',
    label: 'Actividades',
    to: '/proximamente/actividades',
    icon: Ticket,
    available: false,
  },
  {
    id: 'transfers',
    label: 'Traslados',
    to: '/proximamente/traslados',
    icon: Bus,
    available: false,
  },
  {
    id: 'assistance',
    label: 'Asistencias',
    to: '/proximamente/asistencias',
    icon: LifeBuoy,
    available: false,
  },
  { id: 'cruises', label: 'Cruceros', to: '/proximamente/cruceros', icon: Ship, available: false },
];
