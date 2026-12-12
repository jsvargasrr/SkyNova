# Progreso

## Corte 0 — fundación

Fecha: 2026-12-11.

Quedó el monorepo con backend, frontend y shared. PostgreSQL está descrito en Docker Compose y todavía no tiene tablas. La tienda muestra la cáscara comercial y el catálogo de 248 países ya vive en shared.

Verificado el 2026-12-11:

- `corepack pnpm typecheck`, `lint` y `build` terminaron sin errores.
- `GET /api/v1/health` respondió `status: ok` y `service: SkyNova`.
- En el navegador: la home carga, el intercambio de origen y destino funciona, Buscar avisa que el inventario llega después, y Hoteles abre la pantalla de próxima disponibilidad.

PostgreSQL no se levantó en este corte. El compose ya está escrito.

## Siguiente

TASK-002: modelo relacional y primera migración.
