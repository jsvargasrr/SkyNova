import { Clock3, ShieldCheck, Wallet } from 'lucide-react';
import { SearchWidget } from '@/features/home/SearchWidget';

const benefits = [
  {
    title: 'Asientos en vivo',
    description: 'Cuando alguien bloquea un asiento, el mapa se actualiza para el resto.',
    icon: Clock3,
  },
  {
    title: 'Sin doble reserva',
    description: 'El inventario vive en la base de datos, no en el navegador.',
    icon: ShieldCheck,
  },
  {
    title: 'Tarifas en pesos',
    description: 'Los precios se muestran y se cobran en COP.',
    icon: Wallet,
  },
];

export function HomePage() {
  return (
    <main>
      <section className="bg-primary">
        <div className="mx-auto max-w-7xl px-4 pb-8 pt-8 sm:pt-10">
          <p className="text-sm font-medium text-white/70">Vuelos</p>
          <h1 className="mt-1 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Encuentra tu próximo vuelo
          </h1>
          <p className="mt-2 max-w-xl text-sm text-white/80 sm:text-base">
            Busca por ciudad o aeropuerto y mira la disponibilidad mientras completas la reserva.
          </p>
          <div className="mt-6">
            <SearchWidget />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 py-10 sm:grid-cols-3">
        {benefits.map((benefit) => {
          const Icon = benefit.icon;
          return (
            <article key={benefit.title} className="rounded-3xl border border-line bg-white p-5">
              <Icon className="text-secondary" size={22} aria-hidden="true" />
              <h2 className="mt-3 text-base font-semibold">{benefit.title}</h2>
              <p className="mt-1 text-sm text-muted">{benefit.description}</p>
            </article>
          );
        })}
      </section>
    </main>
  );
}
