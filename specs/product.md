# Producto

SkyNova es una OTA de vuelos. La tienda permite buscar, bloquear un asiento y confirmar una reserva con pago simulado. Un dashboard muestra la ocupación en vivo.

La tienda busca solo ida o ida y vuelta, bloquea el asiento, confirma con pago simulado y muestra la ocupación en `/admin`. El asistente de `/asistente` queda apagado mientras `AI_ENABLED` no sea `true`. Encendido, convierte una frase en la misma búsqueda del inventario. Hoteles, paquetes, carros, actividades, traslados, asistencias y cruceros se ven en el menú y abren una pantalla de próxima disponibilidad. `/reservas` consulta una reserva `CONFIRMED` con el código de 6 caracteres y el correo de contacto. Un correo distinto, o una reserva que no está confirmada, responde que no existe.

## Historias obligatorias

1. Buscar vuelos de solo ida o ida y vuelta por origen, destino y fecha, con cambios de estado sin recargar.
2. Bloquear un asiento 8 minutos, con dueño, contador del servidor y liberación.
3. Confirmar la compra con pago simulado y un código de reserva.
4. Ver ocupación, bloqueos y ventas por vuelo en el dashboard.

## Fuera del primer entregable

Multidestino y varias cabinas. Nova AI existe detrás de `AI_ENABLED` y el valor por defecto es apagado. Wompi queda listo detrás de `PAYMENT_PROVIDER=wompi`; sin llaves de sandbox el pago sigue siendo el simulador. El boleto confirmado muestra el código QR y se descarga en PDF. La ventana de búsqueda se mantiene hasta 90 días futuros. `/admin` pide sesión, muestra la actividad reciente y las gráficas del día. El detalle de un vuelo muestra el mapa en vivo. Un vuelo retrasado o cancelado se puede restablecer a programado. La duración de los bloqueos nuevos se cambia desde `/admin`. `/admin/bookings` y `/admin/payments` consultan las reservas y los pagos del día. `GET /api/v1/health/ready` comprueba que PostgreSQL responde. Los errores HTTP comparten el mismo cuerpo. Helmet protege las respuestas del API. El API limita las solicitudes por IP. Cada respuesta HTTP lleva un identificador de correlación. `/api/docs` publica la documentación del API. Los logs del API salen en JSON. `docs/api.md` describe las rutas. `docs/deployment.md` describe el arranque local y Compose. `docs/roadmap.md` separa lo entregado y lo que queda después. ADR-007 deja la decisión de Nova AI. Las pruebas unitarias cubren la frase del asistente, el bloqueo, el pago y la sesión. El E2E abre el mismo asiento en dos navegadores. `test:concurrency` corre la carrera de cien dueños. `docs/compliance.md` cruza el enunciado con lo entregado. El pago de la demo es el simulador.
