# Diseño

## Identidad

| Token      | Valor     | Uso                                                |
| ---------- | --------- | -------------------------------------------------- |
| Red dark   | `#B70412` | Extremo oscuro del degradado                       |
| Red main   | `#E1111C` | Rojo de marca, precio y texto sobre blanco        |
| Red light  | `#FF3A44` | Extremo claro del degradado                        |
| Background | `#F4F6F7` | Fondo de la tienda                                 |
| Ink        | `#1D1D1D` | Texto sobre blanco                                 |

La cabecera y el pie son blancos, con el logo en rojo. La banda del buscador usa el degradado `#B70412` → `#E1111C` → `#FF3A44` y el texto sobre ese fondo es blanco. El botón Buscar repite el degradado, también con letra blanca.

Tipografía: Poppins, la misma familia que la referencia de `viajes`.

## Qué se reutiliza de viajes

La composición, no el código.

- Logo arriba, en una franja blanca, y debajo la navegación de productos.
- Banda del buscador y tarjeta blanca de búsqueda.
- En la tarjeta: radios de ida y regreso, solo ida y multidestino, con Económica a la derecha.
- Una fila con origen, intercambio, destino, fechas, pasajeros y el botón circular Buscar.
- Debajo del buscador, dos carruseles de tarifas leídas del inventario.
- Navegación horizontal de productos, con un solo producto activo.
- Tarjetas con borde suave, radio amplio y sombra corta. Eso se aplica cuando existan resultados.

## Qué no se reutiliza

- App Router de Next.js, HeroUI, contextos globales y `moment`.
- Clientes hacia APIs externas ni el archivo de configuración de ese proyecto.
- Rojo `#ff0000` y amarillo de acción de Viajes Éxito.

## Catálogo

`shared/src/data/countries.json` es la copia de `viajes/src/resources/listCountries.json`: nombre, ISO-2, ISO-3, prefijo y regex telefónica. El contrato público usa `code3` y `phoneRegex`.

## Shell actual

Home en `/`. Buscar abre `/buscar` y consulta `GET /api/v1/flights`. El autocompletado filtra `shared/src/data/places/{es,en,pt}.json` a partir de tres letras, por nombre o código, y distingue ciudad y aeropuerto. El dashboard abre `/admin`. Las reservas y los pagos del día abren `/admin/bookings` y `/admin/payments`. El asistente abre `/asistente`. Con `AI_ENABLED` apagado explica que no está activo. Encendido, la frase se convierte en la búsqueda del inventario. El checkout abre `/reservar`. Con el pago simulado, la reserva confirmada muestra el código QR y el botón para descargar el PDF. `/reservas` pide el código y el correo y muestra la misma tarjeta, sin el token de la sesión que hizo el pago. El resto de productos abre una pantalla de próxima disponibilidad.
