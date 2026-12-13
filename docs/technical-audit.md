# Auditoría técnica de SkyNova

Fecha de la medición: 2026-12-13. El repositorio se leyó y se ejecutó. Lo que dicen `docs/compliance.md` y `specs/acceptance-criteria.md` no se tomó como prueba.

Calificación: **72 / 100**.

| Área | Máximo | Nota |
| --- | ---: | ---: |
| Arquitectura y diseño | 15 | 12 |
| Calidad de código | 10 | 7 |
| Concurrencia e integridad transaccional | 25 | 19 |
| Comunicación en tiempo real | 15 | 11 |
| Experiencia de usuario | 10 | 7 |
| Testing | 10 | 7 |
| Seguridad | 5 | 3 |
| Documentación | 5 | 3 |
| DevOps y facilidad de ejecución | 5 | 3 |

La nota no es 100 porque quedaron carreras residuales, la imagen de Compose no contiene este código y varias afirmaciones de la documentación no coincidían con el código al empezar la revisión.

## Cómo se midió

Proceso local ya en marcha: API `http://localhost:3000` y tienda `http://localhost:5173`. No se levantó un segundo `pnpm dev`.

| Comando | Resultado |
| --- | --- |
| `corepack pnpm --filter @skynova/backend test` antes de cerrar las carreras | 10 suites, 20 pruebas, todas en verde, 4,2 s |
| El mismo comando después de las correcciones | 10 suites, 21 pruebas, todas en verde, 3,4 s |
| `corepack pnpm test:e2e` antes de mover la fecha fija | 2 pruebas en verde, 2,6 s, sobre el 2026-12-12 |
| `corepack pnpm test:e2e` después de pasar la fecha al 2026-12-20 | 2 pruebas en verde, 2,4 s |
| `corepack pnpm test:concurrency` contra el API local | 100 peticiones, 190 ms, 1 respuesta 201, 99 respuestas 409, una fila `HELD`, liberación 200 |
| Typecheck de backend y frontend | Sin errores |
| Compose en `http://localhost:8080` | `skynova-api-1` healthy, `skynova-web-1` up, `skynova-postgres-1` healthy. `GET /api/v1/health/ready` respondió `database: up`. `GET /api/v1/flights/deals` respondió 404 |

La imagen del API lleva unas 25 horas. El 404 de `/flights/deals` demuestra que Compose no está sirviendo el árbol de trabajo actual. No se reconstruyó la imagen en esta auditoría.

Navegador: home con carruseles (Barranquilla $189.000 NV4900, Cartagena $199.000, Santa Marta $219.000, San Andrés $279.000), búsqueda BOG–MDE del 13 y del 20 de diciembre, mapa de NV2100 del 20 de diciembre con filas A–F y badge «En vivo», y `/admin` con el usuario documentado. El tablero cargó, mostró «En vivo» y listó la actividad de los bloqueos de esta misma auditoría.

## Hallazgos corregidos

### CRITICAL. Un checkout vencido dejaba el asiento ocupado

- Archivo: `backend/src/modules/inventory/infrastructure/prisma-seat-hold.repository.ts`, `expireDue`.
- También: `backend/src/modules/bookings/infrastructure/prisma-booking.repository.ts`, `confirm`.
- Problema: el worker excluía todo bloqueo que tuviera cualquier reserva. `confirm` rechazaba el bloqueo vencido y no devolvía los asientos `HELD`. Un pago rechazado o un checkout abandonado después de crear la reserva dejaba el inventario tomado para siempre.
- Impacto: pérdida de cupo. No era doble venta, pero el asiento no volvía a la venta.
- Corrección: el worker libera los bloqueos vencidos cuya reserva no está `CONFIRMED`, `EXPIRED` ni `CANCELLED`, marca la reserva abierta como `EXPIRED` y conserva la fila del bloqueo si una reserva todavía la referencia. `beginConfirmation` hace lo mismo antes de cobrar.
- Prueba: `checkout.integration.test.ts` crea la reserva, mueve `expires_at` al pasado y espera 409, asiento `AVAILABLE`, reserva `EXPIRED` y cero pagos. La misma secuencia contra el API en el puerto 3000 dio 409, `AVAILABLE`, `EXPIRED` y cero pagos. El log emitió `seat.expired`.

### HIGH. Dos confirmaciones con claves distintas podían cobrar las dos

