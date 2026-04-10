import { test } from '@playwright/test';

test('verify unusually.webflow.io download preview', async ({ page }) => {
  // Go directly to the preview URL
  await page.goto('http://localhost:6260/api/downloader/preview?taskId=dl-1766898080836-rrd2elf');
  await page.waitForTimeout(5000);

  // Take screenshot
  await page.screenshot({ path: 'temp-ing/unusually-preview.png', fullPage: true });
  console.log('Screenshot saved to temp-ing/unusually-preview.png');

  // Wait a bit more to see the result
  await page.waitForTimeout(3000);
});
