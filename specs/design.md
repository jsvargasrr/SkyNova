# Diseño

## Identidad

| Token      | Valor     | Uso                                                        |
| ---------- | --------- | ---------------------------------------------------------- |
| Primary    | `#172554` | Header de marca, banda del buscador, texto sobre el acento |
| Secondary  | `#2563EB` | Enlace activo y foco                                       |
| Accent     | `#FF6B35` | Botón de buscar                                            |
| Background | `#F8FAFC` | Fondo de la tienda                                         |
| Success    | `#16A34A` | Disponible                                                 |
| Warning    | `#F59E0B` | Bloqueado                                                  |
| Error      | `#DC2626` | Error y ocupado                                            |

Tipografía: Poppins, la misma familia que la referencia de `viajes`.

## Qué se reutiliza de viajes

La composición, no el código.

- Banda superior y tarjeta blanca de búsqueda superpuesta.
- Fila origen, botón de intercambio, destino, fecha y pasajeros.
- Navegación horizontal de productos, con un solo producto activo.
- Tarjetas con borde suave, radio amplio y sombra corta. Eso se aplica cuando existan resultados.

## Qué no se reutiliza

- App Router de Next.js, HeroUI, contextos globales y `moment`.
- Clientes hacia APIs externas ni el archivo de configuración de ese proyecto.
- Rojo `#ff0000` y amarillo de acción de Viajes Éxito.

## Catálogo

`shared/src/data/countries.json` es la copia de `viajes/src/resources/listCountries.json`: nombre, ISO-2, ISO-3, prefijo y regex telefónica. El contrato público usa `code3` y `phoneRegex`.

## Shell actual

Home en `/`. El resto de productos, Mis reservas, el asistente y el dashboard abren una pantalla de próxima disponibilidad. El botón Buscar no llama al API.
