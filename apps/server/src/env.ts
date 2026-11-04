import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import dotenv from 'dotenv';

// cwd bisa apps/server (skrip workspace) atau root (vitest); .env ada di root repo.
const findRoot = (dir: string): string =>
  existsSync(resolve(dir, 'prisma/schema.prisma')) || dirname(dir) === dir ? dir : findRoot(dirname(dir));
export const ROOT_DIR = findRoot(process.cwd());
dotenv.config({ path: resolve(ROOT_DIR, '.env'), quiet: true });

const isProd = process.env.NODE_ENV === 'production';
if (isProd && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
  throw new Error('SESSION_SECRET wajib diisi (min. 32 karakter) di produksi');
}

export const env = {
  isProd,
  port: Number(process.env.PORT ?? 3000),
  sessionSecret: process.env.SESSION_SECRET ?? 'dev-only-secret',
  uploadDir: resolve(ROOT_DIR, process.env.UPLOAD_DIR ?? './uploads'),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB ?? 10),
  syncIntervalMs: Number(process.env.SYNC_INTERVAL_MS ?? 10000),
  demoMode: process.env.DEMO_MODE === 'true',
  // Isi jumlah hop (mis. 1) bila di belakang reverse proxy, agar req.ip (rate limit login) = IP klien asli.
  trustProxy: Number(process.env.TRUST_PROXY) || false,
};
