# Tareas

## P0

- [x] TASK-001 Crear el monorepo, el shell visual y las specs de fundación.
- [x] TASK-002 Modelo Prisma, migración e índices.
- [x] TASK-003 Semilla de aeropuertos, aerolíneas y ventana de vuelos.
- [x] TASK-003B Catálogos IATA en JSON e i18n es/en/pt de la tienda.
- [ ] TASK-004 Búsqueda de solo ida.
- [ ] TASK-005 Home conectada a la búsqueda y tarjetas de vuelo.
- [ ] TASK-006 Bloqueo atómico de asientos y liberación.
- [ ] TASK-007 Socket.IO y mapa de asientos.
- [ ] TASK-008 Prueba de concurrencia de 100 contra 1.
- [ ] TASK-009 Checkout, pago simulado y boleto.
- [ ] TASK-010 Dashboard de ocupación.
- [ ] TASK-011 Docker Compose de la aplicación, CI y documentación de entrega.

## P1

- [ ] TASK-101 Filtros y orden de resultados.
- [ ] TASK-102 Retraso y cancelación de un vuelo desde el admin.
- [ ] TASK-103 ADRs de PostgreSQL, Socket.IO, concurrencia, pagos y contratos.

## P2

- [ ] TASK-201 Nova AI detrás de `AI_ENABLED`.
- [ ] TASK-202 Ida y vuelta.
- [ ] TASK-203 Wompi sandbox, QR y PDF.

## Dependencias

TASK-002 bloquea la búsqueda, el bloqueo y el dashboard. TASK-006 bloquea el checkout. TASK-004 puede avanzar en paralelo con el pulido visual, pero las tarjetas leen el API, no un JSON fijo.
