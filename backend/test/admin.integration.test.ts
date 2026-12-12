import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { readAdminSettings } from '../src/modules/dashboard/admin-auth';
import { createApp } from './create-app';

describe('admin session', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('hides occupancy until the demo admin signs in', async () => {
    const settings = readAdminSettings();
    if (!settings.configured) throw new Error('Admin auth is not configured');
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(
      new Date(),
    );

    const open = await request(app.getHttpServer()).get('/api/v1/admin/flights').query({
      date: today,
    });
    expect(open.status).toBe(401);

    const denied = await request(app.getHttpServer())
      .post('/api/v1/admin/session')
      .send({ username: settings.user, password: 'wrong-password' });
    expect(denied.status).toBe(401);

    const session = await request(app.getHttpServer())
      .post('/api/v1/admin/session')
      .send({ username: settings.user, password: settings.password });
    expect(session.status).toBe(201);
    expect(typeof session.body.token).toBe('string');

    const listed = await request(app.getHttpServer())
      .get('/api/v1/admin/flights')
      .query({ date: today })
      .set('authorization', `Bearer ${session.body.token}`);
    expect(listed.status).toBe(200);
    expect(Array.isArray(listed.body)).toBe(true);
  });
});
