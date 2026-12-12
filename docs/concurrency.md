# Concurrencia del bloqueo

Un asiento se bloquea con un `UPDATE` condicional dentro de una transacción corta. La condición es `status = AVAILABLE` y el vuelo en `SCHEDULED` o `DELAYED`. Si ninguna fila cambia, la respuesta es HTTP 409. Dos solicitudes sobre el mismo asiento no pueden ganar las dos: la segunda espera el commit y vuelve a evaluar la condición.

El bloqueo dura `seatHoldSeconds` (480). Varios asientos del mismo viajero comparten un `seat_holds` y la misma hora de vencimiento. Repetir el bloqueo con el mismo dueño devuelve el bloqueo vigente y no publica otro `seat.held`.

La liberación del dueño y el vencimiento también corren en una transacción corta. El worker lee como máximo 20 bloqueos vencidos con `FOR UPDATE SKIP LOCKED` y suelta solo las filas cuyo `held_until` coincide con el `expires_at` que leyó. Si esa hora cambió, no las toca. Un bloqueo ligado a una reserva no se vence aquí.

Los eventos `seat.held`, `seat.released` y `seat.expired` se publican después del commit. Socket.IO los emite a la sala del vuelo, sin el identificador del bloqueo, y cada mapa abierto vuelve a leer el asiento.

Cien solicitudes distintas contra el mismo asiento dejan un solo bloqueo. La repetición está en `backend/scripts/hold-race.ts`:

```bash
corepack pnpm test:concurrency
```

El comando necesita el API en el puerto 3000. El 2026-12-11, sobre el 3D del vuelo `6d38e507-a38d-43e5-8812-4f4ac9c576c6`, el resultado fue 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, 1 fila `HELD` y 1 bloqueo, en 125 ms. El 2026-12-12, sobre el asiento 1D, el resultado fue 1 respuesta 201, 99 respuestas 409, 0 respuestas 500 y 1 bloqueo, en 120 ms. En los dos casos el script liberó el asiento.
