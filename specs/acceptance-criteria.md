# Criterios de aceptación

## Cáscara visual

- La tienda abre en español, con la paleta de Davivienda y tipografía Poppins.
- Vuelos es el único producto que muestra el widget.
- Los otros productos, Mis reservas, el asistente y el dashboard explican que llegan después.
- Se puede intercambiar origen y destino.
- Buscar no inventa vuelos ni precios.

## Historias, todavía abiertas

- HU01: resultados reales, filtros y un cambio de estado visible en dos pestañas.
- HU03: pago simulado, código de 6 caracteres y asiento `BOOKED`.
- HU04: métricas leídas de PostgreSQL y actualizadas con cada evento.

## Concurrencia

100 solicitudes distintas contra el mismo asiento: 1 bloqueo, 99 respuestas 409, 0 respuestas 500, 0 filas duplicadas. Medido el 2026-12-11 sobre el asiento 3D: 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, 1 fila y 1 bloqueo.
