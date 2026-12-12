# Progreso

## Corte 0 — fundación

Fecha: 2026-12-11.

Quedó el monorepo con backend, frontend y shared. PostgreSQL está descrito en Docker Compose y todavía no tiene tablas. La tienda muestra la cáscara comercial y el catálogo de 248 países ya vive en shared.

Verificado el 2026-12-11:

- `corepack pnpm typecheck`, `lint` y `build` terminaron sin errores.
- `GET /api/v1/health` respondió `status: ok` y `service: SkyNova`.
- En el navegador: la home carga, el intercambio de origen y destino funciona, Buscar avisa que el inventario llega después, y Hoteles abre la pantalla de próxima disponibilidad.

PostgreSQL no se levantó en este corte. El compose ya está escrito.

## Corte 1 — inventario y catálogos

Fecha: 2026-12-11.

Quedó la migración inicial, la semilla idempotente y los catálogos de lugares. La tienda cambia entre español, inglés y portugués.

Verificado:

- Migración `20261212020000_init` aplicada en PostgreSQL local.
- Semilla: 12 aeropuertos, 3 aerolíneas, 32 rutas, 832 vuelos, 89.856 asientos, 2.496 tarifas. Segunda ejecución: 0 vuelos nuevos.
- Estados de vuelo: 825 programados, 2 retrasados, 2 cancelados, 3 agotados. Asientos: 59.475 disponibles y 30.381 ocupados.
- En el navegador, ES, EN y PT cambian la home y la pantalla de Hoteles.

La ventana local es de 14 días. `pnpm db:generate-flights` puede llevarla hasta 90.

## Siguiente

TASK-004: búsqueda de solo ida contra este inventario.
