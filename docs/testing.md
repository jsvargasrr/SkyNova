# Pruebas

## Unitarias

`corepack pnpm test` también corre las pruebas de `backend/test/*.unit.test.ts`. No levantan Nest ni PostgreSQL.

- `interpretTrip` entiende «Quiero ir de Bogotá a Medellín el 12 de diciembre» como BOG → MDE. Una frase sin fecha, el mismo aeropuerto, ida y vuelta sin regreso, o más bebés que adultos, quedan en `null`.
- La duración de un bloqueo acepta 60 y 1800 segundos, y rechaza 30, 1801 y 120.5. El 12 de diciembre a las 06:40 en Bogotá es `2026-12-12T11:40:00.000Z`. Noventa días después es el 12 de marzo de 2027.
- La referencia de pago vuelve a separar el identificador de la reserva y la clave de idempotencia. Wompi queda listo solo con prefijos `pub_test_`, `prv_test_` y `test_integrity_`. Un evento sin secreto de firma se rechaza.
- Un token del dashboard se verifica y una firma cambiada se rechaza.
- `activityDraft` guarda `seat.held` y descarta `booking.confirmed`, porque ese evento lleva el código.
- Un `x-correlation-id` válido se reutiliza. `bad id` se reemplaza por un UUID.

## Integración

`corepack pnpm test` levanta la aplicación Nest en memoria y habla con PostgreSQL. Hace falta la base local, con migración y semilla.

- Dos dueños piden el mismo asiento libre. Uno recibe 201 y el otro 409. El asiento queda `HELD` y, al liberarlo, vuelve a `AVAILABLE`. Antes, `GET /api/v1/health` responde 200 con `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` y sin `X-Powered-By`. `GET /api/v1/health/ready` responde 200 con `database: up`, sin la cadena de conexión. `GET /api/v1/health` responde con `x-correlation-id`. Un valor válido se reutiliza y uno inválido se reemplaza por un UUID. Una ruta inexistente responde 404 con `statusCode`, `error`, `message`, `path`, `timestamp` y el mismo `correlationId` de la cabecera, sin `stack`. Origen igual a destino responde 400 con `message: Invalid flight search`. `GET /api/docs` responde HTML con el título `SkyNova API`. `GET /api/docs-json` responde OpenAPI 3.0.3 con `/api/v1/health`, `/api/v1/flights` y `/api/v1/admin/session`. Una búsqueda inválida con `demo-trace-log` deja una línea JSON con ese identificador, el método, la ruta y el código 400. El dueño y el token de esa solicitud no aparecen. `/health` no deja línea de solicitud.
- El checkout ignora un `totalCop` enviado por el cliente, copia la tarifa adulta, oculta el código mientras el pago no aprueba, confirma, repite la misma clave de idempotencia y descarga un PDF que empieza por `%PDF` y contiene el código. Después consulta ese código con el correo de la reserva y comprueba que otro correo recibe 404.

- La ventana de vuelos llena el último día buscable y, al repetirse, no crea vuelos nuevos. El asiento 3C de NV2100 sigue `BOOKED`.
- El dashboard responde 401 sin sesión. Una contraseña distinta también responde 401. Con las credenciales configuradas, la lista responde 200. La prueba usa el primer día, desde hoy en Bogotá, que todavía tiene vuelos. Una semilla corrida después de la última salida del día deja hoy vacío, y el día siguiente sí tiene vuelos. La actividad también responde 401 sin sesión. Después de bloquear un asiento libre, la lista incluye `seat.held` de ese asiento y, al liberarlo, `seat.released`. Las gráficas responden 401 sin sesión. Con la sesión, la ocupación por vuelo tiene un punto por cada vuelo del día y las ventas cubren 14 días. El detalle de un vuelo responde 401 sin sesión. Con la sesión, el mapa trae 108 asientos, el asiento recién bloqueado aparece con vencimiento futuro y el cuerpo no incluye `holdId`. Retrasar un vuelo programado suma 40 minutos a la llegada. Restablecerlo lo deja `SCHEDULED` con la llegada anterior y la misma cantidad de asientos vendidos. La duración de bloqueo responde 401 sin sesión. Con la sesión, 30 segundos responde 400 y 120 segundos responde 200. Un bloqueo nuevo vence dentro de esa ventana, y volver a la duración anterior no cambia su `heldUntil`. Las listas de reservas y pagos responden 401 sin sesión. Con la sesión, un estado desconocido responde 400, la lista del día incluye `58M5BV` y el cuerpo no lleva el dueño, el bloqueo ni la clave de idempotencia. Al terminar, varios inicios con contraseña incorrecta responden 429 con `error` y `message` en `Too Many Requests`, y con el mismo `correlationId` de la cabecera. `/api/v1/health` sigue en 200.

Medido el 2026-12-12, después de las pruebas unitarias: 10 suites, 20 pruebas, 20 aprobadas. De esas, 4 son de integración y 16 son unitarias.

## Extremo a extremo

`corepack pnpm test:e2e` usa Playwright contra `http://localhost:5173`. Si la tienda no está arriba, el comando levanta `corepack pnpm dev`.

El flujo de reserva abre BOG–MDE del 12 de diciembre, elige un asiento libre de NV2100, calcula el total, paga y comprueba el código, el QR y el botón del PDF.

El flujo de dos navegadores abre NV2101 en dos contextos. El primero bloquea un asiento libre. El segundo ve ese asiento deshabilitado, sin recargar. Al liberarlo, el segundo lo vuelve a ver habilitado. Playwright corre un solo worker, porque las dos pruebas comparten el inventario.

Medido el 2026-12-12: 2 pruebas, 2 aprobadas.

## Concurrencia

`corepack pnpm test:concurrency` corre `backend/scripts/hold-race.ts` contra `http://localhost:3000`. Hace falta el API arriba y la base sembrada. Cien dueños piden el mismo asiento libre de un vuelo que todavía no sale. El script exige 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, 1 fila `HELD` y 1 bloqueo. Después libera ese asiento. No forma parte de `pnpm test`.

Medido el 2026-12-12 sobre el asiento 1D de NV2100 del 13 de diciembre: 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, 1 bloqueo, en 120 ms. La liberación respondió 200 y el asiento volvió a `AVAILABLE`.

## CI

El workflow genera el cliente de Prisma antes del typecheck, porque pnpm no ejecuta el postinstall de Prisma. Después levanta PostgreSQL 17, migra, siembra y corre `pnpm test`, incluidas las pruebas unitarias. Playwright no corre en CI: necesita la tienda y el navegador.
