# Concurrencia del bloqueo

Un asiento se bloquea con un `UPDATE` condicional dentro de una transacción corta. La condición es `status = AVAILABLE` y el vuelo en `SCHEDULED` o `DELAYED`. Si ninguna fila cambia, la respuesta es HTTP 409. Dos solicitudes sobre el mismo asiento no pueden ganar las dos: la segunda espera el commit y vuelve a evaluar la condición.

El bloqueo dura `seatHoldSeconds` (480). Varios asientos del mismo viajero comparten un `seat_holds` y la misma hora de vencimiento. Repetir el bloqueo con el mismo dueño devuelve el bloqueo vigente y no publica otro `seat.held`.

La liberación del dueño y el vencimiento también corren en una transacción corta. El worker lee como máximo 20 bloqueos vencidos con `FOR UPDATE SKIP LOCKED` y suelta solo las filas cuyo `held_until` coincide con el `expires_at` que leyó. Si esa hora cambió, no las toca. Un bloqueo ligado a una reserva no se vence aquí.

Los eventos `seat.held`, `seat.released` y `seat.expired` se publican después del commit. Socket.IO los emite a la sala del vuelo, sin el identificador del bloqueo, y cada mapa abierto vuelve a leer el asiento.
