import { test } from '@playwright/test';

test.setTimeout(15000);

test('Quick Dashboard Check', async ({ page }) => {
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/quick-check-dashboard.png', fullPage: true });
  console.log('Dashboard screenshot saved');
});
