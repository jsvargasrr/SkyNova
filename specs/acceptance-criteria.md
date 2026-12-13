# Criterios de aceptación

## Cáscara visual

- La tienda abre en español, con la paleta de Davivienda y tipografía Poppins. El logo va en una cabecera blanca y el rojo queda en la banda del buscador.
- Vuelos es el único producto que muestra el widget.
- Los otros productos explican que llegan después.
- `/reservas` muestra una reserva confirmada solo si el código y el correo coinciden.
- Con `AI_ENABLED` apagado, `/asistente` dice que el asistente no está activo.
- Se puede intercambiar origen y destino.
- Buscar no inventa vuelos ni precios.

## Historias

HU01, HU02, HU03 y HU04 están cerradas.

## Filtros

El tablero filtra por escala, horario y aerolínea, y ordena por recomendados, precio o directos. Medido el 2026-12-12 sobre BOG–MDE del 12 de diciembre: Tarde dejó solo NV2101, Mañana dejó solo NV2100, 1 escala dejó la lista vacía y Limpiar devolvió los dos vuelos.

## Estado del vuelo

`POST /api/v1/admin/flights/:id/status` retrasa o cancela. El retraso suma 40 minutos a la llegada y solo sale de `SCHEDULED`. La cancelación deja el vuelo sin reserva nueva. `flight.status_changed` sale después de la escritura, con el identificador y el estado. Medido el 2026-12-11 sobre BOG–MDE del 12 de diciembre, en dos pestañas abiertas: NV2101 pasó a Retrasado y la llegada de 17:15 a 17:55, con Seleccionar activo. NV2100 pasó a Cancelado y el botón quedó en «No se puede reservar». Un segundo retraso no sumó otros 40 minutos. Retrasar el vuelo cancelado respondió 409. Bloquear un asiento de ese vuelo respondió 409. El filtro Tarde dejó solo NV2101.

## Ocupación

`/admin` lee `GET /api/v1/admin/flights` y `GET /api/v1/admin/flights/:id/metrics` desde PostgreSQL. `dashboard.updated` llega después del commit y la pantalla vuelve a leer ese vuelo. Medido el 2026-12-11 sobre el 12 de diciembre: 64 vuelos, NV2100 con 55 vendidos, 2 reservas y `$378.000`. Al bloquear el 16B, la fila pasó a 52 libres y 1 bloqueado sin recargar; al liberarlo volvió a 53 y 0.

## Confirmación

El servidor copia la tarifa de `flight_fares`. El código de 6 caracteres aparece solo con la reserva `CONFIRMED`. Medido el 2026-12-11: el asiento 13A pasó de un rechazo simulado a `BOOKED` con el código `GXUVTZ` y un tiquete; en el navegador, el 16A de NV2100 quedó confirmado con el código `E243SL` y el total `$189.000`.

## Concurrencia

100 solicitudes distintas contra el mismo asiento: 1 bloqueo, 99 respuestas 409, 0 respuestas 500, 0 filas duplicadas. Medido el 2026-12-11 sobre el asiento 3D: 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, 1 fila y 1 bloqueo.

## Nova AI

`AI_ENABLED` por defecto es `false`. Apagado, `/asistente` no busca y el POST responde 503. Encendido, la frase se resuelve contra los aeropuertos de PostgreSQL y las ofertas salen de la misma búsqueda. Medido el 2026-12-11: «Quiero ir de Bogotá a Medellín el 12 de diciembre» devolvió NV2100 y NV2101 a `$189.000`. El flag local se dejó otra vez en `false`.

## Boleto

La reserva confirmada muestra el código QR y descarga un PDF. Medido el 2026-12-11 sobre NV2100, asiento 3C: código `58M5BV`, total `$189.000`, PDF con el código y el tiquete `NV304DBB30799C`. Sin llaves de Wompi, `PAYMENT_PROVIDER=wompi` deja `ready: false` y confirmar con tarjeta responde 503. El proveedor local vuelve a `mock`.

## Ventana

El calendario llega hasta 90 días después de hoy. El API mantiene vuelos hasta esa fecha y no reescribe los que ya existen. Medido el 2026-12-12: BOG–MDE del 12 de marzo de 2027 mostró NV2100 y NV2101 a `$189.000`. El 13 de marzo no devolvió ofertas. NV2101 del 12 de diciembre siguió retrasado.

## Dashboard

`/admin` no muestra ocupación hasta iniciar sesión. Una contraseña distinta muestra el aviso de acceso incorrecto. Con el usuario de demostración se ve el día en Bogotá. Medido el 2026-12-12: 64 vuelos y recaudo `$2.268.000`.

La sección Actividad lista la hora en Bogotá, el vuelo, el asiento y el tipo. Medido el 2026-12-12: bloquear el 10A de NV2100 agregó «Asiento bloqueado» sin recargar, y liberarlo agregó «Asiento liberado». La lista no mostró un código de reserva.

Las gráficas de `/admin` salen de `GET /api/v1/admin/charts`. Medido el 2026-12-12: el día mostró ocupación por vuelo, ventas de 14 días, 63 vuelos programados y 1 retrasado, Bogotá como destino con más asientos vendidos, y reservas confirmadas y vencidas. Al elegir el 13 de diciembre, el eje de ventas terminó en ese día.

