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

## Corte 2 — paleta Davivienda y búsqueda

Fecha: 2026-12-11.

La tienda usa la paleta de Davivienda. El widget autocompleta ciudades y aeropuertos desde el JSON de lugares y `GET /api/v1/flights` devuelve la tarifa y la disponibilidad reales.

Verificado:

- BOG–MDE el 2026-12-12: NV2100 y NV2101, 06:40 y 16:20, 55 minutos, $189.000 COP, 55 asientos, seleccionables.
- BOG–CTG el 2026-12-15: el vuelo de la tarde queda `SOLD_OUT` y no se puede reservar.
- BAQ–BOG el 2026-12-17: el vuelo de la mañana queda `CANCELLED` y no se puede reservar.
- MAD–BOG responde sin ofertas porque Madrid no está en la red.
- Origen igual a destino responde HTTP 400.

## Corte 3 — bloqueo de asiento

Fecha: 2026-12-11.

Seleccionar un vuelo abre el mapa. El asiento pasa a `HELD` por 8 minutos con un `UPDATE` condicional. Un segundo dueño recibe 409. El mismo dueño puede repetir el bloqueo y puede soltarlo. El worker libera solo el bloqueo vencido que leyó.

Verificado:

- Dos `POST` simultáneos sobre 3B: una respuesta 201 y una 409.
- 3B y 3C compartieron un bloqueo y quedaron `AVAILABLE` al liberarlo.
- Un vuelo `CANCELLED` responde 409.
- Forzar el vencimiento dejó 3B en `AVAILABLE` al siguiente ciclo del worker.
- En el navegador, NV2100 bloqueó 3A, mostró 7:57 y lo liberó.

Los eventos se publican después del commit. Socket.IO y la prueba de 100 solicitudes siguen abiertos.

## Corte 4 — mapa en vivo

Fecha: 2026-12-11.

Socket.IO comparte el proceso de Nest. Al abrir el mapa, el cliente entra a `flight:{flightId}`. Después del commit se emiten `seat.held`, `seat.released` y `seat.expired` sin el identificador del bloqueo. Cada mapa abierto vuelve a leer PostgreSQL.

Verificado en dos pestañas sobre NV2100:

- Las dos mostraron «En vivo».
- La segunda vio el 9A ocupado por la primera.
- Al bloquear el 6A en la segunda, la primera lo deshabilitó sin recargar.
- Al liberarlo, la primera lo volvió a mostrar libre.

## Corte 5 — cien contra uno

Fecha: 2026-12-11.

Cien dueños distintos pidieron el asiento 3D del vuelo `6d38e507-a38d-43e5-8812-4f4ac9c576c6` al mismo tiempo. Ganó una solicitud. El script está en `backend/scripts/hold-race.ts`.

Verificado:

- 1 respuesta 201 y 99 respuestas 409.
- 0 respuestas 500.
- 1 fila en `flight_seats`, en estado `HELD`, y 1 fila en `seat_holds`.
- La carrera tardó 125 ms. El script liberó el asiento al terminar.

## Corte 6 — pago simulado y código de reserva

Fecha: 2026-12-11.

Continuar al pago abre `/reservar`. El servidor arma el total desde `flight_fares`, ignora cualquier total del cliente y esconde el código hasta que el pago simulado aprueba. Un rechazo deja la reserva en `PENDING_PAYMENT` y el asiento en `HELD`. Aprobar pasa el asiento a `BOOKED`, emite un tiquete y publica `seat.booked` después del commit.

Verificado:

- Asiento 13A de NV2100: crear respondió 201 con `$189.000` y código oculto, aunque el cuerpo traía otro total. El rechazo dejó el pago `DECLINED`. La aprobación siguiente devolvió `GXUVTZ`, estado `CONFIRMED`, y en PostgreSQL el asiento quedó `BOOKED` con 1 tiquete. Repetir la confirmación devolvió el mismo código.
- En el navegador: bloqueo del 16A, formulario de Ana Rojas, total `$189.000`, pago aprobado y código `E243SL`. PostgreSQL quedó con ese código, pago `APPROVED` y asiento `BOOKED`.
- La otra pestaña, al buscar de nuevo, mostró 53 asientos libres en NV2100. En su mapa, 13A y 16A quedaron deshabilitados y 16B siguió libre.

## Corte 7 — dashboard de ocupación

Fecha: 2026-12-11.

`/admin` muestra los vuelos de la fecha elegida. Los conteos salen de `flight_seats` y el recaudo, de las reservas `CONFIRMED`. Un cambio de asiento publica `dashboard.updated` después del commit y la fila se vuelve a leer.

Verificado el 12 de diciembre de 2026:

- 64 vuelos. NV2100 quedó con 53 libres, 55 vendidos, 2 reservas y `$378.000`.
- El 11 de diciembre, que no tiene inventario, muestra la pantalla vacía.
- Al bloquear el 16B, la fila pasó a 52 libres y 1 bloqueado sin recargar. Al liberarlo volvió a 53 y 0.

