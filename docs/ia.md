# Uso de IA

Registro vivo. Solo se anota lo ocurrido en el repositorio.

## Herramientas

| Herramienta | Modelo   | Uso                                                                 |
| ----------- | -------- | ------------------------------------------------------------------- |
| Cursor      | Grok 4.7 | Estructura, inventario, tienda, API, tiempo real, docs y este corte |

Pendiente de confirmación del desarrollador: otras herramientas o modelos que haya usado fuera de esta sesión.

## Prompts y casos de uso

### Estructura

Prompt de trabajo: implementar SkyNova en el monorepo, reutilizar la composición visual de `viajes` y la paleta del enunciado, y empezar por la estructura. El catálogo indicado fue `viajes/src/resources/listCountries.json`.

Qué se generó:

- Workspace pnpm con backend NestJS, frontend Vite y paquete `@skynova/shared`.
- Shell de la tienda: header, navegación de productos, widget de búsqueda visual y páginas de próxima disponibilidad.
- Copia del catálogo de países y un mapeo a un contrato camelCase.
- Specs, `AGENTS.md`, ADR-001 y reglas de Cursor. Los ADR 002 a 006 se escribieron después, cuando esas decisiones ya estaban en el código.

### Inventario y catálogos

El desarrollador pidió seguir con el modelo y la semilla, sumar i18n como los JSON `es`/`en`/`pt` de `viajes`, y localizar la URL de IATA para pasarla a JSON.

La URL está en `viajes/src/request/javascripts/airportscities/airportscities.js`. Se descargó con un user agent de navegador porque sin él CloudFront responde 403. El texto `var external_file_AirportsCities = [...]` se convirtió a JSON.

No se copió el catálogo completo de mensajes de Viajes Éxito. Esos archivos traen hoteles, carros y textos de esa marca. SkyNova tiene sus propios `es.json`, `en.json` y `pt.json`.

### Búsqueda

El desarrollador pidió la paleta de Davivienda y arrancar la búsqueda. Después fijó los rojos `#B70412`, `#E1111C` y `#FF3A44`, en degradado y con letra blanca.

La búsqueda consulta PostgreSQL. El autocompletado usa `places/{es,en,pt}.json`: tres letras, nombre o código, ciudad o aeropuerto. No se volvió a llamar a CloudFront.

### Bloqueo, mapa y concurrencia

Los cortes siguientes pidieron continuar. Quedó el `UPDATE` condicional del asiento, Socket.IO después del commit y el script `backend/scripts/hold-race.ts`.

### Checkout, dashboard y entrega

El checkout copia la tarifa en el servidor y esconde el código hasta el pago aprobado. El dashboard lee ocupación y ventas. Compose levanta PostgreSQL, la API y la tienda. El CI corre typecheck, lint y build.

### Ida y vuelta, Nova AI y boleto

Ida y vuelta usa un solo bloqueo y suma las dos tarifas. Nova AI convierte una frase en la misma búsqueda y queda apagado si `AI_ENABLED` no es `true`. El boleto confirmado muestra el QR y descarga el PDF. Wompi entra solo con `PAYMENT_PROVIDER=wompi` y llaves de sandbox.

## Criterio aplicado

- No se copió la estructura Next.js de `viajes`, ni sus clientes HTTP, ni `setConfig`.
- Los colores son los de Davivienda, no el rojo y el amarillo de Viajes Éxito.
- El JSON de lugares sirve para autocompletar. El inventario operativo son los 12 aeropuertos de PostgreSQL.
- El precio, la disponibilidad y el vencimiento los decide el servidor.
- Nova AI no llama a un modelo externo y no inventa tarifas.

## Correcciones

