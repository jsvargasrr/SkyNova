import { Link, useParams } from 'react-router';
import { products } from '@/components/layout/products';

const pages: Record<string, { title: string; description: string }> = {
  reservas: {
    title: 'Mis reservas',
    description: 'Aquí vas a consultar un código de reserva. Todavía no está conectado.',
  },
  asistente: {
    title: 'Asistente Nova AI',
    description: 'La búsqueda en lenguaje natural queda después del flujo obligatorio de compra.',
  },
  admin: {
    title: 'Dashboard',
    description: 'El monitoreo de ocupación llega cuando el inventario ya esté en vivo.',
  },
};

export function ComingSoonPage() {
  const params = useParams();
  const product = products.find((item) => item.to === `/proximamente/${params.product ?? ''}`);
  const page = params.product
    ? {
        title: product?.label ?? 'Próximamente',
        description: 'Este producto aparece en la navegación y todavía no tiene lógica de negocio.',
      }
    : (pages[params.page ?? ''] ?? {
        title: 'Próximamente',
        description: 'Esta sección se habilita en un corte posterior.',
      });

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start px-4 py-16">
      <p className="text-xs font-semibold uppercase tracking-wide text-secondary">Próximamente</p>
      <h1 className="mt-2 text-3xl font-bold text-primary">{page.title}</h1>
      <p className="mt-3 text-muted">{page.description}</p>
      <Link to="/" className="mt-6 text-sm font-semibold text-secondary">
        Volver a vuelos
      </Link>
    </main>
  );
}
