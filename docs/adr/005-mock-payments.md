# ADR-005 Pago simulado detrás de un puerto

## Contexto

La historia de confirmación pide un pago y un código de reserva. Wompi, el código QR y el PDF quedan fuera del primer entregable. Aun así, el checkout no debe quedar atado a un proveedor concreto.

## Decisión

`PaymentGateway` es el puerto. La implementación actual es `MockPaymentGateway`, con proveedor `mock`. El cuerpo de `POST /api/v1/bookings/:id/confirm` trae `idempotencyKey` y `outcome` (`APPROVED` o `DECLINED`). El cobro usa el total que el servidor copió de `flight_fares`.

El cobro se espera fuera de la transacción. Después, una transacción corta bloquea la reserva. Si ya está `CONFIRMED`, o si esa clave de idempotencia ya existe, se devuelve la misma vista y no se publican otra vez `seat.booked` ni `booking.confirmed`.

Un `APPROVED` pasa los asientos de `HELD` a `BOOKED`, emite el tiquete y recién entonces muestra el código de 6 caracteres. Un `DECLINED` guarda el pago rechazado y deja la reserva en `PENDING_PAYMENT`.

## Alternativas

- Wompi en este corte: suma credenciales, webhooks y un sandbox antes de cerrar la reserva.
- Cobrar dentro de la transacción: mantiene filas bloqueadas mientras espera al proveedor.
- Dejar que el cliente envíe el total: el precio dejaría de salir del inventario.

## Consecuencias

- Cambiar el simulador por Wompi es otra implementación del mismo puerto. El caso de uso de confirmación no cambia de forma.
- La clave de idempotencia evita un segundo cobro lógico cuando el viajero reintenta.
- El código se genera al crear la reserva y la API lo oculta mientras el pago no está aprobado.
