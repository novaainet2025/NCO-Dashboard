import { defineConfig, devices } from '@playwright/test';
import os from 'os';

/**
 * Playwright E2E Test Configuration
 * NCO Dashboard - Phase 1 Integration Tests
 *
 * Optimized for WSL2 environment:
 * - Limited workers to prevent /dev/shm exhaustion
 * - Chrome args to disable dev-shm-usage
 * - Faster wait conditions
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Limit workers to prevent WSL2 memory issues (default: CPU cores)
  workers: process.env.CI ? 1 : Math.min(4, os.cpus().length),
  reporter: 'html',
  // Global timeout for each test (30s)
  timeout: 30000,

  use: {
    baseURL: 'http://localhost:6260',
    // Only trace on retry to save resources
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Disable video by default (major performance drain on WSL2)
    video: 'off',
    actionTimeout: 30000,
    // WSL2-optimized Chrome launch options
    launchOptions: {
      args: [
        '--disable-dev-shm-usage',    // Critical for WSL2 /dev/shm limits
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-gpu',               // GPU not available in WSL2
      ],
    },
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Firefox and WebKit can be enabled after installing browsers:
    // npx playwright install firefox webkit
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
  ],

  // 서버 대기 생략: PLAYWRIGHT_SKIP_WEBSERVER=1 이면 webServer 미사용 (이미 떠 있는 서버 사용)
  ...(process.env.PLAYWRIGHT_SKIP_WEBSERVER !== '1' && {
    webServer: {
      command: 'npm run dev',
      url: 'http://localhost:6260',
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
    },
  }),
});
