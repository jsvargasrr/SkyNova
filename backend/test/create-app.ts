import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { useApiDocs } from '../src/http/api-docs';
import { useCorrelationId } from '../src/http/correlation';
import { useSecurityHeaders } from '../src/http/security-headers';

export async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  useSecurityHeaders(app);
  useCorrelationId(app);
  app.setGlobalPrefix('api/v1');
  useApiDocs(app);
  await app.init();
  return app;
}
