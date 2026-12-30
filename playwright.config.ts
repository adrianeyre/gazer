import { defineConfig, devices } from '@playwright/test'

/**
 * Smoke tests in one browser, against the last builds (PRD 9). Run `pnpm build` and
 * `pnpm build:public` first.
 */
export default defineConfig({
  testDir: 'e2e',
  outputDir: 'node_modules/.cache/playwright',
  // A CI machine draws in software, on few cores.
  timeout: 120_000,
  // Pictures and models take a while to draw without a graphics card on a busy computer.
  expect: { timeout: 15_000 },
  // Each test has a browser window of its own, so they need not wait for each other.
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  // A test that passes only sometimes should be mended, not tried again.
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    // A machine without a graphics card draws WebGL in software.
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    timezoneId: 'Europe/London',
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'site',
      testMatch: ['smoke.spec.ts', 'cameras.spec.ts', 'quiz.spec.ts'],
      use: { baseURL: 'http://localhost:5211' },
    },
    { name: 'public', testMatch: 'public.spec.ts', use: { baseURL: 'http://localhost:5212' } },
  ],
  webServer: [
    { command: 'pnpm preview', url: 'http://localhost:5211' },
    { command: 'pnpm preview:public', url: 'http://localhost:5212' },
  ],
})
