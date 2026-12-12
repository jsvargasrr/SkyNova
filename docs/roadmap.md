# Roadmap

SkyNova ya cubre la prueba: buscar solo ida o ida y vuelta, bloquear el asiento, confirmar con pago simulado y ver la ocupación en `/admin`. Este documento separa lo que ya está, lo que falta para cerrar la entrega y lo que queda para después del MVP.

## Ya entregado

Las historias HU01 a HU04 están listas. La tienda busca en PostgreSQL, el bloqueo es un `UPDATE` condicional y Socket.IO avisa después del commit. El checkout copia la tarifa del servidor. El código de 6 caracteres aparece solo con la reserva confirmada.

También están el ida y vuelta, `/reservas`, la ventana de 90 días, la sesión del dashboard, la actividad, las gráficas, el detalle del vuelo, el restablecimiento, la duración de los bloqueos nuevos y las listas de reservas y pagos. Nova AI existe detrás de `AI_ENABLED`. Wompi, el QR y el PDF están detrás de `PAYMENT_PROVIDER`. El valor por defecto del pago es el simulador.

El API tiene salud de la base, un solo sobre de error, Helmet, límite de solicitudes, identificador de correlación, Swagger en `/api/docs` y logs JSON con Pino. El contrato está en `docs/api.md`. El arranque local y Compose están en `docs/deployment.md`.

`corepack pnpm test` cubre el bloqueo, el checkout, la ventana y el dashboard. El flujo E2E de una reserva se midió el 2026-12-12. La carrera de cien solicitudes vive en `backend/scripts/hold-race.ts` y no forma parte de `pnpm test`.

## Cierre de la entrega

Esto todavía no está escrito o no se volvió a medir:

- ADR-007, la decisión de Nova AI.
- La estimación de horas del desarrollador en `docs/ia.md`. Esa cifra no se inventa.
- Más pruebas unitarias, además de las cuatro de integración.
- Un flujo E2E con dos navegadores sobre el mismo asiento.
- Un comando `pnpm test:concurrency` que envuelva `backend/scripts/hold-race.ts`.
- Una matriz de cumplimiento contra el enunciado.
- Reconstruir las imágenes de Compose. Las que estaban arriba el 2026-12-12 se crearon a las 02:54 UTC y todavía no traen `/health/ready` ni `/api/docs`.

Playwright sigue fuera de CI. CI corre typecheck, lint, build y las pruebas de integración.

## Después del MVP

El monolito modular puede crecer sin partir el proceso el primer día.

- Multidestino. Hoy el control está visible y deshabilitado.
- Más de una cabina. El inventario actual es solo económica, y la tienda no muestra un selector vacío.
- Cobro real de Wompi. El adaptador de sandbox ya existe. Sin llaves de prueba, confirmar con tarjeta responde 503 y la demo sigue en `mock`.
- Hoteles, paquetes, carros, actividades, traslados, asistencias y cruceros. El menú los muestra y cada uno abre `/proximamente/:product`.
- Varias instancias de la API. Socket.IO hoy vive en un solo proceso. Un adaptador de Redis quedaría para ese paso. Redis, Kafka y Kubernetes no entran en el MVP.
- Una página propia `/admin/settings`. La duración de los bloqueos nuevos ya se cambia desde una tarjeta de `/admin`.

## Fuera de esta prueba

No se agregan microservicios para cerrar el MVP. El asiento exige una transacción local. El detalle de esa decisión está en `docs/adr/001-modular-monolith.md` y en `docs/concurrency.md`.
