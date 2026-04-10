import { test, expect } from '@playwright/test';

test('check download tasks status', async ({ page }) => {
  await page.goto('http://localhost:6260/downloads');
  await page.waitForTimeout(3000);

  // Take screenshot
  await page.screenshot({ path: 'temp-ing/downloads-check.png', fullPage: true });

  // Get page content
  const content = await page.textContent('body');
  console.log('Page loaded');

  // Check status
  const hasRunning =
    content?.includes('crawling') ||
    content?.includes('initializing') ||
    content?.includes('comparing');
  console.log(`Has in-progress tasks: ${hasRunning}`);

  // Keep browser open for viewing
  await page.waitForTimeout(10000);
});
