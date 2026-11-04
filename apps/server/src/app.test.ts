import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app, loginAs } from './test/helpers';

describe('API dasar', () => {
  it('GET /api/health → ok (publik)', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ok');
  });
  it('endpoint tak dikenal: tanpa sesi 401, dengan sesi 404 berformat { error }', async () => {
    expect((await request(app).get('/api/tidak-ada')).status).toBe(401);
    const { agent } = await loginAs('OPERATOR');
    const r = await agent.get('/api/tidak-ada');
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: 'Endpoint tidak ditemukan' });
  });
  it('JSON rusak → 400', async () => {
    const r = await request(app).post('/api/auth/login').set('content-type', 'application/json').send('{rusak');
    expect(r.status).toBe(400);
  });
});
