# ADR-003 Socket.IO después del commit

## Contexto

Dos pestañas tienen que ver un asiento bloqueado, un vuelo retrasado o la ocupación del día sin recargar. El aviso no puede adelantarse a la escritura: si el commit falla, la otra pestaña no debe creer que el asiento cambió.

## Decisión

REST hace el comando. Socket.IO avisa, en el mismo proceso de Nest. El evento se publica después del commit.

Salas:

- `flight:{flightId}` para el mapa. Recibe `seat.held`, `seat.released`, `seat.expired` y `seat.booked` con `{ flightId, seatNumber, status, version }`.
- `admin` para el dashboard. Recibe `dashboard.updated` con `{ flightId }`, y `flight.status_changed` con `{ flightId, status }`.
- `catalog` para la búsqueda abierta. Recibe `flight.status_changed` con el mismo payload.

El cliente, al recibir el aviso, vuelve a pedir el mapa, las métricas o la búsqueda. `booking.confirmed` se registra en el log y no se emite: el código de reserva no viaja por el socket.

No hay adaptador de Redis. Un solo proceso alcanza para esta prueba.

## Alternativas

- Polling: más simple y más lento para el mapa.
- Server-Sent Events: alcanza para avisar, y el mapa ya necesita un canal por vuelo.
- Redis o Kafka: útiles si hubiera varios procesos. Hoy agregarían operación antes de tener la reserva.

## Consecuencias

- Una segunda instancia de la API no vería las salas de la primera. El adaptador de Redis queda para después.
- El payload público del asiento no lleva el identificador del bloqueo. Ese dato solo lo ve el dueño, en la respuesta REST del mapa.
- Si el socket se cae, la siguiente lectura REST sigue mostrando el estado de PostgreSQL.