- Archivo: `backend/src/modules/bookings/application/confirm-booking.ts`, `execute`.
- Problema: `payments.charge()` corría antes del `FOR UPDATE` de la reserva. Dos claves de idempotencia distintas pasaban el prechequeo, el simulador aprobaba las dos y la segunda veía la reserva ya `CONFIRMED` sin guardar su pago.
- Impacto: con un proveedor real habría dos cobros y un solo tiquete. El simulador escondía el dinero porque no persiste el cargo.
- Corrección: bajo el bloqueo se inserta un pago `PENDING` con la clave única. Si otra clave ya está `PENDING`, la segunda petición responde 409 y no cobra. El cargo usa el `totalCop` leído dentro de esa transacción.
- Prueba: dos `POST /confirm` simultáneos con claves distintas contra el API local devolvieron 201 y 409. Quedó un solo pago `APPROVED` y el asiento `BOOKED`. La prueba de integración afirma el mismo invariante.

### HIGH. Se podía comprar un vuelo que ya había salido

- Archivo: `backend/src/modules/inventory/infrastructure/prisma-flight-search.repository.ts`, cálculo de `selectable`.
- También: `hold` en `prisma-seat-hold.repository.ts` y `insert` en `prisma-booking.repository.ts`.
- Problema: la búsqueda de un día calendario devolvía vuelos con `departure_at` anterior a `now` y `selectable: true`. El bloqueo solo miraba `SCHEDULED` o `DELAYED`.
- Impacto: el 2026-12-13, NV2100 del 2026-12-12 (`departureAt` `2026-12-12T11:40:00.000Z`) aceptó un bloqueo y una reserva. El servidor ignoró `totalCop: 1` y guardó 189000. Esa reserva del asiento 3D quedó `CONFIRMED` antes de la corrección y sigue vendida.
- Corrección: búsqueda, bloqueo y checkout rechazan una salida que ya ocurrió. La búsqueda del 12 de diciembre ahora marca los dos vuelos con `selectable: false`. Un bloqueo sobre `6d38e507-a38d-43e5-8812-4f4ac9c576c6` / 4A respondió 409, `Seat is not available`.
- Prueba: la prueba E2E apuntaba al 2026-12-12 y por eso pasaba con el defecto. Ahora usa el 2026-12-20, donde NV2100 sigue seleccionable, y volvió a pasar.

### HIGH. Al reconectar el socket la pantalla no releía el servidor

- Archivos: `frontend/src/features/holds/SeatPanel.tsx`, `frontend/src/features/dashboard/FlightDetailPage.tsx`, `frontend/src/features/dashboard/DashboardPage.tsx`, `frontend/src/features/search/SearchPage.tsx`.
- Problema: `connect` solo volvía a emitir `flight.join`, `admin.join` o `catalog.join`. Un evento perdido durante la desconexión dejaba el mapa, la búsqueda o el tablero viejos hasta el siguiente evento.
- Impacto: otro pasajero podía ver un asiento libre que ya estaba vendido, o el dashboard podía mostrar ocupación atrasada. La venta seguía protegida por la base.
- Corrección: al conectar, el mapa, el detalle, la búsqueda y el tablero vuelven a pedir sus datos.
- Prueba necesaria que no se hizo: cortar el socket en el navegador, vender el asiento por API y comprobar que la pantalla se corrige al reconectar. El typecheck del frontend pasó. No hay una prueba E2E de desconexión.

## Hallazgos que siguen abiertos

### MEDIUM. La misma clave puede llamar dos veces al simulador

- Archivo: `backend/src/modules/bookings/infrastructure/prisma-booking.repository.ts`, `beginConfirmation`.
- Ubicación: el retorno `kind: 'charge'` cuando la clave ya está `PENDING`.
- Problema: la segunda petición con la misma clave también cobra. `confirm` después es idempotente y deja un solo pago.
- Impacto: el simulador no deduplica. Wompi debería deduplicar por la referencia, pero eso no se midió.
- Solución: la segunda petición espera a que el pago salga de `PENDING` y repite la reserva, o el gateway persiste la clave antes de hablar con el proveedor.
- Prueba: dos `confirm` simultáneos con la misma clave y un gateway que cuente llamadas.

### MEDIUM. El dueño del bloqueo vive en `sessionStorage`

