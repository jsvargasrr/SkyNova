# ADR-004 Bloqueo condicional del asiento

## Contexto

Cien viajeros pueden pedir el mismo asiento al mismo tiempo. Solo uno puede quedárselo. Un `SELECT` y luego un `UPDATE` dejaría una ventana en la que dos solicitudes ven el asiento libre.

## Decisión

El bloqueo corre en una transacción corta. El `UPDATE` solo cambia la fila si `status = AVAILABLE` y el vuelo está en `SCHEDULED` o `DELAYED`. Si ninguna fila cambia, la respuesta es HTTP 409.

El bloqueo dura 480 segundos. Varios asientos del mismo viajero comparten un `seat_holds` y la misma hora de vencimiento. El mismo dueño, si repite un bloqueo vigente, recibe ese bloqueo y no publica otro `seat.held`.

El worker de vencimiento toma como máximo 20 bloqueos con `FOR UPDATE SKIP LOCKED` y suelta solo las filas cuyo `held_until` coincide con el `expires_at` leído. Un bloqueo ligado a una reserva no se vence en ese worker. La transacción no queda abierta durante el pago.

El detalle y la medición están en `docs/concurrency.md`. El 2026-12-11, cien solicitudes contra el asiento 3D dejaron 1 respuesta 201, 99 respuestas 409 y 0 respuestas 500.

## Alternativas

- Bloqueo pesimista de toda la tabla de asientos: serializa vuelos que no compiten.
- Cola por asiento en memoria: no sobrevive a un reinicio y no es la fuente de verdad.
- Confiar en el botón deshabilitado del navegador: dos pestañas pueden pulsar a la vez.

## Consecuencias

- El segundo viajero recibe 409 y el mapa, al releer, muestra el asiento bloqueado.
- Un rechazo de pago deja los asientos en `HELD` mientras la reserva sigue pendiente. El vencimiento no los libera porque la reserva ya está ligada al bloqueo.
- La confirmación vuelve a exigir que esos asientos sigan `HELD` y sean de ese bloqueo. Si el conteo no coincide, la transacción se revierte.
