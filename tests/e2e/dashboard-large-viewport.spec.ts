import { test } from '@playwright/test';

test('dashboard large viewport', async ({ page }) => {
  // Set larger viewport
  await page.setViewportSize({ width: 1920, height: 3000 });
  
  await page.goto('http://localhost:6260/dashboard');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  await page.screenshot({
    path: 'temp-ing/dashboard-large-viewport.png',
    fullPage: true
  });

  // Get scroll height
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  console.log('Document scroll height:', scrollHeight);
});
