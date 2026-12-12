# ADR-002 PostgreSQL como fuente de verdad

## Contexto

La búsqueda, el bloqueo, el pago y el dashboard tienen que coincidir. El navegador puede mostrar un asiento libre un instante antes de que otro viajero lo tome. El precio y el vencimiento no pueden salir de esa pantalla.

## Decisión

PostgreSQL 17 guarda el inventario, los bloqueos, las reservas, los pagos y los tiquetes. Cada comando REST lee o escribe esas filas. Los montos son enteros en COP. Las horas de salida y llegada se guardan en UTC. El día comercial se calcula en `America/Bogota`.

El autocompletado de ciudades y aeropuertos vive en JSON. La operación usa solo los 12 aeropuertos sembrados. Un código del catálogo, como EOH, puede no tener vuelos.

## Alternativas

- Memoria del proceso: se pierde al reiniciar y no sirve para dos pestañas.
- Redis como inventario: otra fuente que habría que reconciliar con la base.
- Dejar que el cliente envíe el total o la disponibilidad: el servidor dejaría de ser la autoridad.

## Consecuencias

- La tienda, el mapa y el dashboard vuelven a leer PostgreSQL cuando llega un aviso.
- La semilla y las migraciones corren contra la misma base, en local y en Compose.
- Un vuelo cancelado o agotado se rechaza en el bloqueo porque la fila del vuelo ya no está en `SCHEDULED` ni en `DELAYED`.
