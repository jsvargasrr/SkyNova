# Matriz de cumplimiento

Esta matriz compara el enunciado de la prueba con lo que hay en el repositorio. Cada fila dice el estado y la evidencia. No se anota un resultado de prueba que no se haya corrido.

Estados:

- **Lista.** El criterio está en el código y tiene una medición o una prueba documentada.
- **Parcial.** Hay una parte hecha y otra queda fuera o sin medir.
- **Decisión.** El enunciado pedía otra forma y el repositorio deja la decisión por escrito.
- **Pendiente.** Todavía no está.

Fecha de esta lectura: 2026-12-12. Las mediciones citadas salen de `specs/acceptance-criteria.md`, `docs/testing.md` y `docs/concurrency.md`.

## Historias obligatorias

| Historia | Criterio | Estado | Evidencia |
| --- | --- | --- | --- |
| HU01 | Buscar por aeropuerto o ciudad, con autocompletado | Lista | El widget filtra `places/{es,en,pt}.json` desde tres letras. BOG–MDE del 12 de diciembre devolvió NV2100 y NV2101. |
| HU01 | Validar fechas y mostrar tarifa, horario y asientos | Lista | La búsqueda lee PostgreSQL. El precio sale de `flight_fares`. El calendario llega a 90 días. |
| HU01 | Filtrar y ordenar resultados | Parcial | Hay precio, aerolínea, mañana o tarde, duración y escalas. El orden es recomendado, más económico o directos. El tablero no filtra por hora de llegada ni por equipaje, y no ordena por duración. |
| HU01 | Ver cancelación, retraso o agotado sin recargar | Lista | `/buscar` entra a la sala `catalog` y vuelve a pedir los vuelos cuando llega `flight.status_changed`. Medido el 2026-12-11: NV2101 pasó a Retrasado y NV2100 a Cancelado en dos pestañas abiertas. |
| HU02 | Mapa de la aeronave y bloqueo de 8 minutos | Lista | El mapa muestra filas A–F, pasillo y salidas de emergencia. `SEAT_HOLD_SECONDS` vale 480. El contador usa `expiresAt` del servidor. |
| HU02 | Avisar a otros usuarios y evitar la doble reserva | Lista | El `UPDATE` condicional deja un solo ganador. El segundo navegador vio el asiento de NV2101 deshabilitado. La carrera del 2026-12-12 dejó 1 respuesta 201 y 99 respuestas 409. |
| HU02 | Liberar a mano o por vencimiento, y recuperar el bloqueo | Parcial | El dueño libera con «Liberar asientos». El worker suelta el bloqueo vencido cada 5 segundos. El dueño vive en `sessionStorage` y el mapa marca `heldByYou`. Un asiento vencido sigue `HELD` hasta que corre el worker: el `UPDATE` solo gana si el estado es `AVAILABLE`. |
| HU03 | Pasajeros, contacto, resumen y pago simulado | Lista | `/reservar` pide nombre, documento, fecha de nacimiento, correo y teléfono. El simulador acepta aprobado o rechazado. El total lo calcula el servidor. |
| HU03 | Código, boleto y asiento `BOOKED` | Lista | El código de 6 caracteres aparece solo con `CONFIRMED`. La tarjeta muestra QR y descarga el PDF. Medido: `58M5BV`, asiento 3C, tiquete `NV304DBB30799C`. |
| HU03 | Idempotencia y aviso en tiempo real | Lista | La misma clave de pago devuelve la reserva confirmada. `seat.booked` sale después del commit. `booking.confirmed` queda interno, porque el payload lleva el código. |
| HU04 | Libres, bloqueados, vendidos, ocupación, reservas e ingresos | Lista | `/admin` lee esas cifras de PostgreSQL. Medido el 2026-12-11: al bloquear el 16B, la fila pasó a 52 libres y 1 bloqueado sin recargar. |
| HU04 | Actualizar por vuelo ante bloqueo, liberación, vencimiento y compra | Lista | `dashboard.updated` lleva solo el identificador del vuelo. La pantalla vuelve a leer las métricas. |

## Producto y diseño

| Pedido | Estado | Evidencia |
| --- | --- | --- |
| Identidad propia y paleta | Decisión | La paleta vigente es la de Davivienda: `#B70412`, `#E1111C` y `#FF3A44`. Los tokens están en `specs/design.md`. |
| Header con Mis reservas, Nova AI y dashboard | Lista | El header enlaza `/reservas`, `/asistente` y `/admin`. |
| Otros productos en la navegación | Lista | Hoteles, paquetes, carros, actividades, traslados, asistencias y cruceros abren `/proximamente/:product`. |
| Solo ida, ida y vuelta, multidestino próximamente | Lista | El widget ofrece solo ida e ida y vuelta. Multidestino está visible y deshabilitado. |
| Cabina | Decisión | El inventario es solo económica. La tienda no muestra un selector vacío. |
| Secciones comerciales de la home | Parcial | La home tiene el buscador y tres beneficios. No hay carrusel de destinos, ofertas leídas del inventario ni búsquedas recientes. |
| Tarjeta de vuelo | Lista | La tarjeta muestra aerolínea, número, horas, duración, ruta, escalas, equipaje, asientos, precio y estado. |
| Checkout por pasos | Parcial | El flujo cubre vuelo, asientos, pasajeros, contacto, resumen, pago y confirmación. No hay un paso aparte de tarifa. |
| Consulta posterior de la reserva | Lista | `/reservas` exige código y correo de una reserva `CONFIRMED`. Otro correo responde 404. |