## Corte 8 — compose, CI y entrega

Fecha: 2026-12-11.

`docker compose up --build` levanta PostgreSQL, la API y la tienda. La API migra y siembra al arrancar. Nginx sirve la tienda en el puerto 8080. El workflow de CI corre typecheck, lint y build.

Verificado:

- Las imágenes `api` y `web` se construyen. La semilla de este arranque creó 0 vuelos nuevos.
- `http://localhost:8080/api/v1/health` respondió `status: ok`.
- La búsqueda BOG–MDE del 12 de diciembre devolvió NV2100 y NV2101 a `$189.000`.
- La tienda en ese puerto entrega el HTML del shell.

## Corte 9 — retraso y cancelación

Fecha: 2026-12-11.

El dashboard puede retrasar un vuelo programado o cancelarlo. El cambio se guarda en PostgreSQL y `flight.status_changed` avisa a las salas `admin` y `catalog`. Las búsquedas abiertas vuelven a leer el vuelo.

Verificado el 12 de diciembre de 2026, BOG–MDE, dos pestañas:

- NV2101 pasó a Retrasado. La llegada pasó de 17:15 a 17:55 y Seleccionar siguió activo.
- NV2100 pasó a Cancelado. El botón quedó en «No se puede reservar».
- El filtro Tarde dejó solo NV2101.
- Un segundo retraso de NV2101 no movió la llegada. Retrasar NV2100 cancelado respondió 409. Bloquear el 20A de ese vuelo respondió 409.
- Después de la prueba, NV2100 volvió a `SCHEDULED` en la base. NV2101 quedó retrasado.

## Corte 10 — ADR

Fecha: 2026-12-11.

Quedaron los ADR de lo que ya corre: PostgreSQL como fuente de verdad, Socket.IO después del commit, el bloqueo condicional, el pago simulado detrás de un puerto y los contratos de `shared`. ADR-001 sigue siendo el monolito modular.

## Corte 11 — ida y vuelta

Fecha: 2026-12-11.

El widget acepta ida y vuelta. La búsqueda lee los dos tramos. El viajero bloquea un asiento en cada vuelo, con el mismo bloqueo, y el checkout suma las tarifas. El regreso tiene que salir después de la llegada de la ida.

Verificado BOG–MDE, salida 12 de diciembre y regreso 13:

- Ida NV2100, asiento 6A. Regreso CJ2110, asiento 1A.
- El total calculado fue `$378.000`. El pago aprobó el código `5XWDE8`.
- En PostgreSQL la reserva quedó `CONFIRMED`, con los dos segmentos y los dos asientos `BOOKED`.

## Corte 12 — Nova AI

Fecha: 2026-12-11.

`GET /api/v1/assistant` dice si el asistente está encendido. Con `AI_ENABLED=false`, `/asistente` muestra que está apagado y `POST /api/v1/assistant/search` responde 503. Con el flag en `true`, la frase «Quiero ir de Bogotá a Medellín el 12 de diciembre» se entendió como BOG → MDE el 2026-12-12 y devolvió NV2100 y NV2101, los mismos vuelos de `GET /api/v1/flights`. El precio adulto siguió en `$189.000`. Una frase sin origen, destino y fecha respondió 400. Ida y vuelta con regreso el 13 abrió CJ2110 y CJ2111. El asiento 3A se bloqueó desde ese tablero y se liberó. El flag local quedó otra vez en `false`.

## Corte 13 — Wompi, QR y PDF

Fecha: 2026-12-11.

`PAYMENT_PROVIDER` sigue en `mock` si no se pide Wompi. Con `wompi` y sin llaves `pub_test_` / `prv_test_` / `test_integrity_`, `GET /api/v1/payments/config` responde `ready: false`. Confirmar una reserva pendiente con tarjeta respondió 503 y la reserva siguió en `PENDING_PAYMENT`, con el código oculto. Un evento sin firma válida responde 401.

El pago simulado confirmó NV2100, asiento 3C, código `58M5BV`, total `$189.000`. La pantalla mostró el QR y el PDF descargado trae el código, el asiento y el tiquete `NV304DBB30799C`. El asiento quedó `BOOKED`.

## Corte 14 — filtros y cierre de entrega

Fecha: 2026-12-12.

El tablero de `/buscar` filtra y ordena en el cliente, sobre las ofertas que ya devolvió PostgreSQL. Precio y duración muestran el rango de esa búsqueda. En BOG–MDE del 12 de diciembre los dos vuelos cuestan `$189.000` y duran 55 minutos, así que esos rangos no tienen recorrido.

Verificado en el navegador, BOG–MDE, 12 de diciembre:

