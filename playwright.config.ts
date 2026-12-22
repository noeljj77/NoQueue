import { defineConfig } from '@playwright/test'
import { localStack } from './e2e/stack.ts'

const { url, anonKey } = localStack()
/** Set another to run two parts of the suite side by side. */
const PORT = Number(process.env.E2E_PORT ?? 4199)
const BUILD = `test-results/app-${PORT}`
const browser = process.env.E2E_BROWSER as 'firefox' | 'webkit' | undefined

/**
 * End-to-end tests: the production build in a real browser, against the LOCAL
 * Supabase stack with accounts made for the run. Uses the installed Edge
 * (or set E2E_CHANNEL=chrome), so nothing is downloaded.
 */
export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/stack.ts',
  outputDir: `test-results/run-${PORT}`,
  // One worker: the tests share a catalogue and a rate-limited provider.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${PORT}`,
    ...(browser ? { browserName: browser } : { channel: process.env.E2E_CHANNEL ?? 'msedge' }),
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
  },
  webServer: {
    command: `npx vite build --outDir ${BUILD} --emptyOutDir && npx vite preview --outDir ${BUILD} --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anonKey },
  },
})
