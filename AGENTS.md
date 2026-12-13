# SkyNova — contexto para agentes

SkyNova es una prueba técnica Full Stack Senior: una OTA de vuelos con bloqueo de asientos en tiempo real. El código, los nombres y los commits van en inglés. La documentación y la interfaz van en español. La moneda es COP y la zona comercial es `America/Bogota`. Las horas de operación se guardan en UTC.

## Decisiones ya tomadas

- Monolito modular con NestJS. Hexagonal solo en inventario, reservas y pagos.
- PostgreSQL es la fuente de verdad del inventario. El navegador no decide precios, disponibilidad ni expiración.
- REST para operaciones. Socket.IO para avisar. Los eventos se publican después del commit.
- Solo ida e ida y vuelta. Multidestino queda después. Nova AI lee el inventario y queda apagado si `AI_ENABLED` no es `true`. El pago por defecto es `mock`. Wompi sandbox entra con `PAYMENT_PROVIDER=wompi` y llaves de prueba. `/reservas` consulta una reserva confirmada por código y correo. La semilla local cubre 14 días y el API mantiene después una ventana de `FLIGHT_WINDOW_DAYS`. `/admin` exige la sesión firmada de `ADMIN_USER`, muestra la actividad reciente y dibuja con Recharts la ocupación, las ventas, los estados, los destinos y las reservas. `/admin/flights/:id` muestra el mapa en vivo y el tiempo restante de cada bloqueo. Restablecer un vuelo lo deja `SCHEDULED` con la llegada de la ruta y conserva los asientos vendidos. La duración de los bloqueos nuevos se guarda en `SEAT_HOLD_SECONDS` y no reescribe un bloqueo ya creado. `/admin/bookings` y `/admin/payments` listan el día elegido. El código de una reserva sale solo si está `CONFIRMED`. `GET /api/v1/health` dice que el proceso vive. `GET /api/v1/health/ready` comprueba PostgreSQL. Los errores HTTP salen con `statusCode`, `error`, `message`, `path` y `timestamp`. Helmet pone `nosniff` y `SAMEORIGIN`, y no envía la política de contenido porque el HTML lo sirve la tienda. Cada IP puede hacer 600 solicitudes HTTP en 60 segundos. El inicio de sesión del dashboard tiene un tope de 8. Las rutas de salud no se cuentan. Un 429 responde `Too Many Requests`. El cupo sale de la dirección del socket. Cada respuesta HTTP lleva `x-correlation-id`. Un valor entrante válido se reutiliza. El sobre de error incluye el mismo `correlationId`. `/api/docs` sirve Swagger UI y `/api/docs-json` sirve el documento OpenAPI. Los logs salen en JSON con Pino. Cada solicitud, salvo salud y la documentación, incluye `correlationId`. Las cabeceras de sesión, cookie, dueño y checksum se redactan. El contrato HTTP está en `docs/api.md`. El arranque local y Compose están en `docs/deployment.md`. Lo entregado y lo que queda después está en `docs/roadmap.md`. La decisión de Nova AI está en `docs/adr/007-nova-ai.md`. `corepack pnpm test` corre las pruebas unitarias y las de integración. `corepack pnpm test:e2e` corre la reserva y el mismo asiento en dos navegadores. `corepack pnpm test:concurrency` corre la carrera de cien dueños contra un asiento. El cruce con el enunciado está en `docs/compliance.md`.
- Una cabina económica. Precios enteros en COP.
- Bloqueo de asiento de 480 segundos.
- Identidad visual de Davivienda: degradado `#B70412` → `#E1111C` → `#FF3A44`, texto blanco sobre rojo. La cabecera y el pie son blancos, con el logo arriba. Poppins y la composición del widget se toman de `viajes`, sin copiar su estructura Next.js ni sus clientes HTTP.
- El catálogo de países vive en `shared/src/data/countries.json`.
- Ciudades y aeropuertos para autocompletar viven en `shared/src/data/places/{es,en,pt}.json`.
- La interfaz usa i18next con `es`, `en` y `pt`. El idioma por defecto es español.

## Estructura

- `backend/`: API NestJS.
- `frontend/`: tienda React.
- `shared/`: contratos, enums y catálogos. No se comparten entidades de Prisma.
- `docs/` y `specs/`: documentación en español.
- `viajes/` es solo referencia visual y de datos. No se importa código desde ahí.

## Comandos

```bash
corepack pnpm install
corepack pnpm dev
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm test:e2e
corepack pnpm test:concurrency
corepack pnpm db:up
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm db:generate-flights
```

## Definición de terminado

Una historia queda lista cuando compila, cumple sus criterios, valida en backend, maneja el error y tiene la prueba que le corresponde ejecutada. No se marcan pruebas como exitosas sin correrlas.

## Restricciones

- No microservicios, Redis, Kafka ni Kubernetes en el MVP.
- No secretos en el repositorio.
- No commits ni push sin pedirlo.
- No datos de precio hardcodeados en tarjetas cuando deban salir del inventario.