- Tarde dejó solo NV2101, retrasado, 16:20.
- Mañana dejó solo NV2100, 06:40.
- Directo junto con Mañana siguió mostrando NV2100.
- 1 escala dejó la lista vacía y el aviso «Ningún vuelo coincide con esos filtros.»
- Limpiar devolvió NV2100 y NV2101.
- Vuelos baratos y Vuelos directos mantuvieron los dos vuelos. Con el mismo precio y la misma escala, el desempate es la hora de salida.

`docs/ia.md` registra las herramientas, los prompts y las correcciones de los cortes. El ahorro de tiempo sigue pendiente del desarrollador. El README explica la arquitectura y enlaza el detalle.

## Corte 15 — pruebas de integración y E2E

Fecha: 2026-12-12.

`corepack pnpm test` corre Jest y Supertest contra PostgreSQL. Dos dueños sobre el mismo asiento libre: uno 201 y el otro 409. El checkout ignoró un total de `1`, copió la tarifa, ocultó el código hasta `CONFIRMED`, repitió la misma clave y el PDF trajo el código. 2 pruebas, 2 aprobadas.

`corepack pnpm test:e2e` abrió BOG–MDE del 12 de diciembre, bloqueó un asiento libre, pagó y vio el código, el QR y «Descargar PDF». 1 prueba, 1 aprobada. Después de esas reservas, NV2100 mostró 49 asientos libres.

El CI ahora levanta PostgreSQL, migra, siembra y corre `pnpm test`. Playwright queda para la máquina local.

## Corte 16 — CI y el cliente de Prisma

Fecha: 2026-12-12.

Los runs de GitHub fallaban en typecheck: `PrismaService` no tenía `booking`, `$transaction` ni los enums. pnpm 10 no corre el postinstall de Prisma, así que en un checkout limpio `@prisma/client` llega sin generar. El workflow ahora ejecuta `prisma generate` antes de typecheck, lint y build. Las actions pasaron a `checkout` v5, `setup-node` v5 y `pnpm/action-setup` v6 para salir del aviso de Node 20.

## Corte 17 — Mis reservas

Fecha: 2026-12-12.

`/reservas` consulta `GET /api/v1/bookings/lookup` con el código y el correo. Solo una reserva `CONFIRMED` cuya correo coincide devuelve el código, el QR, los vuelos, los asientos, el total y los tiquetes. El PDF sale de `GET /api/v1/bookings/lookup/ticket.pdf` con los mismos datos. No hace falta el token de la sesión que pagó.

Medido en el navegador: `58M5BV` con `otra@skynova.test` mostró «No hay una reserva confirmada con ese código y ese correo.» Con `ana.ticket@skynova.test` apareció NV2100, asiento 3C, `$189.000`, el tiquete `NV304DBB30799C` y el QR. «Descargar PDF» respondió 200. `5XWDE8` con `ana.round@skynova.test` mostró NV2100 asiento 6A, CJ2110 asiento 1A y `$378.000`.

`corepack pnpm test` siguió en 2 pruebas aprobadas. El checkout ahora también consulta el código recién confirmado y comprueba que otro correo recibe 404.

## Corte 18 — ventana de vuelos

Fecha: 2026-12-12.

La semilla local sigue en 14 días. Al arrancar, el API mantiene la ventana de `FLIGHT_WINDOW_DAYS` (90) más el día final que el calendario deja elegir. Crea solo los vuelos que faltan, no borra reservas y no reescribe un vuelo que ya existe. El candado de PostgreSQL evita que dos procesos llenen la misma ventana a la vez. El ciclo se repite cada hora. `FLIGHT_WINDOW_ENABLED=false` lo apaga, y las pruebas de Jest lo dejan apagado.

El primer arranque agregó 4.992 vuelos. El siguiente no agregó ninguno. Quedaron 5.824 vuelos, de hoy al 12 de marzo de 2027. Ese día, BOG–MDE mostró NV2100 a las 06:40 y NV2101 a las 16:20, ambos a `$189.000`. El 13 de marzo no devolvió ofertas. NV2100 del 12 de diciembre siguió `SCHEDULED` y NV2101 siguió `DELAYED`. El asiento 3C siguió `BOOKED`.

`corepack pnpm test` quedó en 3 pruebas aprobadas.

`backend/.env` no tiene llaves de Wompi, así que el cobro real del sandbox sigue pendiente.

## Corte 19 — acceso del dashboard

Fecha: 2026-12-12.

`GET /api/v1/admin/flights` y el cambio de estado piden `Authorization: Bearer`. `POST /api/v1/admin/session` compara el usuario y la contraseña de `ADMIN_USER` y `ADMIN_PASSWORD` y devuelve un token firmado con `ADMIN_SESSION_SECRET`, válido 8 horas. Sin esas tres variables el API responde 503. La sala `admin` de Socket.IO solo acepta el mismo token. El evento sigue llevando el identificador del vuelo, no el recaudo.

