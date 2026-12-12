import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { loadEnv } from './config/env';
import { useApiDocs } from './http/api-docs';
import { useCorrelationId } from './http/correlation';
import { useSecurityHeaders } from './http/security-headers';
import { CorsIoAdapter } from './modules/realtime/cors-io.adapter';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  useSecurityHeaders(app);
  useCorrelationId(app);
  app.useWebSocketAdapter(new CorsIoAdapter(app, env.CORS_ORIGIN));
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    exposedHeaders: ['x-correlation-id'],
  });
  useApiDocs(app);
  await app.listen(env.PORT);
}

void bootstrap();
