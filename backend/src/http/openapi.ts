import type {
  OpenAPIObject,
  OperationObject,
  ParameterObject,
  RequestBodyObject,
  ResponsesObject,
} from '@nestjs/swagger';

const errorResponse: ResponsesObject[string] = {
  description: 'Error HTTP con el mismo sobre en todas las rutas.',
  headers: {
    'x-correlation-id': {
      description: 'Identificador de correlación de la solicitud.',
      schema: { type: 'string' },
    },
  },
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ApiError' },
    },
  },
};

const ownerHeader: ParameterObject = {
  name: 'x-skynova-owner',
  in: 'header',
  required: true,
  schema: { type: 'string', format: 'uuid' },
};

const optionalOwnerHeader = { ...ownerHeader, required: false };

const dateQuery: ParameterObject = {
  name: 'date',
  in: 'query',
  required: true,
  schema: { type: 'string', format: 'date' },
};

export const openApiDocument: OpenAPIObject = {
  openapi: '3.0.3',
  info: {
    title: 'SkyNova API',
    version: '1.0.0',
    description:
      'API de búsqueda, bloqueo de asientos, reserva y dashboard. Las rutas viven bajo /api/v1. Cada respuesta lleva x-correlation-id. Un error HTTP responde statusCode, error, message, path, timestamp y correlationId.',
  },
  servers: [{ url: '/' }],
  tags: [
    { name: 'Health' },
    { name: 'Flights' },
    { name: 'Bookings' },
    { name: 'Payments' },
    { name: 'Assistant' },
    { name: 'Admin' },
  ],
  paths: {
    '/api/v1/health': {
      get: operation('Health', 'Proceso vivo', { '200': json('El proceso responde.') }),
    },
    '/api/v1/health/ready': {
      get: operation('Health', 'PostgreSQL responde', {
        '200': json('La base responde.'),
        '503': errorResponse,
      }),
    },
    '/api/v1/flights/deals': {
      get: operation('Flights', 'Tarifas baratas listas para buscar', {
        '200': json('La oferta más barata por destino, saliendo desde Medellín y desde Bogotá.'),
      }),
    },
    '/api/v1/flights': {
      get: operation(
        'Flights',
        'Buscar vuelos de un día',
        {
          '200': json('Ofertas del día.'),
          '400': errorResponse,
        },
        {
          parameters: [
            query('origin', true, 'Código IATA de origen.'),
            query('destination', true, 'Código IATA de destino.'),
            dateQuery,
            query('adults', false, 'Adultos. Por defecto 1.'),
            query('children', false, 'Niños. Por defecto 0.'),
            query('infants', false, 'Bebés. Por defecto 0.'),
          ],
        },
      ),
    },
    '/api/v1/flights/{flightId}/seats': {
      get: operation(
        'Flights',
        'Mapa de asientos',
        { '200': json('Asientos del vuelo.'), '400': errorResponse, '404': errorResponse },
        {
          parameters: [pathParam('flightId'), optionalOwnerHeader],
        },
      ),
    },
    '/api/v1/flights/{flightId}/seats/{seatNumber}/hold': {
      post: operation(
        'Flights',
        'Bloquear un asiento',
        {
          '201': json('Bloqueo creado.'),
          '400': errorResponse,
          '404': errorResponse,
          '409': errorResponse,
        },
        {
          parameters: [pathParam('flightId'), pathParam('seatNumber', 'Asiento, por ejemplo 3B.'), ownerHeader],
          requestBody: body({
            type: 'object',
            properties: { holdId: { type: 'string', format: 'uuid' } },
          }),
        },
      ),
    },
    '/api/v1/holds/{holdId}': {
      delete: operation(
        'Flights',
        'Liberar un bloqueo',
        { '200': json('Bloqueo liberado.'), '400': errorResponse, '404': errorResponse },
        { parameters: [pathParam('holdId'), ownerHeader] },
      ),
    },
    '/api/v1/bookings': {
      post: operation(
        'Bookings',
        'Crear una reserva pendiente de pago',
        { '201': json('Reserva creada. El código sigue oculto.'), '400': errorResponse, '409': errorResponse },
        {
          parameters: [ownerHeader],
          requestBody: body({
            type: 'object',
            required: ['holdId', 'contactEmail', 'countryCode', 'contactPhone', 'passengers'],
            properties: {
              holdId: { type: 'string', format: 'uuid' },
              contactEmail: { type: 'string', format: 'email' },
              countryCode: { type: 'string' },
              contactPhone: { type: 'string' },
              passengers: { type: 'array', items: { type: 'object' } },
            },
          }),
        },
      ),
    },
    '/api/v1/bookings/lookup': {
      get: operation(
        'Bookings',
        'Consultar una reserva confirmada',
        { '200': json('Reserva confirmada.'), '400': errorResponse, '404': errorResponse },
        { parameters: [query('code', true, 'Código de 6 caracteres.'), query('email', true, 'Correo de contacto.')] },
      ),
    },
    '/api/v1/bookings/lookup/ticket.pdf': {
      get: operation(
        'Bookings',
        'Descargar el PDF de una reserva confirmada',
        { '200': pdf(), '400': errorResponse, '404': errorResponse },
        { parameters: [query('code', true, 'Código de 6 caracteres.'), query('email', true, 'Correo de contacto.')] },
      ),
    },
    '/api/v1/bookings/{id}': {
      get: operation(
        'Bookings',
        'Leer una reserva del dueño',
        { '200': json('Reserva.'), '400': errorResponse, '404': errorResponse },
        { parameters: [pathParam('id'), ownerHeader] },
      ),
    },
    '/api/v1/bookings/{id}/ticket.pdf': {
      get: operation(
        'Bookings',
        'Descargar el PDF de una reserva confirmada del dueño',
        { '200': pdf(), '400': errorResponse, '404': errorResponse },
        { parameters: [pathParam('id'), ownerHeader] },
      ),
    },
    '/api/v1/bookings/{id}/confirm': {
      post: operation(
        'Bookings',
        'Confirmar el pago',
        {
          '201': json('Reserva confirmada o pago rechazado.'),
          '400': errorResponse,
          '404': errorResponse,
          '409': errorResponse,
          '503': errorResponse,
        },
        {
          parameters: [pathParam('id'), ownerHeader],
          requestBody: body({
            type: 'object',
            required: ['idempotencyKey'],
            properties: {
              idempotencyKey: { type: 'string', format: 'uuid' },
              outcome: { type: 'string', enum: ['APPROVED', 'DECLINED'] },
              acceptedTerms: { type: 'boolean' },
            },
          }),
        },
      ),
    },
    '/api/v1/payments/config': {
      get: operation('Payments', 'Proveedor de pago activo', { '200': json('Configuración pública del pago.') }),
    },
    '/api/v1/payments/wompi/events': {
      post: operation(
        'Payments',
        'Evento de Wompi',
        { '201': json('Evento recibido.'), '401': errorResponse },
        {
          parameters: [
            {
              name: 'x-event-checksum',
              in: 'header',
              required: false,
              schema: { type: 'string' },
            },
          ],
          requestBody: body({ type: 'object' }),
        },
      ),
    },
    '/api/v1/assistant': {
      get: operation('Assistant', 'Estado del asistente', { '200': json('Si el asistente está encendido.') }),
    },
    '/api/v1/assistant/search': {
      post: operation(
        'Assistant',
        'Buscar vuelos a partir de un texto',
        { '201': json('Búsqueda interpretada.'), '400': errorResponse, '503': errorResponse },
        {
          requestBody: body({
            type: 'object',
            required: ['text'],
            properties: { text: { type: 'string', minLength: 3, maxLength: 400 } },
          }),
        },
      ),
    },
    '/api/v1/admin/session': {
      post: operation(
        'Admin',
        'Iniciar sesión del dashboard',
        { '201': json('Token de sesión.'), '400': errorResponse, '401': errorResponse, '429': errorResponse, '503': errorResponse },
        {
          requestBody: body({
            type: 'object',
            required: ['username', 'password'],
            properties: {
              username: { type: 'string' },
              password: { type: 'string', format: 'password' },
            },
          }),
        },
      ),
    },
    '/api/v1/admin/flights': {
      get: adminGet('Ocupación del día', [dateQuery]),
    },
    '/api/v1/admin/flights/{flightId}': {
      get: adminGet('Detalle de un vuelo', [pathParam('flightId')]),
    },
    '/api/v1/admin/flights/{flightId}/metrics': {
      get: adminGet('Métricas de un vuelo', [pathParam('flightId')]),
    },
    '/api/v1/admin/flights/{flightId}/status': {
      post: operation(
        'Admin',
        'Cambiar el estado de un vuelo',
        {
          '201': json('Métricas después del cambio.'),
          '400': errorResponse,
          '401': errorResponse,
          '404': errorResponse,
          '409': errorResponse,
        },
        {
          security: [{ adminBearer: [] }],
          parameters: [pathParam('flightId')],
          requestBody: body({
            type: 'object',
            required: ['status'],
            properties: { status: { type: 'string', enum: ['DELAYED', 'CANCELLED', 'SCHEDULED'] } },
          }),
        },
      ),
    },
    '/api/v1/admin/activity': {
      get: adminGet('Actividad reciente'),
    },
    '/api/v1/admin/charts': {
      get: adminGet('Gráficas del día', [dateQuery]),
    },
    '/api/v1/admin/settings': {
      get: adminGet('Duración de los bloqueos nuevos'),
    },
    '/api/v1/admin/settings/hold-duration': {
      put: operation(
        'Admin',
        'Cambiar la duración de los bloqueos nuevos',
        { '200': json('Duración guardada.'), '400': errorResponse, '401': errorResponse },
        {
          security: [{ adminBearer: [] }],
          requestBody: body({
            type: 'object',
            required: ['seatHoldSeconds'],
            properties: { seatHoldSeconds: { type: 'integer', minimum: 60, maximum: 1800 } },
          }),
        },
      ),
    },
    '/api/v1/admin/bookings': {
      get: adminGet('Reservas del día', [
        dateQuery,
        query('status', false, 'DRAFT, PENDING_PAYMENT, CONFIRMED, EXPIRED o CANCELLED.'),
      ]),
    },
    '/api/v1/admin/payments': {
      get: adminGet('Pagos del día', [
        dateQuery,
        query('status', false, 'PENDING, APPROVED, DECLINED, FAILED, REFUND_PENDING o REFUNDED.'),
      ]),
    },
  },
  components: {
    securitySchemes: {
      adminBearer: { type: 'http', scheme: 'bearer' },
    },
    schemas: {
      ApiError: {
        type: 'object',
        required: ['statusCode', 'error', 'message', 'path', 'timestamp'],
        properties: {
          statusCode: { type: 'integer' },
          error: { type: 'string' },
          message: { type: 'string' },
          path: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
          correlationId: { type: 'string' },
          database: { type: 'string', enum: ['down'] },
        },
      },
    },
  },
};

function operation(
  tag: string,
  summary: string,
  responses: ResponsesObject,
  extra: Partial<OperationObject> = {},
): OperationObject {
  return { tags: [tag], summary, responses, ...extra };
}

function adminGet(summary: string, parameters: ParameterObject[] = []): OperationObject {
  return operation(
    'Admin',
    summary,
    { '200': json(summary), '400': errorResponse, '401': errorResponse },
    { security: [{ adminBearer: [] }], parameters },
  );
}

function json(description: string): ResponsesObject[string] {
  return { description };
}

function pdf(): ResponsesObject[string] {
  return {
    description: 'PDF del boleto.',
    content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
  };
}

function body(schema: Record<string, unknown>): RequestBodyObject {
  return { required: true, content: { 'application/json': { schema } } };
}

function query(name: string, required: boolean, description: string): ParameterObject {
  return { name, in: 'query', required, description, schema: { type: 'string' } };
}

function pathParam(name: string, description = 'Identificador UUID.'): ParameterObject {
  return { name, in: 'path', required: true, description, schema: { type: 'string' } };
}
