# ADR-001 Monolito modular

## Contexto

La prueba pide reservas de vuelos en tiempo real, defensa de la arquitectura y un día de implementación. El producto debe poder crecer a hoteles y otros servicios, pero hoy solo vuelos tiene lógica.

## Decisión

Un monolito modular NestJS, con módulos por dominio y arquitectura hexagonal solo en inventario, reservas y pagos.

## Alternativas

- Microservicios: más operación y más formas de romper la consistencia del asiento.
- Un solo módulo sin límites: más rápido al inicio y más difícil de explicar en la sustentación.

## Consecuencias

- Un proceso, una base y transacciones locales para el bloqueo del asiento.
- Los otros productos de la navegación no arrastran módulos vacíos.
- Escalar en horizontal queda documentado para después, con un adaptador de Redis para Socket.IO, no implementado ahora.