- Archivo: `frontend/src/features/holds/owner.ts`.
- Problema: cada pestaña genera su propio `skynova.holdOwner`. La segunda pestaña no ve `heldByYou` y recibe 409 si intenta el mismo asiento.
- Impacto: no hay doble venta. La persona sí puede creer que perdió su bloqueo.
- Solución: guardar el dueño en `localStorage` si el producto quiere el mismo bloqueo en varias pestañas.
- Prueba: dos pestañas, bloquear en una y comprobar que la otra muestra el asiento como propio.

### MEDIUM. El vencimiento procesa 20 bloqueos por ciclo

- Archivo: `backend/src/modules/inventory/application/expire-holds.ts`, `expireDue(20)`.
- Problema: el worker corre cada 5 segundos y toma 20 filas con `SKIP LOCKED`.
- Impacto: una cola larga retrasa la devolución del cupo. El asiento sigue `HELD` hasta que le toca, y otro cliente no puede tomarlo porque `hold` exige `AVAILABLE`.
- Solución: subir el lote o permitir tomar un `HELD` cuyo `held_until` ya pasó dentro de la misma transacción del bloqueo.
- Prueba: crear más de 20 bloqueos vencidos y medir cuántos ciclos tarda el último en volver a `AVAILABLE`.

### MEDIUM. La consulta de reserva comparte el límite global

- Archivos: `backend/src/http/throttle.ts` y `backend/src/modules/bookings/presentation/bookings.controller.ts`, `lookup`.
- Problema: el límite general es 600 peticiones por minuto. El login sí tiene 8 por minuto. `GET /bookings/lookup` exige código y correo, pero no tiene un límite propio.
- Impacto: el alfabeto del código es grande, así que no es un ataque práctico inmediato. Sigue siendo un identificador corto más un correo.
- Solución: un límite más bajo para lookup y para la descarga del PDF.
- Prueba: superar un límite específico y esperar 429 sin consumir el cupo del resto de la API.

### MEDIUM. El tablero pinta todos los vuelos del día

- Archivo: `frontend/src/features/dashboard/DashboardPage.tsx`.
- Problema: el 2026-12-13 el snapshot del navegador mostró decenas de filas, cada una con «Ver vuelo», «Retrasar 40 min» y «Cancelar vuelo». La actividad de esta auditoría apareció arriba.
- Impacto: la página es usable, pero el costo crece con la ventana de 90 días y con cada ruta nueva. No se midió el tiempo de la consulta.
- Solución: paginar o virtualizar, y separar la actividad del listado.
- Prueba: medir el tiempo de `GET /api/v1/admin/flights` con la ventana llena y comprobar que la página sigue respondiendo con cientos de filas.

### MEDIUM. La imagen de Compose no es este código

- Archivo: `docker-compose.yml` y las imágenes en ejecución.
- Problema: el stack responde en `:8080`, pero `/api/v1/flights/deals` da 404. Las correcciones de esta auditoría tampoco están en esa imagen.
- Impacto: quien evalúe solo Compose no verá carruseles ni los cierres de carrera.
- Solución: reconstruir y volver a medir salud, deals, búsqueda y una confirmación.
- Prueba: `docker compose up --build` y repetir el probe de vencimiento contra `:8080`.

### LOW. La documentación cuenta 27 rutas y ya hay 28

- Archivos: `docs/api.md` y `docs/deployment.md`.
- Problema: `backend/src/http/openapi.ts` declara 28 paths, incluida `/api/v1/flights/deals`. Esos documentos siguen diciendo 27. No se volvió a contar `/api/docs-json` en el proceso local.
- Impacto: el contrato escrito y el código divergen en una ruta.
- Solución: volver a medir `/api/docs-json` y corregir la cifra.
- Prueba: comparar el número de paths del JSON servido con el del archivo.

### LOW. La credencial de demostración y la lectura del `.env` en cada request

- Archivo: `backend/src/modules/dashboard/admin-auth.ts`, `readEnvFile`.
- Problema: la contraseña de demostración está en `.env.example` a propósito. Cada verificación de sesión vuelve a leer el archivo `.env`.
- Impacto: aceptable para la prueba. No sirve como modelo de producción.
- Solución: leer la configuración al arrancar y dejar la credencial solo en el entorno.
- Prueba: cambiar la contraseña en caliente no debería afectar un proceso que ya arrancó, salvo que eso sea deliberado.

## Matriz de cumplimiento

