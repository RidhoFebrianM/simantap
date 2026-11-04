import { defineConfig } from 'tsup';

// shared berupa sumber TS, jadi ikut di-bundle; dependency lain tetap dari node_modules.
export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node20',
  clean: true,
  noExternal: ['@simantap/shared'],
});
