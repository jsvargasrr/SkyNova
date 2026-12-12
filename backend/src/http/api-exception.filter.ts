import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { ApiError } from '@skynova/shared';
import type { Request, Response } from 'express';
import { correlationIdOf } from './correlation';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') return;
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    const correlationId = correlationIdOf(request);
    if (status >= 500) this.logger.error(`${correlationId ?? 'none'} ${safeLog(exception)}`);

    const body: ApiError = {
      statusCode: status,
      error: readError(exception, status),
      message: readMessage(exception, status),
      path: request.originalUrl || request.url,
      timestamp: new Date().toISOString(),
    };
    if (correlationId) body.correlationId = correlationId;
    const database = readDatabase(exception);
    if (database) body.database = database;
    response.status(status).json(body);
  }
}

function readMessage(exception: unknown, status: number): string {
  if (status === 429) return 'Too Many Requests';
  const message = readField(exception, 'message');
  if (typeof message === 'string' && message.length > 0) return message;
  if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
    return message.join(', ');
  }
  return status >= 500 ? 'Internal server error' : 'Request failed';
}

function readError(exception: unknown, status: number): string {
  if (status === 429) return 'Too Many Requests';
  const error = readField(exception, 'error');
  if (typeof error === 'string' && error.length > 0) return error;
  return errorName(status);
}

function readDatabase(exception: unknown): 'down' | undefined {
  return readField(exception, 'database') === 'down' ? 'down' : undefined;
}

function readField(exception: unknown, field: string): unknown {
  if (!(exception instanceof HttpException)) return undefined;
  const body = exception.getResponse();
  if (typeof body === 'string') return field === 'message' ? body : undefined;
  if (!body || typeof body !== 'object' || !(field in body)) return undefined;
  return (body as Record<string, unknown>)[field];
}

function errorName(status: number): string {
  if (status === 400) return 'Bad Request';
  if (status === 401) return 'Unauthorized';
  if (status === 404) return 'Not Found';
  if (status === 409) return 'Conflict';
  if (status === 429) return 'Too Many Requests';
  if (status === 503) return 'Service Unavailable';
  if (status >= 500) return 'Internal Server Error';
  return 'Error';
}

function safeLog(exception: unknown): string {
  const text = exception instanceof Error ? exception.message : 'Unhandled error';
  return text.replace(/postgresql:\/\/\S+/gi, 'postgresql://redacted');
}
