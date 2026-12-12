# Arquitectura

Estado: decisión de fundación. El inventario, los sockets y el checkout todavía no existen.

## Decisión

SkyNova es un monolito modular. Un solo despliegue de NestJS, con límites por dominio, sobre PostgreSQL. La tienda React consume REST y, más adelante, Socket.IO.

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

El mecanismo todavía no está implementado. La regla ya quedó: un `UPDATE` condicional dentro de una transacción corta, respuesta 409 si no se afecta ninguna fila, y un worker que libera solo el bloqueo vencido que leyó. El detalle se escribe en `docs/concurrency.md` cuando el código exista.

## Alternativa descartada

Microservicios desde el día uno. El límite de inventario ya queda en un módulo, así que se puede extraer después sin reescribir la tienda.
