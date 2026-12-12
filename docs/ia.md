# Uso de IA

Registro vivo. Solo se anota lo ocurrido en el repositorio.

## Herramientas

| Herramienta | Modelo   | Uso en este corte                                             |
| ----------- | -------- | ------------------------------------------------------------- |
| Cursor      | Grok 4.7 | Estructura del monorepo, shell visual, specs y este documento |

Pendiente de confirmación del desarrollador: otras herramientas o modelos que haya usado fuera de esta sesión.

## Caso de este corte

Prompt de trabajo: implementar SkyNova en el monorepo, reutilizar la composición visual de `viajes` y la paleta del enunciado, y empezar por la estructura. El catálogo indicado fue `viajes/src/resources/listCountries.json`.

Qué se generó:

- Workspace pnpm con backend NestJS, frontend Vite y paquete `@skynova/shared`.
- Shell de la tienda: header, navegación de productos, widget de búsqueda visual y páginas de próxima disponibilidad.
- Copia del catálogo de países y un mapeo a un contrato camelCase.
- Specs, `AGENTS.md`, ADR-001 y reglas de Cursor.

## Criterio aplicado

- No se copió la estructura Next.js de `viajes`, ni sus clientes HTTP, ni `setConfig`.
- Los colores son los del enunciado, no el rojo y el amarillo de Viajes Éxito.
- El widget muestra la misma anatomía (banda, tarjeta, origen, intercambio, destino, fecha, pasajeros) y el botón de buscar todavía no consulta vuelos.

## Correcciones

Ninguna corrección del desarrollador registrada todavía. Pendiente.

## Tiempo

Pendiente de estimación del desarrollador. No se inventa un ahorro.
