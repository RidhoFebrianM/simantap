import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { env, ROOT_DIR } from './env';
import { checkOrigin, loadSession, requireAuth } from './middleware/auth';
import { errorHandler, notFound } from './middleware/error';
import { authRouter } from './routes/auth';
import { activityLogsRouter } from './routes/activity-logs';
import { dashboardRouter } from './routes/dashboard';
import { filesRouter } from './routes/files';
import { healthRouter } from './routes/health';
import { masterRouter } from './routes/master';
import { materialsRouter } from './routes/materials';
import { notificationsRouter } from './routes/notifications';
import { syncRouter } from './routes/sync';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy);
  // blob: dibutuhkan untuk pratinjau foto sebelum diunggah (URL.createObjectURL).
  app.use(helmet({ contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'data:', 'blob:'] } } }));
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();
  api.use(checkOrigin, loadSession);
  // Publik: health & login. auth router menjaga /me, /logout, /change-password sendiri.
  api.use(healthRouter);
  api.use('/auth', authRouter);
  // Semua di bawah ini wajib sesi (BR-10: pelaku selalu req.user).
  api.use(requireAuth);
  api.use('/dashboard', dashboardRouter);
  api.use('/activity-logs', activityLogsRouter);
  api.use('/materials', materialsRouter);
  api.use('/files', filesRouter);
  api.use(masterRouter);
  api.use('/notifications', notificationsRouter);
  api.use('/sync', syncRouter);
  api.use(notFound);
  app.use('/api', api);

  // Produksi: server yang sama menyajikan hasil build frontend (SPA fallback).
  const webDist = resolve(ROOT_DIR, 'apps/web/dist');
  if (env.isProd && existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('/{*path}', (_req, res) => res.sendFile(resolve(webDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
