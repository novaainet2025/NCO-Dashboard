import { test } from '@playwright/test';

test('capture dashboard with task table', async ({ page }) => {
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  // Full page screenshot
  await page.screenshot({
    path: 'temp-ing/dashboard-full-scroll.png',
    fullPage: true
  });

  // Scroll to bottom
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: 'temp-ing/dashboard-bottom.png',
    fullPage: true
  });
});
