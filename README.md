# SkyNova

Reserva de vuelos de solo ida o ida y vuelta, en tiempo real. La tienda busca en PostgreSQL, bloquea un asiento ocho minutos, confirma con un pago simulado y muestra la ocupación del día.

## Arquitectura

SkyNova es un monolito modular. La tienda React habla REST para buscar, bloquear y pagar, y Socket.IO para avisar el cambio de asiento o de vuelo. NestJS guarda el inventario en PostgreSQL. El bloqueo es un `UPDATE` condicional: si el asiento ya no está libre, la respuesta es 409. Los eventos salen después del commit.

```mermaid
flowchart LR
  Web[Tienda React] -->|REST| Api[NestJS]
  Web -->|Socket.IO| Api
  Api --> Db[(PostgreSQL)]
```

El detalle está en [docs/architecture.md](docs/architecture.md).

## Stack

- Monorepo pnpm: `backend` (NestJS), `frontend` (React + Vite), `shared`.
- PostgreSQL 17. Socket.IO en el mismo proceso de la API.
- Montos enteros en COP. Zona comercial `America/Bogota`.

## Requisitos

- Node.js 22 o superior
- pnpm 10, fijado en el repositorio con Corepack
- Docker

## Ejecución local

```bash
corepack pnpm install
corepack pnpm db:up
cp .env.example backend/.env
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm dev
corepack pnpm test
corepack pnpm test:e2e
corepack pnpm test:concurrency
```

- Tienda: http://localhost:5173
- Salud del API: http://localhost:3000/api/v1/health
- Salud de la base: http://localhost:3000/api/v1/health/ready
- Documentación del API: http://localhost:3000/api/docs

Un error HTTP responde con `statusCode`, `error`, `message`, `path`, `timestamp` y `correlationId`. El código de estado no cambia. Helmet agrega `nosniff` y `SAMEORIGIN` a las respuestas del API. Cada IP puede hacer 600 solicitudes en 60 segundos. El inicio de sesión del dashboard se detiene a las 8. Las rutas de salud no entran en ese conteo. Cada respuesta lleva `x-correlation-id`. `/api/docs` muestra las rutas. El JSON de OpenAPI está en `/api/docs-json`. Los logs del API salen en JSON. `LOG_LEVEL` cambia el nivel y el valor por defecto es `info`.

La semilla cubre 14 días desde hoy en `America/Bogota` y omite salidas que ya pasaron. El API mantiene después una ventana de 90 días futuros, más el último día que el calendario permite elegir. `corepack pnpm db:generate-flights` hace esa extensión a pedido.

Para ver vuelos, el destino de Medellín es **José María Córdova (MDE)**. Enrique Olaya Herrera está en el catálogo y no tiene operación. El dashboard está en `/admin`. El usuario de demostración es `skynova` / `skynova`, el mismo valor de `ADMIN_USER` y `ADMIN_PASSWORD`. Después de entrar, las gráficas muestran la ocupación, las ventas, los estados, los destinos y las reservas. «Ver vuelo» abre el mapa en vivo, los bloqueos con tiempo restante y la actividad de ese vuelo. Restablecer devuelve un vuelo retrasado o cancelado a programado, con la llegada de la ruta, y deja los asientos vendidos en su lugar. En `/admin` se puede cambiar cuántos minutos duran los bloqueos nuevos. Los que ya existen no cambian de vencimiento. Reservas y Pagos listan el día elegido. El código de una reserva aparece solo si está confirmada.

## Docker Compose

```bash
docker compose up --build
```

- Tienda: http://localhost:8080
- La API no se publica al host. Nginx reenvía `/api` y `/socket.io`.
- Al arrancar, la API aplica las migraciones y corre la semilla idempotente.

`corepack pnpm db:up` sigue levantando solo PostgreSQL, para el desarrollo local.

## Qué queda fuera

Multidestino y varias cabinas. Nova AI está en `/asistente` y permanece apagado mientras `AI_ENABLED` sea `false`. El pago por defecto es el simulador. `PAYMENT_PROVIDER=wompi` usa el sandbox de Wompi cuando `backend/.env` tiene las llaves `pub_test_`, `prv_test_` y `test_integrity_`. La reserva confirmada muestra un código QR y descarga el PDF. `/reservas` vuelve a mostrar esa tarjeta si el código y el correo coinciden. Hoteles y el resto de productos de la barra siguen en próximamente.

## Documentación

- [Arquitectura](docs/architecture.md)
- [API](docs/api.md)
- [Despliegue](docs/deployment.md)
- [Roadmap](docs/roadmap.md)
- [Cumplimiento](docs/compliance.md)
- [ADR](docs/adr/001-modular-monolith.md): monolito, PostgreSQL, Socket.IO, concurrencia, pagos, contratos y Nova AI.
- [Concurrencia](docs/concurrency.md)
- [Pruebas](docs/testing.md)
- [Base de datos](docs/database.md)
- [Uso de IA](docs/ia.md)
- [Sustentación](docs/presentation.md)
- [Producto](specs/product.md)
- [Progreso](specs/progress.md)
