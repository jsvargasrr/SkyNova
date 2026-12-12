# Tareas

## P0

- [x] TASK-001 Crear el monorepo, el shell visual y las specs de fundación.
- [x] TASK-002 Modelo Prisma, migración e índices.
- [x] TASK-003 Semilla de aeropuertos, aerolíneas y ventana de vuelos.
- [x] TASK-003B Catálogos IATA en JSON e i18n es/en/pt de la tienda.
- [x] TASK-004 Búsqueda de solo ida.
- [x] TASK-005 Home conectada a la búsqueda y tarjetas de vuelo.
- [x] TASK-006 Bloqueo atómico de asientos y liberación.
- [x] TASK-007 Socket.IO y mapa de asientos.
- [x] TASK-008 Prueba de concurrencia de 100 contra 1.
- [x] TASK-009 Checkout, pago simulado y boleto.
- [x] TASK-010 Dashboard de ocupación.
- [x] TASK-011 Docker Compose de la aplicación, CI y documentación de entrega.

## P1

- [x] TASK-101 Filtros y orden de resultados.
- [x] TASK-102 Retraso y cancelación de un vuelo desde el admin.
- [x] TASK-103 ADRs de PostgreSQL, Socket.IO, concurrencia, pagos y contratos.
- [x] TASK-104 Pruebas de integración y un flujo E2E de la reserva.
- [x] TASK-105 Consulta de una reserva confirmada por código y correo.
- [x] TASK-106 Proceso programado de la ventana de vuelos.
- [x] TASK-107 Acceso del dashboard con sesión firmada.
- [x] TASK-108 Registro de actividad del dashboard.
- [x] TASK-109 Gráficas de ocupación del dashboard.
- [x] TASK-110 Detalle del vuelo con mapa en vivo.
- [x] TASK-111 Restablecer un vuelo de demostración.
- [x] TASK-112 Duración de los bloqueos nuevos.
- [x] TASK-113 Consulta de reservas y pagos del dashboard.
- [x] TASK-114 Salud de la base en `/health/ready`.
- [x] TASK-115 Respuestas de error con un solo formato.
- [x] TASK-116 Cabeceras de Helmet en el API.
- [x] TASK-117 Límite de solicitudes del API.
- [x] TASK-118 Identificador de correlación en las respuestas.
- [x] TASK-119 Documentación del API en `/api/docs`.
- [x] TASK-120 Logs estructurados con Pino.
- [x] TASK-121 Documentación escrita del API.
- [x] TASK-122 Documentación de despliegue.
- [x] TASK-123 Roadmap del producto.
- [x] TASK-124 ADR de Nova AI.
- [x] TASK-125 Pruebas unitarias de reglas del API.
- [x] TASK-126 E2E con dos navegadores sobre el mismo asiento.
- [x] TASK-127 Comando de la carrera de concurrencia.
- [x] TASK-128 Matriz de cumplimiento contra el enunciado.
- [x] TASK-129 Reconstruir las imágenes de Compose y volver a medir el puerto 8080.

## P2

- [x] TASK-201 Nova AI detrás de `AI_ENABLED`.
- [x] TASK-202 Ida y vuelta.
- [x] TASK-203 Wompi sandbox, QR y PDF.

## Dependencias

TASK-002 bloquea la búsqueda, el bloqueo y el dashboard. TASK-006 bloquea el checkout. TASK-004 puede avanzar en paralelo con el pulido visual, pero las tarjetas leen el API, no un JSON fijo.
