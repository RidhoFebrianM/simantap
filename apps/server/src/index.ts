import { env } from './env';
import { createApp } from './app';

createApp().listen(env.port, () => {
  console.log(`SIMANTAP server berjalan di http://localhost:${env.port}`);
});
