import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { prisma } from '../lib/prisma';
import { app, createUser, loginAs, PASSWORD } from '../test/helpers';

describe('auth', () => {
  it('TC-01: password salah → 401 pesan umum, tanpa cookie', async () => {
    const u = await createUser('OPERATOR');
    const r = await request(app).post('/api/auth/login').send({ identifier: u.email, password: 'salah-sekali' });
    expect(r.status).toBe(401);
    expect(r.body.error).toBe('Email/NIP atau password salah');
    expect(r.headers['set-cookie']).toBeUndefined();
    const r2 = await request(app).post('/api/auth/login').send({ identifier: 'tidak-ada@example.com', password: 'x' });
    expect(r2.body.error).toBe(r.body.error);
  });

  it('login dengan NIP maupun email (huruf besar), cookie httpOnly; tanpa passwordHash', async () => {
    const u = await createUser('AKUNTANSI');
    for (const identifier of [u.nip, u.email.toUpperCase()]) {
      const r = await request(app).post('/api/auth/login').send({ identifier, password: PASSWORD });
      expect(r.status).toBe(200);
      expect(r.headers['set-cookie'][0]).toMatch(/simantap_sid=.+HttpOnly.*SameSite=Lax/i);
      expect(r.body.user.passwordHash).toBeUndefined();
    }
  });

  it('akun nonaktif tidak bisa login', async () => {
    const u = await createUser('OPERATOR', { isActive: false });
    const r = await request(app).post('/api/auth/login').send({ identifier: u.email, password: PASSWORD });
    expect(r.status).toBe(401);
  });

  it('input kosong → 400', async () => {
    const r = await request(app).post('/api/auth/login').send({ identifier: '', password: '' });
    expect(r.status).toBe(400);
  });

  it('me → profil + config; setelah logout → 401', async () => {
    const { agent, user } = await loginAs('MANAJEMEN');
    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(user.id);
    expect(me.body.config.syncIntervalMs).toBeGreaterThan(0);
    expect((await agent.post('/api/auth/logout')).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
    expect((await agent.get('/api/sync/version')).status).toBe(401);
  });

  it('tanpa sesi → 401 di endpoint terlindungi', async () => {
    for (const path of ['/api/auth/me', '/api/dashboard/summary', '/api/notifications', '/api/materials', '/api/sync/version']) {
      expect((await request(app).get(path)).status).toBe(401);
    }
  });

  it('FR-AUTH-03: percobaan ke-6 → 429', async () => {
    const u = await createUser('OPERATOR');
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post('/api/auth/login').send({ identifier: u.email, password: 'salah' })).status).toBe(401);
    }
    const r = await request(app).post('/api/auth/login').send({ identifier: u.email, password: PASSWORD });
    expect(r.status).toBe(429);
  });

  it('wajib ganti password: endpoint lain 403 sampai password diganti', async () => {
    const { agent } = await loginAs('OPERATOR', { mustChangePassword: true });
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await agent.get('/api/dashboard/summary')).status).toBe(403);

    const bad = await agent.post('/api/auth/change-password').send({ oldPassword: 'salah', newPassword: 'baru-12345' });
    expect(bad.status).toBe(400);
    const short = await agent.post('/api/auth/change-password').send({ oldPassword: PASSWORD, newPassword: 'pendek' });
    expect(short.status).toBe(400);

    const ok = await agent.post('/api/auth/change-password').send({ oldPassword: PASSWORD, newPassword: 'baru-12345' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.mustChangePassword).toBe(false);
    expect((await agent.get('/api/dashboard/summary')).status).toBe(200);
  });

  it('ganti password mencabut sesi perangkat lain', async () => {
    const { agent, user } = await loginAs('ADMIN');
    const other = request.agent(app);
    await other.post('/api/auth/login').send({ identifier: user.email, password: PASSWORD });
    expect((await other.get('/api/auth/me')).status).toBe(200);
    await agent.post('/api/auth/change-password').send({ oldPassword: PASSWORD, newPassword: 'baru-12345' });
    expect((await other.get('/api/auth/me')).status).toBe(401);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
  });

  it('sesi kedaluwarsa → 401', async () => {
    const { agent, user } = await loginAs('OPERATOR');
    await prisma.session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('CSRF: POST dengan Origin asing → 403', async () => {
    const { agent } = await loginAs('OPERATOR');
    const r = await agent.post('/api/notifications/read-all').set('Origin', 'https://evil.example');
    expect(r.status).toBe(403);
  });

  it('CSRF: Origin = X-Forwarded-Host (lewat proxy dev) → diterima', async () => {
    const u = await createUser('OPERATOR');
    const r = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('X-Forwarded-Host', 'localhost:5173')
      .send({ identifier: u.email, password: PASSWORD });
    expect(r.status).toBe(200);
  });
});
