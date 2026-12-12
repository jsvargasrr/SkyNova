# Arquitectura

Estado: la búsqueda, los filtros del tablero, el bloqueo, el mapa en vivo, el checkout, el QR, el PDF, el dashboard, la actividad, las gráficas, el detalle del vuelo, el cambio de estado, el restablecimiento, la duración de los bloqueos nuevos, las listas de reservas y pagos, la salud de la base, el sobre de error, Helmet, el límite de solicitudes, el identificador de correlación, la documentación en `/api/docs`, los logs con Pino y el asistente detrás de `AI_ENABLED` ya están. `docker compose up --build` levanta PostgreSQL, la API y la tienda. El workflow de CI corre typecheck, lint y build.

## Decisión

SkyNova es un monolito modular. Un solo despliegue de NestJS, con límites por dominio, sobre PostgreSQL. La tienda React consume REST y Socket.IO.

Se eligió esta forma porque la prueba exige concurrencia correcta y una sustentación de 30 minutos. Varios servicios agregarían red y consistencia eventual antes de tener una reserva que funcione.

Las decisiones están en `docs/adr`: monolito modular, PostgreSQL, Socket.IO, concurrencia del asiento, pago simulado, contratos compartidos y Nova AI. Lo que ya está y lo que queda después está en `docs/roadmap.md`.

## Forma prevista

```mermaid
flowchart LR
  Web[Tienda React] -->|REST| Api[NestJS]
  Web -->|Socket.IO| Rt[Realtime]
  Api --> Inventory[Inventory]
  Api --> Bookings[Bookings]
  Api --> Payments[Payments]
  Inventory --> Db[(PostgreSQL)]
  Bookings --> Db
  Payments --> Db
  Rt --> Web
```

Hexagonal queda reservado a inventario, reservas y pagos: puerto de persistencia, caso de uso y adaptador. Aeropuertos, salud y catálogos usan un módulo Nest directo.

## Contratos

`@skynova/shared` exporta estados de asiento, reserva, pago y vuelo, el sobre de evento y el catálogo de países. El frontend no recibe modelos de Prisma.

## Concurrencia

El bloqueo vive en inventario. El detalle del `UPDATE` condicional, el 409 y el worker está en `docs/concurrency.md`.

## Tiempo real

Socket.IO comparte el proceso de Nest. Al abrir el mapa, el cliente entra a la sala `flight:{flightId}`. Después del commit, `seat.held`, `seat.released`, `seat.expired` y `seat.booked` se emiten a esa sala sin el identificador del bloqueo ni el código de reserva. El mapa vuelve a leer PostgreSQL. No hay adaptador de Redis.

## Checkout

`POST /api/v1/bookings` exige el dueño del bloqueo. Valida país, teléfono y edad contra la salida del vuelo, y copia las tarifas de `flight_fares`. El total que envíe el cliente no entra al esquema. El código de 6 caracteres se guarda al crear la reserva y la respuesta lo oculta mientras sigue en `PENDING_PAYMENT`.

`GET /api/v1/bookings/lookup` y `GET /api/v1/bookings/lookup/ticket.pdf` piden el código y el correo. Devuelven la reserva solo si está `CONFIRMED` y el correo coincide. Un código pendiente, un correo distinto o un código inexistente responden 404. La consulta no usa el token del dueño del bloqueo, porque quien vuelve más tarde no tiene esa sesión.

Una reserva de ida y vuelta usa un solo bloqueo con asientos de los dos vuelos. El regreso sale del destino hacia el origen, después de la llegada de la ida. El total suma las tarifas de ambos tramos. El asiento de regreso se guarda en `passengers.return_seat_number`.

El pago corre fuera de la transacción. `PAYMENT_PROVIDER` elige `mock` o `wompi`. El valor por defecto es `mock`. Wompi usa `https://sandbox.wompi.co/v1`, tokeniza la tarjeta y no la guarda. El monto en centavos sale de `totalCop * 100`. `POST /api/v1/bookings/:id/confirm` luego bloquea la reserva. Un `APPROVED` pasa los asientos de `HELD` a `BOOKED` solo si siguen siendo de ese bloqueo, emite el tiquete y recién entonces devuelve el código, el QR y el PDF. Un `DECLINED` deja la reserva pendiente y los asientos bloqueados. Si el cobro aprueba y el bloqueo ya venció, el pago queda en `REFUND_PENDING` y la reserva no se confirma. La misma clave de idempotencia, o una reserva ya `CONFIRMED`, devuelve la vista sin volver a emitir `seat.booked`. `POST /api/v1/payments/wompi/events` solo acepta un evento cuya firma coincida con `WOMPI_EVENTS_SECRET`.