`/admin/flights/:id` muestra el vuelo, el mapa, los bloqueos con tiempo restante y la actividad de ese vuelo. Medido el 2026-12-12 sobre NV2100: 41 libres, 67 vendidos y 62% de ocupación. El 3C se ve vendido. El 3B pasó a bloqueado con «Tiempo restante 8:00» y, al liberarlo, la lista quedó vacía.

Restablecer devuelve un vuelo a `SCHEDULED` y a la llegada de la ruta. Medido el 2026-12-12 sobre NV2100: el retraso lo dejó en `06:40–08:15` y la búsqueda pública en `DELAYED`. Restablecer lo devolvió a `06:40–07:35` y a `SCHEDULED`. El 3C siguió vendido.

La duración de los bloqueos nuevos se cambia en `/admin`. Medido el 2026-12-12: guardar 2 minutos dejó `holdSeconds` en 120 y el 3B de NV2100 mostró «Tiempo restante 1:50». Volver a 8 minutos no alargó ese bloqueo.

`/admin/bookings` y `/admin/payments` listan el día elegido. Medido el 2026-12-12: Reservas mostró `58M5BV` con NV2100 y el asiento 3C, y `5XWDE8` con los dos tramos. Una reserva vencida mostró «Código oculto». Pagos mostró el cobro aprobado de `58M5BV`. El filtro Rechazado dejó solo el pago rechazado de `3VMBVW`.

`GET /api/v1/health/ready` comprueba PostgreSQL. Medido el 2026-12-12: la ruta respondió 200 con `database: up`, en el puerto 3000 y a través del proxy de la tienda. El cuerpo no trajo la URL de conexión.

Los errores HTTP comparten el mismo cuerpo. Medido el 2026-12-12: origen y destino iguales respondieron 400 con `Invalid flight search`. Una ruta inexistente respondió 404. La búsqueda BOG–MDE siguió mostrando NV2100 y NV2101.

Helmet deja `nosniff` y `SAMEORIGIN` en las respuestas del API. Medido el 2026-12-12: el mapa de NV2100 cargó y mostró «En vivo».

El API limita las solicitudes por IP. Medido el 2026-12-12: el noveno inicio de sesión con contraseña incorrecta respondió 429 con `Too Many Requests`. `/admin` mostró «Demasiados intentos. Espera un momento.» La búsqueda BOG–MDE y el mapa de NV2100 siguieron funcionando. `/health` y `/health/ready` respondieron 200.

Cada respuesta HTTP lleva `x-correlation-id`. Medido el 2026-12-12: `/health` devolvió un UUID, `demo-trace-01` se reutilizó y `bad id` se reemplazó. El 404 trajo el mismo `correlationId` que la cabecera. La búsqueda BOG–MDE y el mapa de NV2100 siguieron funcionando.

`/api/docs` publica la documentación del API. Medido el 2026-12-12: la página mostró las secciones Health, Flights, Bookings, Payments, Assistant y Admin. Ejecutar `GET /api/v1/health` respondió 200 con `status: ok`. La búsqueda BOG–MDE siguió mostrando NV2100 y NV2101.

Los logs del API salen en JSON. Medido el 2026-12-12: la prueba de integración encontró la línea de una búsqueda inválida con `demo-trace-log`, sin el dueño ni el token. La búsqueda BOG–MDE y el mapa de NV2100 siguieron funcionando.

`docs/api.md` describe el contrato HTTP. Medido el 2026-12-12: `/api/docs-json` listó 27 rutas, la búsqueda BOG–MDE devolvió NV2100 y NV2101, el mapa de NV2100 trajo 108 asientos, y el dashboard sin sesión respondió 401.

`docs/deployment.md` describe el arranque local y Compose. Medido el 2026-12-12, después de reconstruir: http://localhost:8080 mostró NV2100 y NV2101, el mapa de NV2100 mostró «En vivo», `/health/ready` respondió `database: up` y `/api/docs` abrió Swagger.

`docs/roadmap.md` separa lo entregado, el cierre de la prueba y lo que queda después del MVP.

`docs/adr/007-nova-ai.md` deja la decisión del asistente. Medido el 2026-12-12, con el flag local encendido: la frase de Bogotá a Medellín devolvió NV2100 y NV2101 a `$189000`. Una frase incompleta respondió 400.

## Pruebas

`corepack pnpm test` tiene que pasar con la base sembrada. Medido el 2026-12-12, después de las pruebas unitarias: 10 suites y 20 pruebas aprobadas, 16 unitarias y 4 de integración. Este corte no las volvió a correr.

`corepack pnpm test:e2e` cubre la reserva y el mismo asiento en dos navegadores. Medido el 2026-12-12: 2 pruebas aprobadas. El segundo navegador vio el asiento de NV2101 deshabilitado después del bloqueo y habilitado después de liberarlo. El detalle está en `docs/testing.md`.

`corepack pnpm test:concurrency` corre la carrera de cien dueños. Medido el 2026-12-12 sobre el asiento 1D: 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, 1 bloqueo, en 120 ms. El asiento volvió a `AVAILABLE`.

`docs/compliance.md` compara el enunciado con el repositorio. Las historias HU01 a HU04 quedan listas. Las filas parciales dejan por escrito el filtro de llegada y equipaje, el asiento vencido hasta que corre el worker y la estimación de horas.
