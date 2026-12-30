import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: { channel: 'msedge', baseURL: 'http://localhost:5173', viewport: { width: 390, height: 844 }, actionTimeout: 10_000, trace: 'retain-on-failure' },
  webServer: { command: 'npx vite --port 5173 --strictPort', url: 'http://localhost:5173', reuseExistingServer: false, env: { VITE_USE_EMULATORS: 'true' } },
})