## Dashboard

`/admin` pide una sesión. `POST /api/v1/admin/session` compara `ADMIN_USER` y `ADMIN_PASSWORD` y devuelve un token firmado con `ADMIN_SESSION_SECRET`. Las lecturas, la actividad y el cambio de estado exigen ese token. Sin las tres variables, el API responde 503. La sala `admin` solo admite el mismo token.

Después del commit, el publicador guarda en `audit_logs` `seat.held`, `seat.released`, `seat.expired`, `seat.booked` y `flight.status_changed`. El payload guarda el asiento y el estado. `booking.confirmed` no se guarda, porque ese evento lleva el código. `GET /api/v1/admin/activity` devuelve los últimos 12 registros con la hora, el número de vuelo, el asiento y el estado. `activity.recorded` sale solo a la sala `admin`. Un fallo al guardar el registro no deshace el bloqueo ni la venta.

`GET /api/v1/admin/charts` arma las gráficas del día desde PostgreSQL. La ocupación sale de los asientos `BOOKED` de cada vuelo. Las ventas suman el `totalCop` de cada reserva confirmada una sola vez, en el día de Bogotá del pago aprobado. Los destinos suman asientos vendidos. Las reservas se cuentan si alguno de sus vuelos sale ese día. Recharts dibuja esas series en `/admin`.

`SEAT_HOLD_SECONDS` vive en `system_settings`. El valor por defecto es 480 y un administrador puede dejarlo entre 60 y 1.800 segundos. `HoldSeat` lo lee al crear el bloqueo. Un bloqueo existente no se reescribe. `GET /api/v1/flights/:id/seats` incluye `holdSeconds` para que la tienda muestre los minutos vigentes.

`GET /api/v1/admin/bookings` lista las reservas con un vuelo que sale ese día en Bogotá. `GET /api/v1/admin/payments` lista los pagos creados ese día. Las dos piden la sesión y aceptan `status`. El código sale solo con `CONFIRMED`. No incluyen el dueño, el identificador del bloqueo ni la clave de idempotencia. `/admin/bookings` y `/admin/payments` dibujan esas listas.

`GET /api/v1/admin/flights/:id` lee un vuelo para `/admin/flights/:id`. Incluye el mapa, los bloqueos con `expiresAt` y la actividad de ese vuelo. No incluye el dueño ni el identificador del bloqueo. La pantalla entra a `flight:{flightId}` y vuelve a leer el detalle después de un cambio de asiento.

`/admin` lista los vuelos de un día en `America/Bogota` con libres, bloqueados, vendidos y recaudo de reservas `CONFIRMED`. `GET /api/v1/admin/flights/:id/metrics` lee un vuelo. Después de un bloqueo, una liberación o una venta, `dashboard.updated` avisa a la sala `admin` con el identificador del vuelo y la pantalla vuelve a leer PostgreSQL. El evento no lleva el código de reserva.

`POST /api/v1/admin/flights/:id/status` acepta `DELAYED`, `CANCELLED` o `SCHEDULED`. El retraso solo parte de `SCHEDULED` y suma 40 minutos a la llegada, con un `updateMany` sobre el estado actual para que dos clics no sumen dos veces. La cancelación parte de `SCHEDULED`, `DELAYED` o `SOLD_OUT` y no mueve los horarios. `SCHEDULED` restablece un vuelo retrasado, cancelado o agotado y deja la llegada en la salida más la duración de la ruta. No libera asientos ni borra reservas. Si el vuelo ya está en ese estado, la respuesta repite las métricas y no publica otro evento. Después de la escritura, `flight.status_changed` lleva solo `{ flightId, status }` a las salas `admin` y `catalog`. La búsqueda abierta vuelve a pedir los vuelos. Un vuelo cancelado no admite un bloqueo nuevo.

