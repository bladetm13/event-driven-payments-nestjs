import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { APP_NAME } from './src/shared/constants.ts';

// In Docker the backend is reachable as http://backend:3000.
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:3000';

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

// index.html shows the app name before JS loads. It comes from src/shared/constants.ts, so the
// name is set in one place; every %APP_NAME% in index.html is replaced at dev and build time.
function appName(): Plugin {
  const escaped = APP_NAME.replace(/[&<>"]/g, (char) => HTML_ESCAPES[char] ?? char);
  return {
    name: 'app-name',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replaceAll('%APP_NAME%', escaped) },
  };
}

export default defineConfig({
  plugins: [appName(), react(), tailwindcss()],
  // `@/*` paths come from the tsconfig files, where the shadcn CLI also reads them.
  resolve: { tsconfigPaths: true },
  server: {
    host: true,
    port: 5173,
    // Docker service name used by the Playwright container.
    allowedHosts: ['frontend'],
    // The browser calls the API on the same origin; Vite forwards it to the backend.
    proxy: {
      '/api': apiTarget,
      '/health': apiTarget,
      // API reference (Scalar) and the raw contract, served by the backend.
      '/api-doc': apiTarget,
      '/openapi.json': apiTarget,
    },
  },
  test: {
    // Unit tests only. Scenario tests in acceptance-tests/ run with Playwright.
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
  },
});
