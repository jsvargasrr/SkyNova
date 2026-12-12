# Despliegue

Hay dos formas de correr SkyNova. El desarrollo local usa Node, pnpm y solo PostgreSQL en Docker. Compose construye la API y la tienda, y publica la tienda en el puerto 8080.

## Requisitos

- Node.js 22 o superior
- pnpm 10, fijado en el repositorio con Corepack
- Docker

Los comandos del repositorio usan `corepack pnpm`. En esta máquina el binario de Docker está en `/Applications/Docker.app/Contents/Resources/bin/docker`.

## Desarrollo local

```bash
corepack pnpm install
corepack pnpm db:up
cp .env.example backend/.env
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm dev
```

`corepack pnpm db:up` levanta solo PostgreSQL. El archivo `backend/.env` no se versiona. La API lee ese archivo cuando la variable todavía no está definida en el proceso.

- Tienda: http://localhost:5173
- API: http://localhost:3000
- Salud: http://localhost:3000/api/v1/health
- Salud de la base: http://localhost:3000/api/v1/health/ready
- Documentación: http://localhost:3000/api/docs

Vite reenvía `/api` y `/socket.io` a `http://localhost:3000`. CORS queda en `http://localhost:5173`.

La semilla cubre 14 días desde hoy en `America/Bogota` y omite una salida que ya pasó. Si la semilla corre después de la última salida del día, hoy puede quedar sin vuelos y el día siguiente sí los tiene. El API, al arrancar y cada hora, extiende la ventana hasta `FLIGHT_WINDOW_DAYS`. `corepack pnpm db:generate-flights` hace esa extensión a pedido.

Las pruebas de integración son `corepack pnpm test`. El flujo de Playwright es `corepack pnpm test:e2e` y usa la tienda en el puerto 5173. Si esa tienda ya está arriba, Playwright la reutiliza.

## Docker Compose

```bash
docker compose up --build
```

Compose levanta tres servicios:

| Servicio | Imagen | Puerto en el host |
| --- | --- | --- |
| `postgres` | `postgres:17-alpine` | 5432 |
| `api` | `backend/Dockerfile` | ninguno |
| `web` | `frontend/Dockerfile` | 8080 |

La tienda queda en http://localhost:8080. Nginx sirve el build de Vite y reenvía `/api/` y `/socket.io/` a `api:3000`. La API no se publica al host, así que el desarrollo local puede seguir usando el puerto 3000.

La API espera a que PostgreSQL esté sano. Al arrancar, `backend/docker-entrypoint.sh` aplica `prisma migrate deploy`, corre la semilla y después ejecuta `node dist/main.js`. La semilla es idempotente: un reinicio no duplica un vuelo que ya existe.

El healthcheck de la API pide `http://127.0.0.1:3000/api/v1/health/ready`. La tienda espera a que ese chequeo pase. PostgreSQL guarda los datos en el volumen `skynova_postgres`.

Las variables de Compose van en `docker-compose.yml`. `CORS_ORIGIN` es `http://localhost:8080`. `PAYMENT_PROVIDER` es `mock`. `AI_ENABLED` es `false`. El usuario de demostración del dashboard es el mismo de `.env.example`. Las llaves de Wompi no están en Compose. `.dockerignore` excluye `**/.env`, así que la imagen no copia el archivo local.

`LOG_LEVEL` no está en Compose. Si falta, los logs quedan en `info`.

## Variables

| Variable | Uso |
| --- | --- |
| `NODE_ENV` | `development`, `test` o `production`. |
| `PORT` | Puerto de Nest. Por defecto 3000. |
| `CORS_ORIGIN` | Origen permitido de la tienda. |
| `DATABASE_URL` | Conexión a PostgreSQL. En local apunta a `localhost`. En Compose apunta a `postgres`. |
| `SEED_HORIZON_DAYS` | Días de la semilla. Por defecto 14. |
| `FLIGHT_WINDOW_DAYS` | Horizonte del worker. Por defecto 90. |
| `FLIGHT_WINDOW_ENABLED` | `false` apaga el worker. Jest lo deja apagado. |
| `AI_ENABLED` | `true` enciende Nova AI. El valor por defecto es apagado. |
| `PAYMENT_PROVIDER` | `mock` o `wompi`. |
| `WOMPI_PUBLIC_KEY`, `WOMPI_PRIVATE_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` | Llaves de prueba. Solo en `backend/.env`. |
| `ADMIN_USER`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` | Sesión del dashboard. Si alguna queda vacía, el inicio responde 503. |
| `LOG_LEVEL` | Nivel de Pino. Si falta o no es un nivel válido, el valor es `info`. |

## Integración continua

`.github/workflows/ci.yml` corre en cada push a `main` y en cada pull request. Usa Node 22, instala con el lockfile y genera el cliente de Prisma antes de `typecheck`, `lint` y `build`. Después migra, siembra y ejecuta `pnpm test` contra PostgreSQL 17. `PAYMENT_PROVIDER` es `mock` y `AI_ENABLED` es `false`. Playwright no entra en ese workflow.

## Medición

Medido el 2026-12-12 sobre los contenedores que ya estaban arriba, sin reconstruirlos. Esas imágenes se crearon a las 02:54 UTC, antes de Helmet, de `/health/ready`, de `/api/docs` y de Pino.

- `skynova-postgres-1`, `skynova-api-1` y `skynova-web-1` estaban en ejecución. La API figuraba `healthy`.
- http://localhost:8080 respondió HTML de Nginx con el título `SkyNova`.
- http://localhost:8080/buscar?origin=BOG&destination=MDE&date=2026-12-12&adults=1 respondió 200.
- `GET http://localhost:8080/api/v1/health` respondió 200 con `status: ok`. La respuesta todavía traía `X-Powered-By: Express`.
- `GET http://localhost:8080/api/v1/health/ready` respondió 404. `/api/docs` también respondió 404.
- La búsqueda BOG–MDE del 12 de diciembre, a través de Nginx, devolvió NV2100 programado con 40 asientos libres y NV2101 retrasado con 54.
- El proceso local del puerto 3000 respondió 200 en `/api/v1/health`.

El archivo actual de Compose ya pide `/api/v1/health/ready`. Esa imagen nueva entra cuando se vuelve a correr `docker compose up --build`. Este corte no reconstruyó los contenedores.
