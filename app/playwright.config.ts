// Tests in real browsers, the size of a phone (A25, step 7.7): Chrome, and
// Safari's engine (WebKit), which every browser on an iPhone runs on. The
// server and the built site run as "npm start" runs them, on their own port
// and with a database of their own, made afresh for every run.
//
//   npx playwright install chromium webkit   once, and after Playwright is updated
//   npm run e2e                              all of them; a report in playwright-report/ when one fails
import { defineConfig, devices } from '@playwright/test'

const PORT = 3100

export default defineConfig({
  testDir: 'e2e',
  // One at a time: the server limits new businesses from one address (6.2), and a phone is slow
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'on-failure' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'he-IL',
    timezoneId: 'Asia/Jerusalem',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      // 360 wide: the narrowest common Android (the iPhone is 390)
      name: 'chrome-phone',
      // E2E_CHANNEL=chrome: the Chrome installed on the machine, where Playwright's own cannot be downloaded
      use: { ...devices['Galaxy S8'], ...(process.env.E2E_CHANNEL && { channel: process.env.E2E_CHANNEL }) },
    },
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
  ],
  webServer: {
    // A database of its own, deleted first: every run starts with no business at all
    command: `node -e "require('fs').rmSync('e2e/.data', { recursive: true, force: true })" && npm run build && node server/src/main.ts`,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: { PORT: String(PORT), DATABASE_PATH: 'e2e/.data/app.db' },
  },
})
