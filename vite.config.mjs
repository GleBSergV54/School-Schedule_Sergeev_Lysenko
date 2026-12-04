import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { handleApi } from './server/handleApi.mjs';

function homeworkApi() {
  return {
    name: 'lyceum-homework-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        handleApi(req, res)
          .then((handled) => {
            if (!handled) next();
          })
          .catch((error) => {
            console.error(error);
            if (!res.headersSent) {
              res.statusCode = 500;
              res.setHeader('content-type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Ошибка базы' }));
            }
          });
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        handleApi(req, res)
          .then((handled) => {
            if (!handled) next();
          })
          .catch(() => {
            if (!res.headersSent) {
              res.statusCode = 500;
              res.end();
            }
          });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), homeworkApi()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});