## Inventario, datos y reglas

| Pedido | Estado | Evidencia |
| --- | --- | --- |
| PostgreSQL como fuente de verdad | Lista | El modelo está en `backend/prisma/schema.prisma` y el diagrama en `docs/database.md`. |
| Tablas del enunciado | Lista | Están aeropuertos, aerolíneas, aeronaves, asientos de la aeronave, rutas, vuelos, asientos del vuelo, tarifas, reservas, tramos, pasajeros, bloqueos, pagos, tiquetes, reglas, ajustes y auditoría. |
| Semilla de los 12 aeropuertos | Lista | ADZ, BAQ, BOG, CLO, CTG, CUN, MDE, MIA, MTR, PTY, PUJ y SMR. |
| Ventana de 90 días y proceso programado | Lista | La semilla local cubre 14 días. El worker extiende hasta `FLIGHT_WINDOW_DAYS`. Medido: BOG–MDE del 12 de marzo de 2027 devolvió NV2100 y NV2101. |
| Reglas en PostgreSQL | Parcial | `passenger_rules` y `system_settings` están sembradas. El bloqueo lee `SEAT_HOLD_SECONDS` al crear el bloqueo. Los topes de pasajeros del widget salen de `defaultSettings` en `shared`. |
| Tarifas por tipo de pasajero | Lista | El checkout copia `flight_fares` según adulto, niño o bebé y guarda `appliedFareCop`. |
| Concurrencia en PostgreSQL | Lista | El bloqueo es un `UPDATE` condicional. El worker usa `FOR UPDATE SKIP LOCKED`. El detalle está en `docs/concurrency.md`. |
| Outbox transaccional | Pendiente | Los eventos salen después del commit, en el mismo proceso. El paso a un outbox no está escrito. |

## Tiempo real

| Pedido | Estado | Evidencia |
| --- | --- | --- |
| REST para comandos y Socket.IO para avisos | Lista | El mapa entra a `flight:{flightId}`. La búsqueda entra a `catalog`. El dashboard entra a `admin` con el token. |
| Contrato de evento | Lista | `shared` define `eventId`, `eventType`, `occurredAt`, `aggregateId`, `version` y `payload`. El cable público del asiento lleva `flightId`, `seatNumber`, `status` y `version`. |
| Eventos mínimos | Parcial | Se publican `flight.status_changed`, `seat.held`, `seat.released`, `seat.expired`, `seat.booked` y `dashboard.updated`. `flight.availability_changed` está en el contrato y no se emite. `booking.confirmed` no sale al cliente. |
| Salas | Decisión | Las salas son `flight:{flightId}`, `catalog` y `admin`. No hay sala `booking:{bookingId}` ni sala `dashboard`. |
| Reconexión y relectura | Lista | Al conectar, el mapa vuelve a pedir los asientos. La búsqueda vuelve a pedir los vuelos cuando cambia el estado. |
| Redis | Decisión | Un solo proceso alcanza para la prueba. El adaptador queda documentado para después. |

## Pagos, asistente y administración

| Pedido | Estado | Evidencia |
| --- | --- | --- |
| `PaymentGateway` y `PAYMENT_PROVIDER=mock` | Lista | El simulador aprueba o rechaza. El proyecto corre sin llaves externas. |
| Resultados del simulador | Parcial | El checkout ofrece aprobado y rechazado. No hay fondos insuficientes, timeout ni pago pendiente en el simulador. |
| Wompi sandbox | Lista, apagado | El adaptador existe. Sin llaves de prueba, confirmar con tarjeta responde 503. La demo sigue en `mock`. |
| Nova AI con OpenAI | Decisión | `AI_ENABLED` por defecto es apagado. Encendido, `interpretTrip` lee la frase y busca en PostgreSQL. No hay llamada a un modelo externo. La decisión está en `docs/adr/007-nova-ai.md`. |
| Acceso del dashboard | Lista | `/admin` pide `ADMIN_USER` y `ADMIN_PASSWORD`. Sin sesión, las lecturas responden 401. |
| Gráficas, detalle, actividad y operaciones | Lista | Recharts dibuja las cinco series. `/admin/flights/:id` muestra el mapa y el tiempo restante. Se puede retrasar, cancelar, restablecer, cambiar la duración de bloqueos nuevos y listar reservas y pagos. |
| Rutas `/admin/flights` y `/admin/settings` | Parcial | El detalle abre desde «Ver vuelo». La duración se cambia en una tarjeta de `/admin`. No hay índice `/admin/flights` ni página `/admin/settings`. |
| Totales del tablero | Parcial | El tablero suma vuelos, bloqueados, vendidos y recaudo, y cada fila muestra libres, bloqueados, vendidos y ocupación. Los estados del día y las reservas por estado están en las gráficas. |

