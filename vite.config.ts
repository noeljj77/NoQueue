import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import vercel from './vercel.json' with { type: 'json' }

/** `vite preview` sends the production headers, so the end-to-end tests cover them. */
const headers = Object.fromEntries(
  (vercel.headers[0]?.headers ?? []).map(({ key, value }) => [
    key,
    // The tests' backend is the local stack.
    value.replace('connect-src', 'connect-src http://127.0.0.1:54321'),
  ]),
)

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
  },
  preview: { headers },
  build: {
    // Fonts stay files: inlined, every visit would download scripts it doesn't show.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
    rolldownOptions: {
      output: {
        // Libraries change rarely: kept apart, browsers keep them across deploys.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
          ],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The catalogue contract is shared with the Edge Functions.
      '@catalog': fileURLToPath(new URL('./supabase/functions/_shared/catalog', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // Unit tests run in sample-preview mode, independent of any local .env.local.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
    // The catalogue adapters are runtime-neutral, so their tests run here too.
    // pgTAP tests (supabase/tests) run with `npx supabase test db`.
    // Hidden folders can hold whole copies of the project.
    exclude: [
      '**/node_modules/**',
      '**/.*/**',
      'dist',
      'supabase/tests/**',
      'e2e/**',
      'test-results/**',
    ],
  },
})