## Asistente

`GET /api/v1/assistant` responde si Nova AI está encendido. El valor por defecto de `AI_ENABLED` es apagado. Encendido, `POST /api/v1/assistant/search` lee una frase, resuelve origen y destino contra los aeropuertos operativos de PostgreSQL y llama a la misma búsqueda de vuelos. No hay un modelo externo y el precio no se inventa: sale de `flight_fares`. Una frase que no trae origen, destino y fecha responde 400. Ida y vuelta exige la fecha de regreso. `/asistente` muestra el tablero de resultados cuando el flag está encendido. La decisión está en `docs/adr/007-nova-ai.md`.

## Ventana de vuelos

La semilla deja 14 días para el arranque local. `FlightWindowWorker` llama a `MaintainFlightWindow` al iniciar y cada hora. El horizonte sale de `FLIGHT_WINDOW_DAYS`, con valor 90. La generación usa lotes y omite un vuelo cuyo número y salida ya existen, así que no pisa reservas ni estados. El candado `pg_try_advisory_xact_lock` corre dentro de la misma transacción que la escritura. Las pruebas dejan `FLIGHT_WINDOW_ENABLED=false`.

## Salud

`GET /api/v1/health` responde que el proceso está vivo. `GET /api/v1/health/ready` ejecuta `SELECT 1`. Si PostgreSQL responde, el cuerpo trae `database: up`. Si no, la API responde 503 con el sobre de error y `database: down`. Ninguna de las dos rutas publica la URL de conexión. El healthcheck de Compose pide la ruta de listo.

Cualquier error HTTP sale con `statusCode`, `error`, `message`, `path`, `timestamp` y `correlationId`. El código HTTP no cambia. Un fallo interno que no es `HttpException` responde 500 con «Internal server error» y no incluye el stack.

Cada respuesta HTTP lleva `x-correlation-id`. Un valor entrante válido se reutiliza. Si falta o no cumple, el API genera un UUID. El cuerpo de éxito no incluye ese campo. CORS expone la cabecera.

Helmet agrega `nosniff` y `SAMEORIGIN`, y quita `X-Powered-By`. La política de contenido no se envía: el HTML lo sirve la tienda. `Cross-Origin-Resource-Policy` es `cross-origin` para que el navegador lea el JSON desde otro puerto. CORS sigue en `CORS_ORIGIN`.

Cada IP puede hacer 600 solicitudes HTTP en 60 segundos. El inicio de sesión del dashboard tiene un tope de 8 en esa ventana. Las rutas de salud no se cuentan. Un 429 usa el mismo sobre de error, con `Too Many Requests`. El cupo se toma de la dirección del socket. `X-Forwarded-For` no se usa. El conteo vive en memoria de cada proceso. Los eventos de Socket.IO no pasan por este límite.

`/api/docs` muestra Swagger UI. `/api/docs-json` entrega el documento OpenAPI de las rutas bajo `/api/v1`. Las rutas del dashboard quedan marcadas con el esquema Bearer. El contrato de cada ruta, las cabeceras y el sobre de error están en `docs/api.md`.

Los logs salen en JSON. Cada solicitud, salvo salud y `/api/docs`, deja método, ruta, código, tiempo y `correlationId`. Las cabeceras de sesión, cookie, dueño y checksum de Wompi se redactan. El cuerpo no se registra. `LOG_LEVEL` elige el nivel y el valor por defecto es `info`.

## Entrega

`docker compose up --build` construye la API y la tienda. La API aplica `prisma migrate deploy` y la semilla antes de escuchar. Nginx publica la tienda en el puerto 8080 y reenvía `/api` y `/socket.io` al proceso de Nest. PostgreSQL sigue siendo el único servicio con datos persistentes. El arranque local, las variables y la medición de Compose están en `docs/deployment.md`.

El workflow `.github/workflows/ci.yml` instala con el lockfile, genera el cliente de Prisma, corre `typecheck`, `lint` y `build`, levanta PostgreSQL 17, migra, siembra y ejecuta `pnpm test`. Playwright no entra en ese workflow.

## Alternativa descartada

Microservicios desde el día uno. El límite de inventario ya queda en un módulo, así que se puede extraer después sin reescribir la tienda.
