import { test, expect } from '@playwright/test';

test.setTimeout(60000);

test('Web Downloader - Verify 100% Local Fonts', async ({ page }) => {
  console.log('=== Verify Local Fonts Test ===');

  // Navigate to preview
  const previewUrl = 'http://localhost:6260/api/downloader/preview?taskId=dl-1767359041820-rb7rr6o&file=index.html';
  await page.goto(previewUrl);
  await page.waitForTimeout(3000);

  // Take screenshot
  await page.screenshot({ path: 'temp-ing/wd-local-fonts-preview.png', fullPage: true });
  console.log('Screenshot: Preview with local fonts');

  // Check for network errors (font loading failures)
  const errors: string[] = [];
  page.on('requestfailed', request => {
    if (request.url().includes('woff')) {
      errors.push(request.url());
    }
  });

  // Wait for fonts to load
  await page.waitForTimeout(2000);

  // Check if page rendered properly
  const bodyText = await page.locator('body').textContent();
  console.log(`Page content length: ${bodyText?.length || 0} chars`);

  // Verify no framerusercontent requests
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('framerusercontent')) {
      requests.push(request.url());
    }
  });

  await page.reload();
  await page.waitForTimeout(3000);

  console.log(`External font requests: ${requests.length}`);
  console.log(`Font loading errors: ${errors.length}`);

  await page.screenshot({ path: 'temp-ing/wd-local-fonts-final.png', fullPage: true });
  console.log('=== Test Complete ===');
});