Estados de esta pasada: **Medido**, **Parcial**, **Corregido en esta auditoría**.

| Historia | Criterio | Estado | Evidencia de esta pasada |
| --- | --- | --- | --- |
| HU01 | Buscar con autocompletado | Medido | El widget muestra Bogotá y Medellín. La búsqueda del 20 de diciembre devolvió NV2100 y NV2101. |
| HU01 | Fechas, tarifa, horario y asientos | Corregido | Antes, un vuelo ya salido seguía `selectable`. Ahora la búsqueda del 12 de diciembre marca ambos en falso y el bloqueo responde 409. El 20 de diciembre muestra $189.000, 06:40–07:35 y asientos libres. |
| HU01 | Filtrar y ordenar | Parcial | En pantalla hay escala, precio, mañana/tarde, aerolínea, recomendados, baratos y directos. No hay llegada, equipaje ni orden por duración. |
| HU01 | Estado del vuelo sin recargar | Parcial | El código entra a `catalog` y ahora también relee al reconectar. No se cortó el socket en el navegador en esta pasada. La medición del 2026-12-11 no se repitió. |
| HU02 | Mapa y bloqueo de 8 minutos | Medido | El mapa de NV2100 muestra columnas A–F y el texto «El bloqueo dura 8 minutos». El tablero muestra el ajuste en 8 minutos. |
| HU02 | Un solo ganador y aviso a los demás | Medido | 100 peticiones: 1×201 y 99×409 en 190 ms. E2E de dos navegadores en verde. |
| HU02 | Liberar y vencer | Corregido | El vencimiento con reserva abierta devuelve el asiento. Sigue habiendo hasta 20 bloqueos por ciclo de 5 segundos. |
| HU02 | Varias pestañas | Parcial | El servidor impide el segundo dueño. La otra pestaña no comparte el token. |
| HU03 | Pasajeros, contacto y pago simulado | Medido | E2E completa el formulario y confirma. La integración ignora `totalCop: 1` y guarda la tarifa adulta. |
| HU03 | Código, PDF y asiento `BOOKED` | Medido | La integración exige código de 6 caracteres, PDF que empieza por `%PDF` y asiento `BOOKED`. |
| HU03 | Idempotencia | Parcial | La misma clave, en serie, repite la reserva. Dos claves distintas ya no crean dos pagos. Dos llamadas simultáneas con la misma clave todavía pueden entrar las dos al simulador. |
| HU03 | Aviso después del commit | Medido en log | La confirmación concurrente emitió `seat.booked` y `booking.confirmed` junto con la respuesta 201. `booking.confirmed` no se emite al cliente. |
| HU04 | Libres, bloqueados, vendidos, ocupación e ingresos | Medido | `/admin` cargó con el usuario documentado, badge «En vivo», reservas, pagos y duración de bloqueo. |
| HU04 | Actualizar el tablero | Parcial | La actividad de los bloqueos de esta auditoría apareció en el tablero. La relectura al reconectar está en el código y no se forzó una desconexión. |

## Calificación justificada

Arquitectura, 12/15. El monolito separa inventario, reservas y pagos detrás de puertos, PostgreSQL es la fuente de verdad y los eventos salen después del commit. Falta outbox: si el proceso muere entre el commit y el `emit`, el cliente no se entera. El cobro vivía fuera del bloqueo; eso ya se cerró para claves distintas.

Calidad, 7/10. Los nombres y el sobre de error son consistentes. El 409 medido trae `statusCode`, `error`, `message`, `path`, `timestamp` y `correlationId`. Los repositorios de reserva concentran demasiada política en un solo archivo, y la relectura al reconectar está copiada en cuatro pantallas.

Concurrencia, 19/25. Es la parte más fuerte y también donde estaban los dos defectos graves. El `UPDATE` condicional de `AVAILABLE` a `HELD` quedó medido. El checkout vencido y la confirmación concurrente quedaron medidos después de la corrección. Restan la doble llamada al simulador con la misma clave y el lote de 20 vencimientos.

Tiempo real, 11/15. Hay salas `flight:{id}`, `catalog` y `admin`, y el mapa muestra «En vivo». La relectura al reconectar se escribió en esta auditoría y no se demostró cortando la conexión. `flight.availability_changed` sigue sin emitirse.

Experiencia, 7/10. Home, búsqueda, mapa y dashboard se vieron en el navegador y funcionan. El destino del widget se corta («José María Cor»). El tablero del día es una lista larga. No hay búsquedas recientes.

