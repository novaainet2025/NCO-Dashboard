import { test } from '@playwright/test';

test.setTimeout(30000);

test('viral-sma Preview', async ({ page }) => {
  const previewUrl = 'http://localhost:6260/api/downloader/preview?taskId=dl-1767420492914-oyoi4hp&file=index.html';
  await page.goto(previewUrl);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'temp-ing/viral-sma-preview.png', fullPage: true });
  console.log('Screenshot saved');
});
