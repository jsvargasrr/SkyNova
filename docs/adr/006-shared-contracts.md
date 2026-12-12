# ADR-006 Contratos en `shared`

## Contexto

La tienda y la API tienen que hablar el mismo idioma: estados, ofertas, bloqueos, reservas, métricas y el sobre del evento. Si el frontend importa el modelo de Prisma, un cambio de columna se vuelve un cambio de pantalla.

## Decisión

`@skynova/shared` exporta enums, contratos y el catálogo de países. Los contratos viven en `shared/src/contracts`: vuelos, bloqueos, reservas, dashboard y eventos. El backend valida la entrada con Zod y responde con esas formas. El frontend las consume. Prisma queda dentro del backend.

El sobre del evento es `{ eventId, eventType, occurredAt, aggregateId, version, payload }`. Los nombres de evento son los de `RealtimeEventType`, entre ellos `flight.status_changed`, `seat.held` y `dashboard.updated`.

Los JSON de ciudades y aeropuertos no pasan por el barril de `shared` hacia la aplicación en marcha. La tienda los pide como archivo. El catálogo de 248 países sí se exporta, porque el checkout valida país y teléfono con él.

## Alternativas

- Duplicar los tipos en frontend y backend: se desalinean en el primer cambio.
- Exponer el cliente de Prisma al navegador: mezcla persistencia y contrato público.
- Un esquema OpenAPI generado como única fuente: útil después, y hoy el paquete compartido ya cierra el monorepo.

## Consecuencias

- Un campo nuevo del contrato se agrega en `shared` y se recompila antes de tipar el backend.
- La respuesta del mapa puede incluir `holdId` solo para el dueño. El evento de socket usa `SeatChangedPayload`, sin ese identificador.
- El total de la reserva no forma parte de `CreateBookingRequest`. El servidor lo calcula.
