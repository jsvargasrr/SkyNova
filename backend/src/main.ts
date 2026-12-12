import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadEnv } from './config/env';
import { useSecurityHeaders } from './http/security-headers';
import { CorsIoAdapter } from './modules/realtime/cors-io.adapter';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  const app = await NestFactory.create(AppModule);
  useSecurityHeaders(app);
  app.useWebSocketAdapter(new CorsIoAdapter(app, env.CORS_ORIGIN));
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: env.CORS_ORIGIN, credentials: true });
  await app.listen(env.PORT);
}

void bootstrap();
