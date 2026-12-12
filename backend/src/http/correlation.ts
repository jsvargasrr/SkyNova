import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export const correlationHeader = 'x-correlation-id';

const correlationPattern = /^[A-Za-z0-9._-]{8,128}$/;

type CorrelatedRequest = Request & { correlationId?: string };

export function useCorrelationId(app: INestApplication): void {
  app.use((request: Request, response: Response, next: NextFunction) => {
    const id = readIncoming(request.headers[correlationHeader]) ?? randomUUID();
    (request as CorrelatedRequest).correlationId = id;
    response.setHeader(correlationHeader, id);
    next();
  });
}

export function correlationIdOf(request: Request): string | undefined {
  return (request as CorrelatedRequest).correlationId;
}

function readIncoming(value: string | string[] | undefined): string | undefined {
  if (typeof value !== 'string') return undefined;
  return correlationPattern.test(value) ? value : undefined;
}
