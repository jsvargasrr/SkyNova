# Criterios de aceptación

## Cáscara visual

- La tienda abre en español, con la paleta de Davivienda y tipografía Poppins.
- Vuelos es el único producto que muestra el widget.
- Los otros productos, Mis reservas y el asistente explican que llegan después.
- Se puede intercambiar origen y destino.
- Buscar no inventa vuelos ni precios.

## Historias, todavía abiertas

- HU01: resultados reales, filtros y un cambio de estado visible en dos pestañas.

## Ocupación

`/admin` lee `GET /api/v1/admin/flights` y `GET /api/v1/admin/flights/:id/metrics` desde PostgreSQL. `dashboard.updated` llega después del commit y la pantalla vuelve a leer ese vuelo. Medido el 2026-12-11 sobre el 12 de diciembre: 64 vuelos, NV2100 con 55 vendidos, 2 reservas y `$378.000`. Al bloquear el 16B, la fila pasó a 52 libres y 1 bloqueado sin recargar; al liberarlo volvió a 53 y 0.

## Confirmación

El servidor copia la tarifa de `flight_fares`. El código de 6 caracteres aparece solo con la reserva `CONFIRMED`. Medido el 2026-12-11: el asiento 13A pasó de un rechazo simulado a `BOOKED` con el código `GXUVTZ` y un tiquete; en el navegador, el 16A de NV2100 quedó confirmado con el código `E243SL` y el total `$189.000`.

## Concurrencia

100 solicitudes distintas contra el mismo asiento: 1 bloqueo, 99 respuestas 409, 0 respuestas 500, 0 filas duplicadas. Medido el 2026-12-11 sobre el asiento 3D: 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, 1 fila y 1 bloqueo.
