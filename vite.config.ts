import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [
    react(),
    {
      // In development, /app serves the app page, as it does in production.
      name: 'app-route',
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url && /^\/app\/?(\?.*)?$/.test(req.url)) req.url = req.url.replace(/^\/app\/?/, '/app.html');
          if (req.url && /^\/privacy\/?(\?.*)?$/.test(req.url)) req.url = '/privacy.html';
          next();
        });
      },
    },
  ],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        landing: resolve(__dirname, 'index.html'),
        app: resolve(__dirname, 'app.html'),
      },
      output: {
        // Firebase is large and changes rarely; keep it in its own cached file.
        manualChunks: { firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'] },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/healthz': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
});
