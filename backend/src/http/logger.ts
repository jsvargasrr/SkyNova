import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import type { Request } from 'express';
import { correlationIdOf } from './correlation';

const levels = new Set(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);

export const loggerParams: Params = {
  pinoHttp: {
    level: logLevel(),
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.headers["x-skynova-owner"]',
        'req.headers["x-event-checksum"]',
      ],
      censor: '[redacted]',
    },
    customProps: (req, res) => {
      const correlationId = correlationOf(req, res);
      return correlationId ? { correlationId } : {};
    },
    genReqId: (req, res) => correlationOf(req, res) ?? 'none',
    autoLogging: {
      ignore: (req) => skipRequestLog(req),
    },
  },
};

function logLevel(): string {
  const value = process.env.LOG_LEVEL?.trim().toLowerCase();
  return value && levels.has(value) ? value : 'info';
}

function correlationOf(req: IncomingMessage, res: ServerResponse): string | undefined {
  const fromRequest = correlationIdOf(req as Request);
  if (fromRequest) return fromRequest;
  const header = res.getHeader('x-correlation-id');
  return typeof header === 'string' && header.length > 0 ? header : undefined;
}

function skipRequestLog(req: IncomingMessage): boolean {
  const path = (req.url ?? '').split('?')[0] ?? '';
  return (
    path === '/api/v1/health' ||
    path === '/api/v1/health/ready' ||
    path === '/api/docs' ||
    path === '/api/docs-json' ||
    path.startsWith('/api/docs/')
  );
}
