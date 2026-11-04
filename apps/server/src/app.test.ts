import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app';

describe('API dasar', () => {
  const app = createApp();
  it('GET /api/health → ok', async () => {
    const r = await request(app).get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('ok');
  });
  it('endpoint tak dikenal → 404 berformat { error }', async () => {
    const r = await request(app).get('/api/tidak-ada');
    expect(r.status).toBe(404);
    expect(r.body).toEqual({ error: 'Endpoint tidak ditemukan' });
  });
  it('JSON rusak → 400', async () => {
    const r = await request(app).post('/api/health').set('content-type', 'application/json').send('{rusak');
    expect(r.status).toBe(400);
  });
});