En el navegador, `/admin` mostró el formulario. Una contraseña distinta dejó «Usuario o contraseña incorrectos.» Con el usuario de demostración `skynova` apareció la ocupación del 12 de diciembre: 64 vuelos, recaudo `$2.268.000` y el botón Salir.

`corepack pnpm test` quedó en 4 pruebas aprobadas.

`backend/.env` sigue sin llaves de Wompi.

## Corte 20 — actividad del dashboard

Fecha: 2026-12-12.

El desarrollador dejó el cobro en el simulador. Wompi sigue detrás de `PAYMENT_PROVIDER=wompi` y no se intentó un cobro de sandbox.

Después del commit, el publicador de eventos guarda en `audit_logs` el bloqueo, la liberación, el vencimiento, la venta y el cambio de estado. El registro lleva el vuelo, el asiento y el estado. No guarda el código de la reserva. `GET /api/v1/admin/activity` responde 401 sin sesión y, con el token, devuelve los últimos registros. `activity.recorded` sale solo a la sala `admin`.

En el navegador, `/admin` mostró la sección Actividad. Al bloquear el 10A de NV2100 apareció «Asiento bloqueado» sin recargar. Al liberarlo apareció «Asiento liberado». La lista no mostró un código de reserva.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba del dashboard bloquea un asiento libre, espera la fila `seat.held` y luego la fila `seat.released`.

## Corte 21 — gráficas del dashboard

Fecha: 2026-12-12.

`GET /api/v1/admin/charts?date=` pide la misma sesión que el resto de `/admin` y lee PostgreSQL. Devuelve la ocupación de cada vuelo del día, el recaudo de los 14 días que terminan en esa fecha, la distribución de estados de vuelo, los destinos con más asientos vendidos y las reservas que tienen un vuelo ese día, agrupadas por estado. El recaudo cuenta una vez cada reserva `CONFIRMED` con un pago `APPROVED`. `/admin` dibuja esas cinco series con Recharts. Al cambiar la fecha, o al llegar `dashboard.updated` o `flight.status_changed`, la pantalla vuelve a pedir las gráficas.

En el navegador, el 12 de diciembre mostró 64 vuelos, 63 programados y 1 retrasado, Bogotá como destino con más asientos vendidos, y el recaudo del día en `$1.890.000`. Al pasar al 13 de diciembre, el eje de ventas terminó en ese día y las reservas de esa fecha bajaron a 1 confirmada.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba del dashboard pide las gráficas sin sesión y recibe 401. Con la sesión, la ocupación tiene un punto por vuelo y las ventas cubren 14 días.

## Corte 22 — detalle del vuelo

Fecha: 2026-12-12.

`GET /api/v1/admin/flights/:id` pide la sesión y devuelve el vuelo, los 108 asientos, los bloqueos activos con su vencimiento y la actividad de ese vuelo. La respuesta no lleva el identificador del bloqueo ni el dueño. `/admin/flights/:id` dibuja el mapa y cuenta el tiempo restante. Un cambio de asiento vuelve a leer PostgreSQL.

En el navegador, «Ver vuelo» abrió NV2100: 41 libres, 67 vendidos y 62% de ocupación. El asiento 3C se ve vendido. Al bloquear el 3B, el mapa lo pintó en naranja y la lista mostró «3B · Tiempo restante 8:00» sin recargar. Al liberarlo, la lista volvió a «No hay bloqueos activos.»

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba del dashboard pide el detalle sin sesión y recibe 401. Con la sesión, el vuelo bloqueado aparece entre los bloqueos activos y el cuerpo no contiene `holdId`.

## Corte 23 — restablecer un vuelo

Fecha: 2026-12-12.

`POST /api/v1/admin/flights/:id/status` acepta `SCHEDULED`. Sale de `DELAYED`, `CANCELLED` o `SOLD_OUT` y deja la llegada en la salida más la duración de la ruta. No mueve asientos ni reservas. Si ya está programado, responde las métricas y no publica otro evento. `flight.status_changed` sigue saliendo después de la escritura.

En el navegador, NV2100 pasó de `06:40–07:35 · Programado` a `06:40–08:15 · Retrasado`. La búsqueda pública lo mostró `DELAYED`. Restablecer lo devolvió a `06:40–07:35 · Programado` y la búsqueda volvió a `SCHEDULED`. El asiento 3C siguió vendido.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba retrasa un vuelo programado, lo restablece a la llegada anterior y comprueba que los asientos vendidos no cambian.

## Corte 24 — duración de los bloqueos nuevos

Fecha: 2026-12-12.

`GET /api/v1/admin/settings` y `PUT /api/v1/admin/settings/hold-duration` piden la sesión. La duración se guarda en `system_settings` como `SEAT_HOLD_SECONDS`, entre 60 y 1.800 segundos. Un bloqueo nuevo usa ese valor. Uno que ya existe conserva `heldUntil`. La semilla no pisa una duración ya guardada. El mapa público incluye `holdSeconds` y el texto del bloqueo usa esos minutos.

