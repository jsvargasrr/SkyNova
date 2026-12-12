import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { correlationIdOf, useCorrelationId } from '../src/http/correlation';

describe('correlation id', () => {
  it('reuses a valid header and replaces an invalid one', () => {
    const kept = run('demo-trace-01');
    expect(kept.id).toBe('demo-trace-01');
    expect(kept.header).toBe('demo-trace-01');

    const replaced = run('bad id');
    expect(replaced.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(replaced.header).toBe(replaced.id);
  });
});

function run(incoming: string): { id: string | undefined; header: string | undefined } {
  let middleware:
    | ((request: Request, response: Response, next: NextFunction) => void)
    | undefined;
  const app = {
    use(handler: (request: Request, response: Response, next: NextFunction) => void) {
      middleware = handler;
    },
  } as unknown as INestApplication;
  useCorrelationId(app);
  if (!middleware) throw new Error('Correlation middleware was not registered');

  const request = { headers: { 'x-correlation-id': incoming } } as unknown as Request;
  let header: string | undefined;
  const response = {
    setHeader(name: string, value: string) {
      if (name === 'x-correlation-id') header = value;
    },
  } as unknown as Response;
  middleware(request, response, () => undefined);
  return { id: correlationIdOf(request), header };
}
