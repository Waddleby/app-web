import { defineConfig, devices } from '@playwright/test'

// Screenshots are compared in the pinned Linux container used by CI. See README.
const external = process.env.E2E_URL
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  snapshotPathTemplate: (process.env.E2E_SCREENS ?? 'e2e/screens') + '/{projectName}-{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixels: 60 } },
  use: {
    baseURL: external ?? 'http://127.0.0.1:4173',
    locale: 'en-GB', timezoneId: 'Europe/Zurich', trace: 'retain-on-failure',
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: external ? undefined : { command: 'npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, grepInvert: /@phone-only/ },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true }, grep: /@phone/ },
  ],
})