En el navegador, el formulario mostró 8 minutos. Al guardar 2, el mapa de NV2100 respondió `holdSeconds: 120` y el 3B apareció con «Tiempo restante 1:50». Volver a guardar 480 no movió ese vencimiento. El asiento se liberó y la duración quedó en 8 minutos.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba rechaza 30 segundos, acepta 120, comprueba el vencimiento del bloqueo nuevo y verifica que cambiar la duración no altera ese vencimiento.

## Corte 25 — reservas y pagos del dashboard

Fecha: 2026-12-12.

`GET /api/v1/admin/bookings?date=` y `GET /api/v1/admin/payments?date=` piden la sesión. Las reservas son las que tienen un vuelo que sale ese día en Bogotá. Los pagos son los creados ese día. Un `status` válido filtra la lista; uno desconocido responde 400. El código de 6 caracteres sale solo si la reserva está `CONFIRMED`. La respuesta no lleva el dueño, el bloqueo ni la clave de idempotencia. `/admin/bookings` y `/admin/payments` muestran esas listas, con filtro de estado, y vuelven a leer PostgreSQL cuando llega `dashboard.updated`.

En el navegador, `/admin` mostró los enlaces Reservas y Pagos. El 12 de diciembre, Reservas incluyó `58M5BV` con NV2100 y el asiento 3C a `$189.000`, y `5XWDE8` con NV2100 6A y CJ2110 1A a `$378.000`. Una reserva vencida mostró «Código oculto». El filtro Confirmada dejó fuera esa reserva vencida. Pagos mostró el cobro aprobado de `58M5BV` a las 00:13, proveedor `mock`. El filtro Rechazado dejó solo el pago rechazado de `3VMBVW`.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba pide las dos listas sin sesión y recibe 401. Con la sesión, un estado inválido responde 400, la lista del día incluye `58M5BV` y el cuerpo no contiene `ownerToken`, `holdId` ni `idempotencyKey`.

## Corte 26 — salud de la base

Fecha: 2026-12-12.

`GET /api/v1/health` sigue diciendo que el proceso está vivo. `GET /api/v1/health/ready` ejecuta `SELECT 1` en PostgreSQL. Si la base responde, el cuerpo trae `status: ok` y `database: up`. Si no responde, la API contesta 503 con `database: down`. El cuerpo no incluye la URL de conexión. El healthcheck de Compose pasa a pedir `/health/ready`.

Medido el 2026-12-12: `/api/v1/health` respondió 200 y `status: ok`. `/api/v1/health/ready`, directo en el puerto 3000 y a través del proxy de Vite, respondió 200 con `database: up`. El navegador mostró ese mismo JSON.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba del bloqueo pide las dos rutas y comprueba que la de listo responde `database: up` sin la cadena de conexión.

## Corte 27 — respuestas de error

Fecha: 2026-12-12.

Un filtro global deja el mismo cuerpo en cualquier error HTTP: `statusCode`, `error`, `message`, `path` y `timestamp`. Un 500 que no es `HttpException` responde «Internal server error» y el log no publica la URL de PostgreSQL. Si la base no responde en `/health/ready`, el 503 añade `database: down`. Las respuestas correctas no cambian de forma.

En el navegador, una búsqueda con el mismo origen y destino respondió 400, `Bad Request` y `Invalid flight search`. Una ruta inexistente respondió 404. BOG–MDE del 12 de diciembre siguió mostrando NV2100 a las 06:40 y NV2101 retrasado a las 16:20, ambos a `$189.000`.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba del bloqueo comprueba el 404 y el 400 de origen igual a destino, y que el cuerpo no trae `stack` ni la cadena de conexión.

## Corte 28 — Helmet

Fecha: 2026-12-12.

El API usa Helmet. Las respuestas llevan `X-Content-Type-Options: nosniff` y `X-Frame-Options: SAMEORIGIN`, y ya no incluyen `X-Powered-By`. La política de contenido queda apagada porque el API no sirve el HTML de la tienda. `Cross-Origin-Resource-Policy` queda en `cross-origin` para que el navegador pueda leer el JSON cuando el origen de la tienda es otro puerto. CORS sigue limitado a `CORS_ORIGIN`.

En el navegador, BOG–MDE del 12 de diciembre mostró NV2100 y NV2101. El mapa de NV2100 cargó los asientos y mostró «En vivo». El bloqueo sigue en 8 minutos.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba de salud comprueba `nosniff`, `SAMEORIGIN` y la ausencia de `X-Powered-By`.

## Corte 29 — límite de solicitudes

Fecha: 2026-12-12.

