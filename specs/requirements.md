# Requisitos

Prioridad P0: obligatorio para la prueba. P1: diferenciador. P2: evolución.

| ID   | Historia                 | Prioridad | Módulo             | Endpoint previsto                           | Evento                                       | Prueba                     | Estado        |
| ---- | ------------------------ | --------- | ------------------ | ------------------------------------------- | -------------------------------------------- | -------------------------- | ------------- |
| HU01 | Búsqueda de vuelos       | P0        | Flights            | `GET /api/v1/flights`                       | `flight.status_changed`                      | Integración + E2E          | Lista         |
| HU02 | Bloqueo de asiento       | P0        | Inventory          | `POST /api/v1/flights/:id/seats/:seat/hold` | `seat.held`, `seat.released`, `seat.expired` | Integración + concurrencia | Lista         |
| HU03 | Confirmación             | P0        | Bookings, Payments | `POST /api/v1/bookings/:id/confirm`         | `seat.booked`, `booking.confirmed`           | Integración + E2E          | Lista         |
| HU04 | Dashboard                | P0        | Dashboard          | `GET /api/v1/admin/flights/:id/metrics`     | `dashboard.updated`                          | Integración                | Lista         |
| NAV  | Otros productos visibles | P1        | Frontend           | —                                           | —                                            | —                          | Cáscara lista |
| AI   | Nova AI                  | P2        | Ai                 | `POST /api/v1/assistant/search`             | —                                            | Integración + E2E          | Lista, apagado |
| PAY  | Wompi, QR y PDF          | P2        | Payments           | `POST /api/v1/bookings/:id/confirm`         | —                                            | Integración + E2E          | Lista          |
| LOOK | Consulta de reserva      | P1        | Bookings           | `GET /api/v1/bookings/lookup`               | —                                            | Integración                | Lista          |
| WIN  | Ventana de 90 días       | P1        | Inventory          | —                                           | —                                            | Integración                | Lista          |
| ADM  | Acceso del dashboard     | P1        | Dashboard          | `POST /api/v1/admin/session`                | —                                            | Integración                | Lista          |
| ACT  | Actividad del dashboard  | P1        | Dashboard          | `GET /api/v1/admin/activity`                | `activity.recorded`                          | Integración                | Lista          |
| CHT  | Gráficas del dashboard   | P1        | Dashboard          | `GET /api/v1/admin/charts`                  | `dashboard.updated`                          | Integración                | Lista          |
| DET  | Detalle del vuelo        | P1        | Dashboard          | `GET /api/v1/admin/flights/:id`             | `seat.held`                                  | Integración                | Lista          |
| RST  | Restablecer un vuelo     | P1        | Dashboard          | `POST /api/v1/admin/flights/:id/status`     | `flight.status_changed`                      | Integración                | Lista          |
| HLD  | Duración de bloqueos     | P1        | Dashboard          | `PUT /api/v1/admin/settings/hold-duration`  | —                                            | Integración                | Lista          |
| LST  | Reservas y pagos         | P1        | Dashboard          | `GET /api/v1/admin/bookings`                | `dashboard.updated`                          | Integración                | Lista          |
| RDY  | Salud de la base         | P1        | Health             | `GET /api/v1/health/ready`                  | —                                            | Integración                | Lista          |
| ERR  | Sobre de error           | P1        | HTTP               | —                                           | —                                            | Integración                | Lista          |
| SEC  | Helmet                   | P1        | HTTP               | —                                           | —                                            | Integración                | Lista          |
| LIM  | Límite de solicitudes    | P1        | HTTP               | `POST /api/v1/admin/session`                | —                                            | Integración                | Lista          |
| CID  | Identificador de correlación | P1    | HTTP               | —                                           | —                                            | Integración                | Lista          |
| DOC  | Documentación del API    | P1        | HTTP               | `GET /api/docs`                             | —                                            | Integración                | Lista          |
| LOG  | Logs con Pino            | P1        | HTTP               | —                                           | —                                            | Integración                | Lista          |
| API  | Documentación escrita del API | P1   | Docs               | —                                           | —                                            | Lectura de rutas           | Lista          |
| DEP  | Documentación de despliegue | P1     | Docs               | —                                           | —                                            | Compose en ejecución       | Lista          |
| MAP  | Roadmap                     | P1        | Docs               | —                                           | —                                            | Lectura de specs           | Lista          |
| ADR  | ADR de Nova AI              | P1        | Docs               | `POST /api/v1/assistant/search`             | —                                            | Lectura del asistente      | Lista          |
| UNI  | Pruebas unitarias           | P1        | Tests              | —                                           | —                                            | Jest                       | Lista          |
| E2E2 | E2E con dos navegadores     | P1        | Tests              | —                                           | `seat.held`, `seat.released`                 | Playwright                 | Lista          |
| RAC  | Comando de concurrencia     | P1        | Tests              | `POST /api/v1/flights/:id/seats/:seat/hold` | `seat.held`                                  | `test:concurrency`         | Lista          |
| CMP  | Matriz de cumplimiento      | P1        | Docs               | —                                           | —                                            | Lectura del enunciado      | Lista          |
| IMG  | Imágenes de Compose         | P1        | Entrega            | `GET /api/v1/health/ready`                  | —                                            | Compose reconstruido       | Lista          |

## Reglas ya fijadas

- Al menos un adulto. Máximo 9 pasajeros con asiento. Un bebé por adulto.
- Origen distinto del destino. Ida y vuelta usa el mismo bloqueo para los dos vuelos. Multidestino sigue fuera.
- El precio de la reserva se copia al confirmar. El cliente no envía el total como fuente de verdad.
- País y teléfono salen del catálogo de 248 países en `shared`.

## Inconsistencias resueltas

- El enunciado largo deja ida y vuelta para cuando la lógica esté lista. Ya está: la búsqueda pide el regreso, el viajero elige los dos vuelos y el total suma las dos tarifas. Multidestino sigue en próximamente.
- El selector de cabina espera inventario compatible. El MVP publica una sola cabina económica y no muestra un selector vacío.
- Montos en COP enteros, sin decimales.