- El desarrollador corrigió la paleta: el rojo de marca es el degradado de Davivienda, con letra blanca sobre ese fondo.
- El desarrollador pidió no hacer más commits desde esta sesión. El mensaje se entrega y él lo agrega en local.
- Una búsqueda a Medellín usó Enrique Olaya Herrera (`EOH`). Ese código está en el catálogo y no tiene vuelos. El aeropuerto con operación es José María Córdova (`MDE`).
- Poner `color: #fff` en `.bg-brand` dejaba el formulario blanco sobre blanco. El texto blanco quedó en la cabecera, la banda y el pie. El formulario usa `text-ink`.
- El patrón `.env` de `.dockerignore` no excluía `backend/.env`. Se cambió a `**/.env` y `**/.env.*`, con excepción de `.env.example`.
- El distintivo «En vivo» no se encendía porque el socket ya estaba conectado antes de suscribir el efecto. Quedó con `useSyncExternalStore`.
- La ruta `POST /api/v1/flights/:id/holds` respondía 404. El bloqueo es `POST /api/v1/flights/:flightId/seats/:seatNumber/hold`.
- La primera carrera de 100 contra 1 usó un asiento que ya estaba `BOOKED`. Se repitió sobre un asiento libre.
- El typecheck de Wompi falló porque `prisma-booking.repository.ts` usaba `BookingNotFoundError` sin importarlo.
- El PDF del boleto dejó de incrustar un PNG y dibuja los módulos del QR, porque el camino del PNG era frágil.
- La primera instalación de pruebas trajo `@nestjs/testing` 12, incompatible con Nest 11. Se fijó la línea 11.

## Caso del corte de pruebas

El desarrollador pidió continuar. Este corte agrega Jest con Supertest para el bloqueo y el checkout, y un flujo de Playwright que busca, paga y lee el código. `@nestjs/testing` quedó en la versión 11, la misma del servidor.

## Caso de Mis reservas

El desarrollador pidió continuar con lo siguiente. La consulta pide el código y el correo, porque el token de la sesión que pagó no está en otro navegador. Un correo distinto recibe el mismo 404 que un código inexistente. La primera tarjeta del navegador mostró el asiento y omitió el tiquete; se agregó esa línea y se volvió a consultar.

## Caso de la ventana de vuelos

El desarrollador pidió seguir. No hay llaves de Wompi en `backend/.env`, así que el cobro real no se intentó. Este corte deja el proceso que mantiene la ventana de 90 días al arrancar y cada hora. El primer arranque creó 4.992 vuelos y el siguiente no creó ninguno.

## Caso del acceso al dashboard

El desarrollador pidió seguir. Siguen sin llaves de Wompi. Este corte cierra `/admin` con una sesión firmada. La primera contraseña probada en el navegador fue rechazada y la de demostración abrió la ocupación.

## Caso de la actividad

El desarrollador dejó Wompi en el simulador y pidió el siguiente paso. Este corte usa la tabla `audit_logs`, que ya existía, para la actividad del dashboard. La prueba de integración esperó la fila del bloqueo y la de la liberación. En el navegador, el 10A de NV2100 apareció en la lista al bloquearlo y al liberarlo, sin recargar.

## Caso de las gráficas

El desarrollador pidió continuar. Las cinco series del prompt se leen de PostgreSQL y se dibujan con Recharts. La primera versión del eje de ventas juntaba las fechas; se acortó la etiqueta y se inclinó. En el navegador, cambiar del 12 al 13 de diciembre movió el último día de la serie.

## Caso del detalle del vuelo

El desarrollador pidió continuar. El detalle reutiliza las métricas y la actividad, y agrega el mapa con el vencimiento de cada bloqueo. El cuerpo no lleva el dueño. En el navegador, el 3B de NV2100 se pintó de naranja al bloquearlo y la cuenta regresiva arrancó en 8:00. Al liberarlo, el bloqueo desapareció.

## Caso de restablecer un vuelo

El desarrollador pidió continuar. Restablecer usa la duración de la ruta para recuperar la llegada y no toca los asientos. En el navegador, NV2100 se retrasó a las 08:15 y la búsqueda lo mostró retrasado. Restablecer lo devolvió a las 07:35 y a programado. El 3C siguió vendido.

## Caso de la duración del bloqueo

El desarrollador pidió el siguiente paso. La duración sale de `system_settings` y solo entra en los bloqueos nuevos. En el navegador, 2 minutos dejó el 3B con menos de dos minutos de cuenta. Volver a 8 minutos no alargó ese bloqueo. La sesión de demostración había vencido, así que hubo que entrar de nuevo.

## Caso de las listas de reservas y pagos

El desarrollador pidió el siguiente paso. Las listas leen PostgreSQL y ocultan el código mientras la reserva no está confirmada. En el navegador, Reservas mostró `58M5BV` y la ida y vuelta `5XWDE8`. Pagos mostró el cobro aprobado de `58M5BV` y, al filtrar Rechazado, solo el pago rechazado de `3VMBVW`.

## Caso de la salud de la base

El desarrollador pidió continuar. La ruta de listo consulta PostgreSQL y no publica la URL. En el navegador, `/api/v1/health/ready` mostró `database: up`.