Cada dirección IP puede hacer 600 solicitudes HTTP en 60 segundos. `POST /api/v1/admin/session` tiene su propio tope de 8 en la misma ventana. `/api/v1/health` y `/api/v1/health/ready` no entran en el conteo, para que el healthcheck de Compose no reciba 429. Un 429 responde `Too Many Requests` en `error` y en `message`. El conteo usa la dirección del socket. No se lee `X-Forwarded-For`. Detrás del proxy de Vite o de nginx, los navegadores locales comparten un solo cupo. El almacenamiento es en memoria y vale para un proceso. Los eventos de Socket.IO no pasan por este límite. Las solicitudes HTTP de sondeo de Socket.IO sí cuentan en el cupo de 600. El tope queda por encima de las 100 solicitudes de la carrera de bloqueo.

En el navegador, `/admin` mostró «Demasiados intentos. Espera un momento.» al enviar el formulario mientras el cupo de inicio de sesión ya estaba agotado. Esa prueba deja el inicio de sesión de esta máquina limitado durante un minuto. BOG–MDE del 12 de diciembre siguió mostrando NV2100 y NV2101. El mapa de NV2100 cargó y mostró «En vivo». `/api/v1/health`, `/api/v1/health/ready` y la búsqueda respondieron 200.

`corepack pnpm test` quedó en 4 pruebas aprobadas. Al final de la prueba del dashboard, varios inicios con contraseña incorrecta terminan en 429 con el sobre de error, y `/health` sigue en 200.

## Corte 30 — identificador de correlación

Fecha: 2026-12-12.

Cada respuesta HTTP lleva `x-correlation-id`. Si la solicitud trae un valor de 8 a 128 caracteres entre letras, números, punto, guion y guion bajo, ese valor se reutiliza. Si falta o no cumple, el API genera un UUID. El cuerpo de éxito no cambia. El sobre de error incluye el mismo `correlationId` que la cabecera. Un fallo 500 escribe ese identificador en el log, sin la URL de PostgreSQL. CORS expone la cabecera para el origen de la tienda.

Medido el 2026-12-12: `/api/v1/health` respondió 200 con un UUID en `x-correlation-id` y sin `correlationId` en el JSON. Con `x-correlation-id: demo-trace-01`, la respuesta devolvió ese mismo valor. Con `bad id`, el API generó otro UUID. Una ruta inexistente respondió 404 y el cuerpo trajo el mismo `correlationId` que la cabecera. El proxy de Vite también devolvió la cabecera. Con `Origin: http://localhost:5173`, la respuesta incluyó `Access-Control-Expose-Headers: x-correlation-id`.

En el navegador, BOG–MDE del 12 de diciembre mostró NV2100 y NV2101. El mapa de NV2100 cargó y mostró «En vivo».

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba de salud comprueba el UUID generado, el valor reutilizado, el valor inválido reemplazado y que el 404 lleva el mismo identificador. El 429 del dashboard también lleva ese identificador.

## Corte 31 — documentación del API

Fecha: 2026-12-12.

`/api/docs` sirve Swagger UI y `/api/docs-json` sirve el documento OpenAPI 3.0.3. El documento lista las rutas de `/api/v1`: salud, vuelos, bloqueos, reservas, pagos, asistente y dashboard. Las rutas del dashboard piden el token Bearer. El sobre de error aparece como esquema `ApiError`. El proxy de Vite y el de nginx reenvían `/api/`, así que la misma página abre en el puerto de la tienda.

Medido el 2026-12-12: `/api/docs` respondió 200 con el título `SkyNova API`. `/api/docs-json` respondió 200, OpenAPI 3.0.3, con `/api/v1/flights` y `/api/v1/admin/session`. El CSS de Swagger respondió 200. El proxy de Vite también respondió 200 en las dos rutas.

En el navegador, `http://localhost:5173/api/docs` mostró Health, Flights, Bookings, Payments, Assistant y Admin. Al ejecutar `GET /api/v1/health` desde la página, la respuesta fue 200 con `status: ok`. Después, BOG–MDE del 12 de diciembre siguió mostrando NV2100 y NV2101.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba de salud pide `/api/docs` y `/api/docs-json`, y comprueba el título, OpenAPI, las rutas de salud, vuelos e inicio de sesión, y la cabecera de correlación.

## Corte 32 — logs con Pino

Fecha: 2026-12-12.

El API escribe logs en JSON con Pino. Cada solicitud, salvo salud y la documentación, deja una línea con método, ruta, código, tiempo y `correlationId`. `authorization`, `cookie`, `x-skynova-owner` y `x-event-checksum` salen como `[redacted]`. El cuerpo de la solicitud no se registra. `LOG_LEVEL` cambia el nivel; si falta o no es un nivel de Pino, el valor es `info`. Los logs de Nest, incluidos el arranque, el mapa en vivo y los workers, pasan por el mismo logger.

`corepack pnpm test` quedó en 4 pruebas aprobadas. La prueba de salud pide una búsqueda inválida con `x-correlation-id: demo-trace-log`, un dueño y un token. La línea JSON trae ese identificador, `GET`, `/api/v1/flights` y 400. El dueño y el token no aparecen. Una llamada a `/health` con `health-trace-log` no deja esa línea.

