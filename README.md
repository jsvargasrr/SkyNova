# SkyNova

Plataforma de reserva de vuelos en tiempo real. Este corte deja el monorepo, el catálogo de países y la cáscara visual de la tienda. La búsqueda todavía no consulta inventario.

## Stack

- Monorepo con pnpm: `backend` (NestJS), `frontend` (React + Vite), `shared`.
- PostgreSQL 17 en Docker, listo para el modelo del siguiente corte.
- Contrato compartido de estados, eventos y países.

## Requisitos

- Node.js 22 o superior
- pnpm 10 (el repositorio fija la versión con Corepack)
- Docker, solo cuando quieras levantar PostgreSQL

## Ejecución local

```bash
corepack pnpm install
corepack pnpm dev
```

- Tienda: http://localhost:5173
- Salud del API: http://localhost:3000/api/v1/health

PostgreSQL:

```bash
corepack pnpm db:up
cp .env.example backend/.env
corepack pnpm db:migrate
corepack pnpm db:seed
```

La semilla cubre 14 días. Para alargar la ventana, hasta 90 días:

```bash
corepack pnpm db:generate-flights
```

La URL local queda en `.env.example`. El autocompletado de ciudades y aeropuertos está en `shared/src/data/places`.

## Qué hay en este corte

- Estructura del monorepo y reglas de trabajo en `AGENTS.md`.
- Shell comercial: header, navegación de productos, widget de vuelos y pantallas de próxima disponibilidad.
- 248 países tomados de `viajes/src/resources/listCountries.json`, expuestos desde `@skynova/shared`.
- Paleta SkyNova del enunciado. La composición del widget sigue el patrón de Viajes Éxito: banda superior, tarjeta blanca, origen, intercambio, destino, fecha y pasajeros.

## Documentación

- [Arquitectura](docs/architecture.md)
- [Uso de IA](docs/ia.md)
- [Producto](specs/product.md)
- [Progreso](specs/progress.md)

## Siguiente corte

Modelo relacional, migración y semilla de aeropuertos y vuelos.
