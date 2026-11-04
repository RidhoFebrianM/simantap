import { defineConfig } from 'vitest/config';

// Test API memakai database SQLite terpisah (prisma/test.db) yang di-reset tiap run.
export const TEST_ENV = { DATABASE_URL: 'file:./test.db', SESSION_SECRET: 'test-secret', DEMO_MODE: 'false', UPLOAD_DIR: './uploads-test', MAX_UPLOAD_MB: '1' };

export default defineConfig({
  test: {
    include: ['packages/**/*.test.ts', 'apps/**/*.test.ts'],
    env: TEST_ENV,
    globalSetup: ['./apps/server/src/test/global-setup.ts'],
    // Semua file test API berbagi satu DB test; jalankan berurutan agar hitungan (badge, antrean) tidak saling ganggu.
    fileParallelism: false,
  },
});
