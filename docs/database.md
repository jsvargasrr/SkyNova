# Base de datos

PostgreSQL es la fuente de verdad. Los montos van en pesos colombianos enteros. Las horas de salida y llegada se guardan en UTC.

## Catálogos

El autocompletado no sale de una tabla. Vive en JSON, generado desde el catálogo público que usa `viajes`:

- Ciudades y aeropuertos: `https://d1ev8sxo1dhx3m.cloudfront.net/autocompletes/exito/airportscities-{es|en|pt}.js`
- Aerolíneas de referencia: `https://d1ev8sxo1dhx3m.cloudfront.net/autocompletes/exito/airlines-{es|en|pt}.js`

Esos archivos llegan como un `var external_file_... = [...]`. SkyNova guarda el resultado en `shared/src/data/places` y `shared/src/data/airlines`. El archivo de aerolíneas en portugués viene con nombres vacíos en el origen, por eso ese JSON queda más corto.

La operación de vuelos usa solo 12 aeropuertos, con nombre, ciudad, país y zona horaria propios. Las aerolíneas que venden son simuladas: Nova Air, Caribe Jet y Andes Link.

## Modelo

```mermaid
erDiagram
  airports ||--o{ routes : origin
  airports ||--o{ routes : destination
  airlines ||--o{ flights : operates
  aircrafts ||--o{ aircraft_seats : layout
  aircrafts ||--o{ flights : assigned
  routes ||--o{ flights : schedules
  flights ||--o{ flight_seats : inventory
  flights ||--o{ flight_fares : prices
  seat_holds ||--o{ flight_seats : blocks
  seat_holds ||--o| bookings : checkout
  bookings ||--o{ passengers : includes
  bookings ||--o{ payments : attempts
  bookings ||--o{ tickets : issues
```

Un asiento existe una sola vez por vuelo (`flight_id`, `seat_number`). El estado `AVAILABLE`, `HELD` o `BOOKED` vive en esa fila. El bloqueo escribe `seat_holds` y deja el asiento en `HELD`. El checkout escribe `bookings`, `passengers` y `payments`; la confirmación pasa el asiento a `BOOKED` y escribe `tickets`. La semilla solo deja inventario.

## Ventana

La semilla local genera 14 días desde hoy en `America/Bogota`. `pnpm db:generate-flights` extiende la ventana, con tope de 90 días, sin borrar reservas ni duplicar un mismo número de vuelo y hora de salida.

Algunos vuelos quedan retrasados, cancelados o agotados a propósito, con una regla fija, para que el dashboard tenga estados distintos.
