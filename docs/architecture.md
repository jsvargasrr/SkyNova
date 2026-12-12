# Arquitectura

Estado: la búsqueda, el bloqueo de asientos y el mapa en vivo ya están en inventario. El checkout todavía no existe.

## Decisión

SkyNova es un monolito modular. Un solo despliegue de NestJS, con límites por dominio, sobre PostgreSQL. La tienda React consume REST y Socket.IO.

Se eligió esta forma porque la prueba exige concurrencia correcta y una sustentación de 30 minutos. Varios servicios agregarían red y consistencia eventual antes de tener una reserva que funcione.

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

Socket.IO comparte el proceso de Nest. Al abrir el mapa, el cliente entra a la sala `flight:{flightId}`. Después del commit, `seat.held`, `seat.released` y `seat.expired` se emiten a esa sala sin el identificador del bloqueo. El mapa vuelve a leer PostgreSQL. No hay adaptador de Redis.

## Alternativa descartada

Microservicios desde el día uno. El límite de inventario ya queda en un módulo, así que se puede extraer después sin reescribir la tienda.
