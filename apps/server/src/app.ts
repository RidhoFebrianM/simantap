import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { env, ROOT_DIR } from './env';
import { errorHandler, notFound } from './middleware/error';
import { healthRouter } from './routes/health';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();
  api.use(healthRouter);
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
