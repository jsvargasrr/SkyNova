import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { useSecurityHeaders } from '../src/http/security-headers';

export async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  useSecurityHeaders(app);
  app.setGlobalPrefix('api/v1');
  await app.init();
  return app;
}
