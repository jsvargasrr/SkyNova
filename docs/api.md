# API

La API vive bajo `/api/v1`. En desarrollo responde en `http://localhost:3000`. La tienda reenvía `/api` desde `http://localhost:5173`. Con Compose, Nginx reenvía `/api` desde `http://localhost:8080`. Swagger UI está en `/api/docs` y el documento OpenAPI 3.0.3 en `/api/docs-json`.

Medido el 2026-12-12 contra el proceso local: `/api/docs` respondió HTML, `/api/docs-json` listó 27 rutas, y `GET /api/v1/health` devolvió `x-correlation-id`.

## Convenciones

Cada respuesta HTTP lleva `x-correlation-id`. Un valor entrante válido, de 8 a 128 caracteres entre letras, números, punto, guion y guion bajo, se reutiliza. Si falta o no cumple, el API genera un UUID. CORS expone esa cabecera. El cuerpo de éxito no la repite.

Un error HTTP responde siempre con este sobre:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Invalid flight search",
  "path": "/api/v1/flights?origin=BOG&destination=BOG&date=2026-12-12",
  "timestamp": "2026-12-12T22:10:24.471Z",
  "correlationId": "69b65b84-f8dd-4c4a-9969-1703b57a5936"
}
```

Ese 400 se midió el 2026-12-12 con origen y destino iguales. Una ruta inexistente respondió 404 con el mismo formato. Si PostgreSQL no responde, `/health/ready` agrega `database: "down"`. Un 429 usa `error` y `message` en `Too Many Requests`. Un fallo interno que no es `HttpException` responde 500 con `Internal server error` y no incluye el stack.

Helmet deja `nosniff` y `SAMEORIGIN`, y quita `X-Powered-By`. Cada IP puede hacer 600 solicitudes HTTP en 60 segundos. El inicio de sesión del dashboard se detiene a las 8. Las rutas de salud no se cuentan. El cupo sale de la dirección del socket.

Los montos son enteros en COP. Las horas de vuelo salen en UTC. El día de búsqueda y del dashboard es el calendario de `America/Bogota`. Nest responde 201 en los POST.

## Cabeceras

| Cabecera | Uso |
| --- | --- |
| `x-skynova-owner` | UUID del dueño del bloqueo. Obligatoria al bloquear, liberar, crear, leer o confirmar una reserva propia, y al descargar su PDF. |
| `Authorization: Bearer` | Token de `POST /api/v1/admin/session`. Las lecturas y escrituras del dashboard lo exigen. |
| `x-correlation-id` | Identificador opcional de la solicitud. |
| `x-event-checksum` | Firma del evento de Wompi. |

El dueño se guarda en la sesión del navegador. El token del dashboard dura 8 horas.

## Salud

`GET /api/v1/health` dice que el proceso vive. Medido el 2026-12-12:

```json
{ "status": "ok", "service": "SkyNova", "timestamp": "2026-12-12T22:10:24.400Z" }
```

`GET /api/v1/health/ready` ejecuta `SELECT 1`. Si la base responde, el cuerpo agrega `database: "up"`. Ninguna de las dos rutas publica la URL de conexión. El healthcheck de Compose pide la ruta de listo.

## Vuelos

`GET /api/v1/flights/deals` devuelve la tarifa adulta más barata que todavía se puede buscar, una por destino. `offers` sale desde Medellín y `promos` desde Bogotá. Cada tarjeta trae el vuelo, la fecha en Bogotá, la aerolínea, `stops: 0` y `amountCop`. El precio sale de `flight_fares`.

`GET /api/v1/flights` busca un día. Query:

| Campo | Regla |
| --- | --- |
| `origin`, `destination` | IATA de 3 caracteres. Distintos entre sí. |
| `date` | `YYYY-MM-DD`. |
| `adults` | Entero de 1 a 9. Por defecto 1. |
| `children` | Entero de 0 a 8. Por defecto 0. |
| `infants` | Entero de 0 a 9, y no más que los adultos. Por defecto 0. |

Adultos, niños y bebés suman como máximo 9. Una búsqueda inválida responde 400 con `Invalid flight search`.

La respuesta no es una lista suelta. Trae el aeropuerto, la fecha, los pasajeros y `offers`. Medido el 2026-12-12 para BOG–MDE:

- NV2100, `SCHEDULED`, salida `2026-12-12T11:40:00.000Z`, llegada `2026-12-12T12:35:00.000Z`, 40 asientos libres, `$189000`, `selectable: true`.
- NV2101, `DELAYED`, salida `2026-12-12T21:20:00.000Z`, llegada `2026-12-12T22:55:00.000Z`, 54 asientos libres, `$189000`, `selectable: true`.

Cada oferta incluye `id`, `flightNumber`, aerolínea, duración, `stops: 0`, estado, asientos libres, maletas y tarifa adulta. Un vuelo cancelado o agotado llega con `selectable: false`. Un aeropuerto sin operación, o un día sin vuelos, responde 200 con `offers` vacío. Origen o destino desconocido deja ese aeropuerto en `null`.

## Asientos y bloqueo

`GET /api/v1/flights/:flightId/seats` devuelve el mapa. `x-skynova-owner` es opcional: si llega, el mapa marca `heldByYou` y el `holdId` de ese dueño. Medido el 2026-12-12 sobre NV2100: 108 asientos, columnas A–F, `flightStatus: SCHEDULED` y `holdSeconds: 480`. El asiento 1A estaba `BOOKED`.

`POST /api/v1/flights/:flightId/seats/:seatNumber/hold` bloquea un asiento. El asiento tiene la forma `3B`. El cuerpo puede traer `holdId` para sumar otro asiento al mismo bloqueo. La respuesta trae `holdId`, `flightId`, `seatNumber` y `expiresAt`. Si el asiento ya no está libre, o el vuelo no está `SCHEDULED` ni `DELAYED`, la respuesta es 409.

`DELETE /api/v1/holds/:holdId` libera todos los asientos de ese bloqueo. Si el bloqueo ya tiene una reserva, la liberación se rechaza.

## Reserva

`POST /api/v1/bookings` crea la reserva en `PENDING_PAYMENT`. El cuerpo pide `holdId`, `contactEmail`, `countryCode`, `contactPhone` y `passengers`. Cada pasajero trae tipo `ADULT`, `CHILD` o `INFANT`, nombre, documento `CC`, `CE`, `PA` o `TI`, fecha de nacimiento y asiento. El bebé no lleva asiento. En ida y vuelta, el asiento de regreso va en `returnSeatNumber`. El teléfono nacional se valida con la regla del país. Colombia exige 10 dígitos. El servidor copia las tarifas de `flight_fares`. Un `totalCop` enviado por el cliente no entra al esquema. El código de 6 caracteres se guarda y la respuesta lo deja en `null` mientras el pago no aprueba.

`GET /api/v1/bookings/:id` lee la reserva del dueño. Otro dueño recibe 404.

`POST /api/v1/bookings/:id/confirm` cobra. El cuerpo pide `idempotencyKey`. Con el simulador, `outcome` puede ser `APPROVED` o `DECLINED`. Con Wompi, el cuerpo trae `card` y `acceptedTerms`. El cobro corre fuera de la transacción. Un rechazo deja la reserva pendiente y los asientos bloqueados. Una aprobación pasa los asientos a `BOOKED`, emite un tiquete por pasajero y recién entonces devuelve el código, el QR y los tiquetes. La misma clave, o una reserva ya confirmada, devuelve la misma vista. Si Wompi no tiene llaves de prueba, la confirmación con tarjeta responde 503 y la reserva sigue pendiente.

`GET /api/v1/bookings/:id/ticket.pdf` descarga el PDF del dueño. El archivo empieza por `%PDF` y el nombre es `skynova-ticket.pdf`.

`GET /api/v1/bookings/lookup?code=&email=` y `GET /api/v1/bookings/lookup/ticket.pdf` no usan el dueño. El código tiene 6 caracteres y el correo se compara en minúsculas. Solo una reserva `CONFIRMED` con ese correo responde 200. Cualquier otro caso responde 404.

La vista de reserva incluye `id`, `code`, `status`, `currency: "COP"`, `totalCop`, `holdId`, `expiresAt`, correo, vuelo de ida, `flights`, pasajeros con tarifa aplicada, estado y proveedor del pago, tiquetes y `qrSvg`.

## Pagos

`GET /api/v1/payments/config` dice qué proveedor está activo. Medido el 2026-12-12, con `PAYMENT_PROVIDER=mock`:

```json
{ "provider": "mock", "ready": true, "termsUrl": null, "personalDataUrl": null }
```

Con Wompi y sin llaves de prueba, `ready` queda en `false`. Con llaves, la ruta pide al sandbox los enlaces de términos y de datos personales.

`POST /api/v1/payments/wompi/events` recibe el webhook. Una firma inválida responde 401. Un evento válido responde `{ "received": true }`. La referencia del cobro es `skynova-{bookingId}-{idempotencyKey}`.

## Asistente

`GET /api/v1/assistant` responde `{ "enabled": true }` o `{ "enabled": false }`. El valor por defecto de `AI_ENABLED` es apagado. El archivo local `backend/.env` puede encenderlo.

`POST /api/v1/assistant/search` pide `{ "text": "..." }`, entre 3 y 400 caracteres. Apagado, responde 503. Encendido, resuelve origen, destino y fecha contra los aeropuertos de PostgreSQL y llama a la misma búsqueda de vuelos. Una frase incompleta responde 400. Ida y vuelta exige la fecha de regreso. La respuesta trae `understood`, `result` y `returnResult`.

## Dashboard

`POST /api/v1/admin/session` recibe `username` y `password`. Si las variables de administración están vacías, responde 503. Una credencial distinta responde 401. El tope es 8 intentos por minuto. La respuesta trae `token` y `expiresAt`. El usuario de demostración está en el README.

El resto de rutas del dashboard exige `Authorization: Bearer`. Sin token, responden 401 con `Admin session required`. Medido el 2026-12-12: `GET /api/v1/admin/flights?date=2026-12-12` respondió así.

| Ruta | Qué devuelve |
| --- | --- |
| `GET /api/v1/admin/flights?date=` | Ocupación de cada vuelo de ese día en Bogotá: libres, bloqueados, vendidos, porcentaje, reservas confirmadas y recaudo. |
| `GET /api/v1/admin/flights/:flightId/metrics` | Las mismas métricas de un vuelo. |
| `GET /api/v1/admin/flights/:flightId` | Métricas, mapa de 108 asientos, bloqueos con `expiresAt` y actividad de ese vuelo. No incluye el dueño ni el identificador del bloqueo. |
| `POST /api/v1/admin/flights/:flightId/status` | Cuerpo `{ "status": "DELAYED" \| "CANCELLED" \| "SCHEDULED" }`. Devuelve las métricas. Un cambio imposible responde 409. |
| `GET /api/v1/admin/activity` | Los últimos 12 registros: hora, vuelo, asiento y tipo. |
| `GET /api/v1/admin/charts?date=` | Ocupación por vuelo, ventas de 14 días, estados, destinos y reservas por estado. |
| `GET /api/v1/admin/settings` | `{ "seatHoldSeconds": 480 }` u otro valor vigente. |
| `PUT /api/v1/admin/settings/hold-duration` | `{ "seatHoldSeconds": 120 }`. El entero va de 60 a 1800. Solo cambia los bloqueos nuevos. |
| `GET /api/v1/admin/bookings?date=&status=` | Reservas con un vuelo que sale ese día. `status` es opcional: `DRAFT`, `PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED` o `CANCELLED`. |
| `GET /api/v1/admin/payments?date=&status=` | Pagos creados ese día. `status` es opcional: `PENDING`, `APPROVED`, `DECLINED`, `FAILED`, `REFUND_PENDING` o `REFUNDED`. |

Un `date` inválido o un `status` desconocido responde 400. El código de una reserva sale solo si está `CONFIRMED`. Las listas no incluyen el dueño, el bloqueo ni la clave de idempotencia.

El retraso solo parte de `SCHEDULED` y suma 40 minutos a la llegada. La cancelación no mueve los horarios. `SCHEDULED` restablece un vuelo retrasado, cancelado o agotado y deja la llegada en la salida más la duración de la ruta. No libera asientos ni borra reservas. Si el vuelo ya está en ese estado, la respuesta repite las métricas.

## Tiempo real

Socket.IO usa el mismo origen y la ruta `/socket.io`. El mapa entra a `flight:{flightId}` con `{ flightId }`. El dashboard entra a `admin` con `{ token }`. Un token inválido se ignora.

Después del commit, `seat.held`, `seat.released`, `seat.expired` y `seat.booked` llegan a la sala del vuelo con `{ flightId, seatNumber, status, version }`. El identificador del bloqueo no viaja. `flight.status_changed` lleva `{ flightId, status }` a `admin` y `catalog`. `dashboard.updated` lleva `{ flightId }` solo a `admin`. `activity.recorded` también sale solo a `admin`. `booking.confirmed` no se emite a los clientes. El cliente vuelve a leer PostgreSQL.
