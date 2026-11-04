import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { TEST_ENV } from '../../../../vitest.config';

// Database test selalu dibuat ulang dari nol; path tetap (prisma/test.db) agar tidak pernah menyentuh dev.db.
export default function setup() {
  const prismaDir = resolve(import.meta.dirname, '../../../../prisma');
  for (const f of ['test.db', 'test.db-journal']) rmSync(resolve(prismaDir, f), { force: true });
  rmSync(resolve(prismaDir, '../uploads-test'), { recursive: true, force: true });
  execSync('npx prisma db push --skip-generate', { env: { ...process.env, ...TEST_ENV }, stdio: 'pipe' });
}
