import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, 'src') },
    },
    server: {
      port: 5173,
      // The shared business-logic package lives one level up.
      fs: { allow: ['..'] },
      // Same-origin API in development keeps the httpOnly auth cookie first-party.
      proxy: { '/api': { target: env.VITE_API_PROXY ?? 'http://localhost:5000', changeOrigin: true } },
    },
    build: {
      rollupOptions: {
        output: {
          // Vite 8 (Rolldown) takes a function: long-lived vendor code gets its own cache-friendly chunks.
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/[\/](react|react-dom|react-router|react-router-dom|scheduler)[\/]/.test(id)) return 'react';
            if (/[\/](@tanstack|axios)[\/]/.test(id)) return 'query';
            return undefined;
          },
        },
      },
    },
  };
});