## Caso del sobre de error

El desarrollador pidió continuar. El filtro deja el mismo cuerpo en cada error y no cambia el código HTTP. En el navegador, origen y destino iguales respondieron 400. La búsqueda BOG–MDE siguió mostrando los dos vuelos.

## Caso de Helmet

El desarrollador pidió continuar. Las cabeceras protegen las respuestas del API y dejan el HTML a la tienda. En el navegador, el mapa de NV2100 cargó y mostró «En vivo».

## Caso del límite de solicitudes

El desarrollador pidió continuar. El API limita las solicitudes por IP y el inicio de sesión tiene un tope más bajo. En el navegador, `/admin` mostró «Demasiados intentos. Espera un momento.» La búsqueda BOG–MDE y el mapa de NV2100 siguieron funcionando.

## Caso del identificador de correlación

El desarrollador pidió continuar. Cada respuesta HTTP lleva `x-correlation-id` y el sobre de error repite ese valor. En el navegador, la búsqueda BOG–MDE y el mapa de NV2100 siguieron funcionando.

## Caso de la documentación del API

El desarrollador pidió continuar. `/api/docs` publica Swagger UI. En el navegador, la página listó las rutas y `GET /api/v1/health` respondió 200. La búsqueda BOG–MDE siguió mostrando los dos vuelos.

## Caso de los logs con Pino

El desarrollador pidió continuar. El API escribe cada solicitud en JSON con el identificador de correlación y redacta las cabeceras sensibles. En el navegador, la búsqueda BOG–MDE y el mapa de NV2100 siguieron funcionando.

## Caso de la documentación escrita del API

El desarrollador pidió continuar. `docs/api.md` quedó escrito a partir de las rutas y de las respuestas medidas el mismo día. La búsqueda BOG–MDE, el mapa de NV2100 y el 401 del dashboard coincidieron con ese texto.

## Caso de la prueba del dashboard

CI falló porque la lista de hoy llegó vacía después de la última salida. La prueba pasó a usar el primer día con vuelos. En local, `corepack pnpm test` quedó en 4 pruebas aprobadas.

## Caso de la documentación de despliegue

El desarrollador pidió continuar. `docs/deployment.md` quedó escrito a partir de Compose, de los Dockerfiles y de lo que respondieron los contenedores que ya estaban arriba. Esas imágenes no se reconstruyeron en este corte.

## Caso del roadmap

El desarrollador pidió continuar. `docs/roadmap.md` quedó escrito a partir de las specs y de lo que todavía falta para cerrar la entrega. No se inventó una fecha ni un ahorro de horas.

## Caso del ADR de Nova AI

El desarrollador pidió continuar. ADR-007 deja por escrito que el asistente lee el inventario y no llama a un modelo externo. La frase de Bogotá a Medellín devolvió los mismos vuelos de la búsqueda.

## Caso de las pruebas unitarias

El desarrollador pidió continuar. Las reglas de la frase, del bloqueo, del pago, de la sesión y de la correlación quedaron en pruebas que no levantan Nest. `corepack pnpm test` quedó en 20 pruebas aprobadas.

## Caso del E2E con dos navegadores

El desarrollador pidió continuar. Dos contextos abrieron NV2101. El segundo vio el asiento bloqueado y, al liberarlo, otra vez libre. `corepack pnpm test:e2e` quedó en 2 pruebas aprobadas.

## Caso del comando de concurrencia

El desarrollador pidió continuar. `corepack pnpm test:concurrency` corrió la carrera de cien dueños. El asiento 1D quedó con un solo bloqueo y después se liberó.

## Caso de la matriz de cumplimiento

El desarrollador pidió continuar. `docs/compliance.md` compara el enunciado con el código, las pruebas y las mediciones ya escritas. Las filas parciales quedan visibles. No se inventó un resultado de prueba.

## Caso de las imágenes de Compose

El desarrollador pidió continuar. `docker compose up --build` reconstruyó la API y la tienda. El puerto 8080 respondió la búsqueda, el mapa en vivo, `/health/ready` y `/api/docs`.

## Tiempo

Pendiente de estimación del desarrollador. No se inventa un ahorro.

La IA aportó en armar el monorepo, traducir el catálogo de lugares, repetir el flujo de búsqueda y checkout, y dejar por escrito las decisiones. La medición de horas queda a cargo del desarrollador.
