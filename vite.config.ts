import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json';

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: true,
    port: 12000,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:12001', changeOrigin: true },
      '/preview': { target: 'http://127.0.0.1:12001', changeOrigin: true },
      '/ws': { target: 'ws://127.0.0.1:12001', ws: true, changeOrigin: true },
    },
  },
  preview: { host: true, allowedHosts: true, port: 12000 },
  build: { target: 'es2020' },
});
