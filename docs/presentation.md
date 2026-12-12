# Sustentación

Guion de 30 minutos. Los números salen de las mediciones de `specs/progress.md`.

## 0–4 min. Qué se entrega

SkyNova busca vuelos de solo ida o ida y vuelta, bloquea el asiento 8 minutos, confirma con pago simulado y muestra la ocupación en `/admin`. La tienda abre en español. El destino de Medellín con vuelos es José María Córdova (`MDE`).

## 4–10 min. Arquitectura

Un monolito modular NestJS, un proceso y PostgreSQL. REST para los comandos. Socket.IO para avisar. Hexagonal solo en inventario, reservas y pagos. `shared` exporta contratos, no modelos de Prisma.

Por qué no microservicios: el asiento exige una transacción local. Varios servicios agregarían red antes de tener una reserva correcta.

## 10–16 min. Concurrencia

El bloqueo es un `UPDATE` condicional sobre `status = AVAILABLE`. Si no cambia ninguna fila, HTTP 409. Cien dueños contra el asiento 3D: 1 respuesta 201, 99 respuestas 409, 0 respuestas 500, en 125 ms. El worker vence el bloqueo con `FOR UPDATE SKIP LOCKED`. Un bloqueo ligado a una reserva no lo suelta ese worker.

## 16–21 min. Tiempo real

El mapa entra a `flight:{flightId}`. `seat.held`, `seat.released`, `seat.expired` y `seat.booked` salen después del commit, sin el identificador del bloqueo. El cliente vuelve a leer PostgreSQL. `flight.status_changed` avisa a `catalog` y `admin`. `dashboard.updated` lleva solo el identificador del vuelo.

## 21–26 min. Reserva y pago

El servidor copia la tarifa de `flight_fares`. El cliente no envía el total. El código de 6 caracteres aparece solo con `CONFIRMED`. El cobro corre fuera de la transacción. El pago por defecto es `mock`. Wompi queda detrás de `PAYMENT_PROVIDER=wompi` y, sin llaves de sandbox, confirmar responde 503. La reserva confirmada muestra el QR y descarga el PDF.

## 26–30 min. Demo y límites

1. Buscar BOG–MDE el 12 de diciembre. Filtrar Tarde: queda NV2101.
2. Bloquear un asiento libre y abrir el mismo mapa en otra pestaña.
3. Pagar y mostrar código, QR y PDF.
4. En `/admin`, entrar con el usuario de demostración, ver la ocupación, las gráficas, la duración de los bloqueos nuevos, las reservas y los pagos. Abrir un vuelo, retrasarlo y restablecerlo.

Quedan fuera multidestino, varias cabinas y el cobro real de Wompi. El simulador es el pago de la demo. Nova AI está en `/asistente` y el valor por defecto es apagado. `/reservas` muestra una reserva confirmada cuando el código y el correo coinciden. La semilla deja 14 días y el API mantiene después la ventana de 90 días.
