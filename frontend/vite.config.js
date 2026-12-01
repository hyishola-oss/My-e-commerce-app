import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  // Railway serves the built site on its own host/port; allow any host header.
  preview: { allowedHosts: true },
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost:5173' } },
    globals: true,
    setupFiles: ['./tests/setup.js'],
    exclude: ['node_modules/**', 'dist/**', 'tests-int/**'],
  },
});
