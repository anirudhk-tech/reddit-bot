import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Frontend on :5173, backend on :3000. All /api/* calls are proxied to Express,
// so the browser only ever talks to one origin and there are no CORS headaches.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
