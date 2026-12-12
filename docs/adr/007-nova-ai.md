# ADR-007 Nova AI lee el inventario

## Contexto

La prueba deja Nova AI como evolución. El asistente tiene que ayudar a buscar un vuelo sin convertirse en otra fuente de precios, y la demo tiene que poder apagarse.

## Decisión

`AI_ENABLED` enciende el asistente. El valor por defecto es apagado. Compose y CI lo dejan en `false`. `GET /api/v1/assistant` responde `{ enabled }`. Apagado, `POST /api/v1/assistant/search` responde 503 y `/asistente` dice que no está activo.

Encendido, el cuerpo pide `text`, entre 3 y 400 caracteres. `interpretTrip` lee la frase en español, inglés o portugués: ciudad, nombre o código IATA, fecha ISO, día y mes, hoy o mañana, ida y vuelta, y la cantidad de adultos, niños y bebés. Origen y destino salen de los aeropuertos de PostgreSQL. El primero mencionado es el origen. Si falta origen, destino o fecha, o si ida y vuelta no trae regreso, la respuesta es 400 con `Trip not understood`.

La búsqueda usa el mismo `SearchFlights` de `GET /api/v1/flights`. El precio sale de `flight_fares`. No hay un modelo externo. La respuesta trae `understood`, `result` y `returnResult`. `/asistente` muestra ese resultado en el mismo tablero de la búsqueda.

## Alternativas

- Llamar a un modelo externo: agrega una llave, una red y una respuesta que puede inventar un precio.
- Dejar que el asistente arme la tarifa: el total dejaría de salir del inventario.
- Encenderlo por defecto: la demo quedaría atada a una función que el enunciado deja para después.

## Consecuencias

- Una frase entendida devuelve los mismos vuelos que la búsqueda normal.
- El archivo local `backend/.env` puede dejar `AI_ENABLED=true`. El valor documentado de arranque sigue siendo apagado.
- El asistente no reserva ni cobra. El viajero sigue el mismo bloqueo y el mismo checkout.