En el navegador, BOG–MDE del 12 de diciembre mostró NV2100 y NV2101. El mapa de NV2100 cargó y mostró «En vivo». El proceso del puerto 3000 se reinició a las 17:07 con el logger compilado.

## Corte 33 — documentación del API

Fecha: 2026-12-12.

`docs/api.md` describe las rutas bajo `/api/v1`, las cabeceras, el sobre de error, la búsqueda, el bloqueo, la reserva, el pago, el asistente, el dashboard y los eventos de Socket.IO. El README enlaza ese archivo.

Medido el 2026-12-12 contra el proceso local: `/api/docs` respondió HTML y `/api/docs-json` listó 27 rutas. `GET /api/v1/health` respondió `status: ok`. `GET /api/v1/health/ready` respondió `database: up`. BOG–MDE del 12 de diciembre devolvió NV2100 programado con 40 asientos libres y NV2101 retrasado con 54. El mapa de NV2100 trajo 108 asientos y `holdSeconds` 480. Origen y destino iguales respondieron 400. Una ruta inexistente respondió 404. El dashboard sin sesión respondió 401 con `Admin session required`. `GET /api/v1/payments/config` respondió `provider: mock`. `GET /api/v1/assistant` respondió `enabled: true`, porque el archivo local tiene `AI_ENABLED=true`.

Este corte no cambió el API. Las pruebas de integración y el flujo E2E no se volvieron a correr.

## Corte 34 — prueba del dashboard después de la última salida

Fecha: 2026-12-12.

CI falló en `admin.integration.test.ts` con `No flight`. La semilla omite una salida que ya pasó. El último horario del día es 16:20 en la zona del aeropuerto. Una corrida de CI después de esa hora, sobre una base nueva, deja el día de hoy sin vuelos. La prueba pedía la lista de hoy y encontraba un arreglo vacío.

La prueba ahora toma el primer día, desde hoy en Bogotá, que tiene vuelos. `58M5BV` se exige en la lista solo si ese vuelo sale el día elegido.

`corepack pnpm typecheck`, `lint` y `test` terminaron bien. Quedaron 4 pruebas aprobadas. El flujo E2E no se volvió a correr.

## Corte 35 — documentación de despliegue

Fecha: 2026-12-12.

`docs/deployment.md` describe el desarrollo local, Compose, las variables, el healthcheck y CI. El README enlaza ese archivo.

Medido el 2026-12-12, sin reconstruir los contenedores: la tienda en el puerto 8080 respondió HTML, la búsqueda BOG–MDE devolvió NV2100 y NV2101, y `/api/v1/health` respondió `status: ok`. Esas imágenes son de las 02:54 UTC. `/api/v1/health/ready` y `/api/docs` respondieron 404, y la salud todavía traía `X-Powered-By`. El archivo actual de Compose ya pide la ruta de listo. Este corte no corrió `docker compose up --build`.

Las pruebas de integración y el flujo E2E no se volvieron a correr.

## Corte 36 — roadmap

Fecha: 2026-12-12.

`docs/roadmap.md` separa lo ya entregado, el cierre de la prueba y lo que queda después del MVP. El README enlaza ese archivo.

Este corte no cambió el API ni la tienda. Las pruebas de integración y el flujo E2E no se volvieron a correr.

## Corte 37 — ADR de Nova AI

Fecha: 2026-12-12.

`docs/adr/007-nova-ai.md` deja por escrito que el asistente se apaga con `AI_ENABLED`, lee la frase contra los aeropuertos de PostgreSQL y busca con el mismo caso de uso de vuelos. No hay un modelo externo y el precio sale de `flight_fares`.

Medido el 2026-12-12 contra el proceso local, con `AI_ENABLED=true` en el archivo local: `GET /api/v1/assistant` respondió `enabled: true`. «Quiero ir de Bogotá a Medellín el 12 de diciembre» se entendió como BOG → MDE y devolvió NV2100 y NV2101 a `$189000`. «hola» respondió 400 con `Trip not understood`. El flag local no se cambió.

Este corte no cambió el API ni la tienda. Las pruebas de integración y el flujo E2E no se volvieron a correr.

## Corte 38 — pruebas unitarias

Fecha: 2026-12-12.

Jest ahora cubre la lectura de la frase del asistente, la duración del bloqueo, el calendario de Bogotá, la referencia de pago, la sesión del dashboard, el borrador de actividad y el identificador de correlación. Esas pruebas no levantan Nest ni PostgreSQL. `corepack pnpm test` las corre junto con las de integración.

`corepack pnpm typecheck`, `lint` y `test` terminaron bien. Quedaron 10 suites y 20 pruebas aprobadas: 16 unitarias y 4 de integración. El flujo E2E no se volvió a correr.

## Corte 39 — E2E con dos navegadores

Fecha: 2026-12-12.

