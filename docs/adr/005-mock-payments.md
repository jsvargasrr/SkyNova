# ADR-005 Pago simulado detrás de un puerto

## Contexto

La historia de confirmación pide un pago y un código de reserva. El checkout no debe quedar atado a un proveedor concreto, y la tienda tiene que funcionar sin credenciales externas.

## Decisión

`PaymentGateway` es el puerto. `PAYMENT_PROVIDER=mock` usa `MockPaymentGateway`. `PAYMENT_PROVIDER=wompi` usa `WompiPaymentGateway` contra el sandbox, y solo si existen llaves `pub_test_`, `prv_test_` y `test_integrity_`. Sin esas llaves el cobro responde 503. El cuerpo de `POST /api/v1/bookings/:id/confirm` trae `idempotencyKey`. En el simulador también trae `outcome`. En Wompi trae la tarjeta y la aceptación de los contratos; el resultado lo decide el sandbox. El cobro usa el total que el servidor copió de `flight_fares`. La tarjeta no se guarda. La reserva confirmada incluye el código QR y `GET /api/v1/bookings/:id/ticket.pdf`.

El cobro se espera fuera de la transacción. Después, una transacción corta bloquea la reserva. Si ya está `CONFIRMED`, o si esa clave de idempotencia ya existe, se devuelve la misma vista y no se publican otra vez `seat.booked` ni `booking.confirmed`.

Un `APPROVED` pasa los asientos de `HELD` a `BOOKED`, emite el tiquete y recién entonces muestra el código de 6 caracteres. Un `DECLINED` guarda el pago rechazado y deja la reserva en `PENDING_PAYMENT`.

## Alternativas

- Llamar a Wompi con llaves de producción: el adaptador solo acepta prefijos de sandbox.
- Cobrar dentro de la transacción: mantiene filas bloqueadas mientras espera al proveedor.
- Dejar que el cliente envíe el total: el precio dejaría de salir del inventario.

## Consecuencias

- Cambiar el simulador por Wompi es otra implementación del mismo puerto. El caso de uso de confirmación no cambia de forma.
- La clave de idempotencia evita un segundo cobro lógico cuando el viajero reintenta.
- El código se genera al crear la reserva y la API lo oculta mientras el pago no está aprobado.
