import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: `http://localhost:${process.env.PORT ?? 3000}`,
        // Proxy mengganti Host; teruskan host asli agar cek origin (CSRF) di server tetap cocok.
        configure: (proxy) => proxy.on('proxyReq', (req, incoming) => req.setHeader('x-forwarded-host', incoming.headers.host ?? '')),
      },
    },
  },
});
