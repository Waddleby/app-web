import { defineConfig, devices } from '@playwright/test'

// The tests build the page themselves, away from `dist`, which only a release changes.
const out = 'node_modules/.e2e', address = 'http://127.0.0.1:4173'
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: process.env.E2E_URL ?? address,
    locale: 'en-GB', timezoneId: 'Europe/Zurich', trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: process.env.E2E_URL ? undefined : { command: `npx vite build --outDir ${out} --emptyOutDir && npx vite preview --outDir ${out} --host 127.0.0.1 --port 4173 --strictPort`, url: address },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true }, grep: /@phone/ },
  ],
})