## Seguridad, pruebas y entrega

| Pedido | Estado | Evidencia |
| --- | --- | --- |
| Helmet, CORS, límite, correlación, Pino y sobre de error | Lista | Las mediciones están en `specs/acceptance-criteria.md`. El sobre usa `error` en lugar de `code`. |
| `GET /health`, `/health/ready` y `/api/docs` | Lista | Las tres rutas existen en el proceso local del puerto 3000. |
| Pruebas unitarias | Parcial | `corepack pnpm test` corrió 16 pruebas unitarias el 2026-12-12. Cubren la frase, la duración, la zona, el pago, la sesión, la actividad y la correlación. No hay una prueba unitaria aparte del cálculo de tarifa ni de la edad del pasajero. |
| Pruebas de integración | Parcial | Las 4 pruebas de integración cubren bloqueo, checkout, ventana y dashboard. No hay una prueba de integración dedicada al vencimiento del worker. |
| E2E | Parcial | Playwright cubre la reserva y el mismo asiento en dos navegadores. No hay un flujo E2E del dashboard. Playwright no corre en CI. |
| `pnpm test:concurrency` | Lista | Medido el 2026-12-12 sobre el asiento 1D de NV2100 del 13 de diciembre: 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, en 120 ms. |
| Otras carreras del enunciado | Pendiente | No hay prueba ejecutada de confirmación contra vencimiento, de dos pagos simultáneos ni de reinicio del backend. |
| Docker Compose | Parcial | `docker compose up --build` está documentado. Las imágenes medidas el 2026-12-12 se crearon a las 02:54 UTC y todavía no traen `/health/ready` ni `/api/docs`. |
| Scripts de la raíz | Parcial | Están `dev`, `build`, `lint`, `format`, `typecheck`, `test`, `test:e2e`, `test:concurrency` y los comandos de base. `pnpm test` corre unitarias e integración juntas. No hay `test:integration`. |
| CI | Parcial | El workflow instala con el lockfile, genera Prisma, corre typecheck, lint y build, migra, siembra y ejecuta `pnpm test`. No corre la carrera ni construye las imágenes. Este corte no volvió a leer el resultado en GitHub. |
| Railway | Pendiente | No hay URL desplegada. `docs/deployment.md` describe el arranque local y Compose. |
| Stack del frontend | Parcial | Están React, Vite, TypeScript, Tailwind, Lucide, React Router, Socket.IO Client, Recharts y Playwright. El estado del checkout vive en la página. No están shadcn/ui, TanStack Query, Zustand, React Hook Form, Zod, date-fns ni Sonner. |

## Documentación

| Documento | Estado | Evidencia |
| --- | --- | --- |
| `README.md` | Parcial | Describe producto, stack, arquitectura, arranque, pruebas y enlaces. Las variables están en `docs/deployment.md`. No hay URL desplegada. |
| `docs/architecture.md` | Parcial | Deja la decisión, el diagrama de componentes, la concurrencia, Socket.IO, el checkout y la seguridad. No incluye diagramas de secuencia ni de estados. |
| `docs/ia.md` | Parcial | Registra herramienta, prompts y casos. La estimación de horas sigue a cargo del desarrollador. |
| `docs/database.md`, `concurrency.md`, `api.md`, `testing.md`, `deployment.md`, `roadmap.md` | Lista | Los seis archivos están en el repositorio. |
| ADR-001 a ADR-007 | Lista | Cada uno tiene contexto, decisión, alternativas y consecuencias. |
| `docs/presentation.md` | Parcial | Hay un guion de 30 minutos y una demo. Faltan las 25 preguntas con respuesta. |
| Specs y `AGENTS.md` | Lista | Están `product`, `requirements`, `design`, `tasks`, `acceptance-criteria` y `progress`. |

## Cierre

Las cuatro historias obligatorias están listas, con los matices de filtro, vencimiento y totales que marcan las filas parciales.

Para cerrar la entrega quedan:

- Reconstruir las imágenes de Compose y volver a medir `/health/ready` y `/api/docs` en el puerto 8080.
- La estimación de horas del desarrollador en `docs/ia.md`.
- Las preguntas de sustentación, si se quieren las 25 del enunciado.

Quedan fuera a propósito multidestino, varias cabinas, el cobro real de Wompi y los otros productos.
