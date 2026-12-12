# Pruebas

## Integración

`corepack pnpm test` levanta la aplicación Nest en memoria y habla con PostgreSQL. Hace falta la base local, con migración y semilla.

- Dos dueños piden el mismo asiento libre. Uno recibe 201 y el otro 409. El asiento queda `HELD` y, al liberarlo, vuelve a `AVAILABLE`. Antes, `GET /api/v1/health` responde 200 con `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` y sin `X-Powered-By`. `GET /api/v1/health/ready` responde 200 con `database: up`, sin la cadena de conexión. `GET /api/v1/health` responde con `x-correlation-id`. Un valor válido se reutiliza y uno inválido se reemplaza por un UUID. Una ruta inexistente responde 404 con `statusCode`, `error`, `message`, `path`, `timestamp` y el mismo `correlationId` de la cabecera, sin `stack`. Origen igual a destino responde 400 con `message: Invalid flight search`. `GET /api/docs` responde HTML con el título `SkyNova API`. `GET /api/docs-json` responde OpenAPI 3.0.3 con `/api/v1/health`, `/api/v1/flights` y `/api/v1/admin/session`. Una búsqueda inválida con `demo-trace-log` deja una línea JSON con ese identificador, el método, la ruta y el código 400. El dueño y el token de esa solicitud no aparecen. `/health` no deja línea de solicitud.
- El checkout ignora un `totalCop` enviado por el cliente, copia la tarifa adulta, oculta el código mientras el pago no aprueba, confirma, repite la misma clave de idempotencia y descarga un PDF que empieza por `%PDF` y contiene el código. Después consulta ese código con el correo de la reserva y comprueba que otro correo recibe 404.

- La ventana de vuelos llena el último día buscable y, al repetirse, no crea vuelos nuevos. El asiento 3C de NV2100 sigue `BOOKED`.
- El dashboard responde 401 sin sesión. Una contraseña distinta también responde 401. Con las credenciales configuradas, la lista responde 200. La prueba usa el primer día, desde hoy en Bogotá, que todavía tiene vuelos. Una semilla corrida después de la última salida del día deja hoy vacío, y el día siguiente sí tiene vuelos. La actividad también responde 401 sin sesión. Después de bloquear un asiento libre, la lista incluye `seat.held` de ese asiento y, al liberarlo, `seat.released`. Las gráficas responden 401 sin sesión. Con la sesión, la ocupación por vuelo tiene un punto por cada vuelo del día y las ventas cubren 14 días. El detalle de un vuelo responde 401 sin sesión. Con la sesión, el mapa trae 108 asientos, el asiento recién bloqueado aparece con vencimiento futuro y el cuerpo no incluye `holdId`. Retrasar un vuelo programado suma 40 minutos a la llegada. Restablecerlo lo deja `SCHEDULED` con la llegada anterior y la misma cantidad de asientos vendidos. La duración de bloqueo responde 401 sin sesión. Con la sesión, 30 segundos responde 400 y 120 segundos responde 200. Un bloqueo nuevo vence dentro de esa ventana, y volver a la duración anterior no cambia su `heldUntil`. Las listas de reservas y pagos responden 401 sin sesión. Con la sesión, un estado desconocido responde 400, la lista del día incluye `58M5BV` y el cuerpo no lleva el dueño, el bloqueo ni la clave de idempotencia. Al terminar, varios inicios con contraseña incorrecta responden 429 con `error` y `message` en `Too Many Requests`, y con el mismo `correlationId` de la cabecera. `/api/v1/health` sigue en 200.

Medido el 2026-12-12, después de corregir la prueba del dashboard: 4 pruebas, 4 aprobadas. Los cortes de `docs/deployment.md` y `docs/roadmap.md` no volvieron a correr esas pruebas.

## Extremo a extremo

`corepack pnpm test:e2e` usa Playwright contra `http://localhost:5173`. Si la tienda no está arriba, el comando levanta `corepack pnpm dev`.

El flujo abre BOG–MDE del 12 de diciembre, elige un asiento libre, calcula el total, paga y comprueba el código, el QR y el botón del PDF.

Medido el 2026-12-12: 1 prueba, 1 aprobada.

## Concurrencia

La carrera de cien solicitudes sigue en `backend/scripts/hold-race.ts`. No forma parte de `pnpm test`.

## CI

El workflow genera el cliente de Prisma antes del typecheck, porque pnpm no ejecuta el postinstall de Prisma. Después levanta PostgreSQL 17, migra, siembra y corre `pnpm test`. Playwright no corre en CI: necesita la tienda y el navegador.
