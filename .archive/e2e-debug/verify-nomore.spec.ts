import { test, expect } from '@playwright/test';

test('nomore-agency site loads with styles', async ({ page }) => {
  await page.goto('http://localhost:8100');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Take screenshot
  await page.screenshot({
    path: 'temp-ing/nomore-verify-1-main.png',
    fullPage: false,
  });

  // Check if CSS is loaded by checking for styled elements
  const body = page.locator('body');
  const bgColor = await body.evaluate((el) => window.getComputedStyle(el).backgroundColor);
  console.log('Body background color:', bgColor);

  // Check for navigation
  const nav = page.locator('nav, .navbar, [class*="nav"]').first();
  if ((await nav.count()) > 0) {
    console.log('Navigation found');
  }

  // Check for images
  const images = await page.locator('img').count();
  console.log('Images found:', images);

  // Take fullpage screenshot
  await page.screenshot({
    path: 'temp-ing/nomore-verify-2-fullpage.png',
    fullPage: true,
  });

  console.log('Screenshots saved');
});