`tests/e2e/seat-race.spec.ts` abre NV2101 en dos contextos. El primero bloquea un asiento libre. El segundo, ya en «En vivo», ve ese asiento deshabilitado. Al liberarlo, el segundo lo vuelve a ver habilitado. El flujo de reserva ahora abre el vuelo de la oferta elegida y espera el mapa. Playwright corre un worker, porque las dos pruebas comparten el inventario.

`corepack pnpm test:e2e` quedó en 2 pruebas aprobadas. `corepack pnpm typecheck` y `lint` terminaron bien. Las pruebas de Jest no se volvieron a correr.

## Corte 40 — comando de concurrencia

Fecha: 2026-12-12.

`corepack pnpm test:concurrency` corre la carrera de cien dueños contra un asiento libre. El script elige un vuelo que todavía no sale, cuenta el bloqueo por su identificador y libera el asiento al terminar.

La primera corrida encontró el API reiniciándose y falló con conexión rechazada. La siguiente, con el API otra vez en el puerto 3000, dejó el asiento 1D con 1 respuesta 201, 99 respuestas 409, 0 respuestas 500 y 1 bloqueo, en 120 ms. La liberación respondió 200 y el asiento volvió a `AVAILABLE`.

`corepack pnpm typecheck` y `lint` terminaron bien. Jest y Playwright no se volvieron a correr.

## Corte 41 — matriz de cumplimiento

Fecha: 2026-12-12.

`docs/compliance.md` compara el enunciado con el repositorio. Las cuatro historias obligatorias quedan listas. Las filas parciales dejan el filtro de llegada y equipaje, el asiento vencido hasta que corre el worker, las secciones comerciales de la home, el simulador con solo aprobado o rechazado, las pruebas que no se escribieron y las preguntas de sustentación. Compose todavía no se había reconstruido en ese corte.

Este corte no cambió el código y no volvió a correr las pruebas.

## Corte 42 — imágenes de Compose

Fecha: 2026-12-12.

`docker compose up --build` reconstruyó la API y la tienda. PostgreSQL siguió en el mismo volumen. La API quedó `healthy` con el chequeo de `/api/v1/health/ready`.

Medido en el puerto 8080: la búsqueda BOG–MDE mostró NV2100 programado con 39 asientos libres y NV2101 retrasado con 54. El mapa de NV2100 mostró «En vivo». `/health` trajo `nosniff` y `SAMEORIGIN`, sin `X-Powered-By`. `/health/ready` respondió `database: up`. `/api/docs` abrió Swagger y `/api/docs-json` listó 27 rutas. `/asistente` dijo que el asistente está apagado. El puerto 3000 y el 5173 siguieron respondiendo.

Este corte no cambió el código y no volvió a correr las pruebas.

## Corte 43 — cabecera blanca

Fecha: 2026-12-12.

El logo pasó a una franja blanca, arriba de la navegación de productos. El rojo quedó en la banda del buscador y en el botón Buscar. El pie también pasó a blanco, con el logo en rojo. El idioma activo queda en rojo con letra blanca.

En el navegador, la home y la búsqueda BOG–MDE del 12 de diciembre mostraron la cabecera blanca y la banda roja debajo. El cambio a inglés actualizó los textos. En el ancho del teléfono, el menú abrió Mis reservas, el asistente y el dashboard. NV2100 siguió programado y NV2101 retrasado.

## Corte 44 — tarjeta del buscador

Fecha: 2026-12-12.

La tarjeta blanca del buscador quedó dentro de la banda roja, en la home y en `/buscar`. Arriba van los radios de ida y regreso, solo ida y multidestino, con Económica a la derecha. La fila de campos lleva origen, intercambio, destino, fechas, pasajeros y el botón circular Buscar. Económica es una etiqueta fija.

En el navegador, el autocompletado de BOG y MDE abrió el calendario y el selector de pasajeros. La búsqueda del 12 de diciembre mostró NV2100 programado con 39 asientos y NV2101 retrasado con 54. Ida y regreso muestra salida y regreso. El cambio a inglés actualizó la tarjeta y se volvió a español. En el ancho del teléfono los campos se apilan y Buscar ocupa el ancho de la tarjeta.

`corepack pnpm --filter @skynova/frontend lint` y `typecheck` terminaron bien.

## Corte 45 — carruseles de tarifas

Fecha: 2026-12-12.

La home muestra dos carruseles. El primero lista la tarifa adulta más baja que sale desde Medellín. El segundo lista el próximo vuelo con asientos libres que sale desde Bogotá. El precio sale de `flight_fares`. Cada tarjeta abre la búsqueda de ese origen, destino y fecha. Se agregaron las rutas Medellín–San Andrés, Medellín–Panamá y Medellín–Barranquilla.

## Siguiente

Escribir las preguntas de sustentación. La estimación de horas de `docs/ia.md` sigue a cargo del desarrollador.