Testing, 7/10. Hay unitarias, integración, dos E2E y una carrera de 100 peticiones, todas en verde en esta pasada. No hay pruebas de frontend. La E2E estaba fija en un día que ya había pasado. No hay prueba de desconexión del socket.

Seguridad, 3/5. Helmet, correlación, límite de login y dueño del bloqueo están. La consulta pública y el token de dueño siguen siendo capacidades débiles para algo que no sea una prueba.

Documentación, 3/5. Hay ADRs, API, despliegue y matriz. La matriz decía que el mapa ya releía al conectar, y el código no lo hacía hasta este cambio. El conteo de rutas quedó en 27.

DevOps, 3/5. El proyecto local arranca y Compose está healthy. La imagen publicada no contiene el código revisado.

## Riesgos pendientes

- Un cargo aprobado que llega cuando el bloqueo ya venció queda `REFUND_PENDING`. No hay un proceso que lo reembolse.
- El simulador no es un proveedor idempotente. La clave única protege la fila, no la llamada.
- Una cola de vencimientos mayor que 20 deja asientos invisibles durante varios ciclos.
- La reserva del asiento 3D en el NV2100 del 12 de diciembre quedó vendida después de la salida. El código nuevo no la deshace.
- Compose puede hacer creer que la prueba está desplegada cuando la imagen es anterior a deals y a estas correcciones.

## Funcionalidades no verificadas

- Corte real del WebSocket y recuperación de mapa, búsqueda y dashboard.
- Dos pestañas del mismo navegador compartiendo o no el bloqueo, más allá de leer `sessionStorage`.
- `EXPLAIN` de la búsqueda y de `DISTINCT ON` en deals.
- Wompi con llaves reales. Sigue en `PAYMENT_PROVIDER=mock`.
- Reconstrucción de Docker Compose con este árbol.
- Pipeline de GitHub Actions en esta pasada.
- Nova AI con un modelo externo. `docs/adr/007-nova-ai.md` lo deja apagado.
- Fotos de Cali y Montería. El carrusel de Medellín sí mostró Barranquilla, Cartagena, Santa Marta y San Andrés.

## Recomendaciones

1. Hacer que el simulador registre la clave antes de responder, y que la segunda petición espere ese registro.
2. Tomar un asiento `HELD` vencido dentro de `hold`, para no depender solo del worker.
3. Paginar el tablero del día.
4. Reconstruir Compose y repetir salud, deals y una confirmación contra `:8080`.
5. Añadir una prueba E2E que desconecte el socket.
6. Bajar el límite de `GET /bookings/lookup`.
7. Volver a contar `/api/docs-json` y alinear `docs/api.md`.

## Preguntas difíciles para la entrevista

1. Si dos confirmaciones usan claves distintas, ¿en qué momento se decide que solo una puede cobrar, y qué pasa con el pago `PENDING` si el proceso muere después de insertarlo y antes de hablar con el proveedor?
2. ¿Por qué `expireDue` no puede borrar un bloqueo que todavía tiene una reserva `EXPIRED`? ¿Qué pasa con la clave foránea?
3. El `UPDATE` exige `status = AVAILABLE`. ¿Cuánto tiempo permanece invisible un asiento cuyo bloqueo ya venció si hay 200 bloqueos por delante?
4. ¿Qué garantiza que el cliente no fije el precio? ¿Dónde se ignora `totalCop` y qué prueba lo demuestra?
5. ¿Por qué `booking.confirmed` no se emite al navegador? ¿Qué dato viajaría en ese evento?
6. Dos pestañas no comparten `sessionStorage`. ¿Eso evita una doble reserva o solo cambia quién recibe el 409?
7. El cargo ocurre fuera de la transacción. ¿Qué compensación existe si el proveedor aprueba y el `UPDATE` de asientos no afecta el número esperado de filas?
8. ¿Cómo se impide reservar un vuelo con `departure_at` en el pasado si el cliente llama el `POST` de bloqueo sin pasar por la búsqueda?
9. ¿Por qué la imagen de Compose puede responder 200 en salud y 404 en deals al mismo tiempo?
10. Si el socket pierde `seat.booked`, ¿qué vuelve a leer cada pantalla al reconectar y qué pantalla seguiría mintiendo si se olvidara esa relectura?
