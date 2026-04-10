import { test, expect } from '@playwright/test';

test('Compare Oxbridge original and downloaded preview', async ({ page }) => {
  test.setTimeout(120000);
  // 1. Original site screenshot
  console.log('Loading original site...');
  await page.goto('https://oxbridge-template.webflow.io/', {
    waitUntil: 'networkidle',
    timeout: 60000,
  });
  await page.waitForTimeout(3000);
  await page.screenshot({
    path: 'temp-ing/compare-original.png',
    fullPage: false
  });
  console.log('Original screenshot saved');

  // 2. Downloaded preview (previous successful download)
  console.log('Loading downloaded preview...');
  const failedRequests: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url().includes('/api/downloader/preview/')) {
      failedRequests.push(`${response.status()}: ${response.url().split('/').pop()}`);
    }
  });

  await page.goto('http://localhost:6260/api/downloader/preview/dl-1767523905504-41mjsf5/index.html', {
    waitUntil: 'networkidle',
    timeout: 60000,
  });
  await page.waitForTimeout(3000);
  await page.screenshot({
    path: 'temp-ing/compare-downloaded.png',
    fullPage: false
  });
  console.log('Downloaded screenshot saved');

  if (failedRequests.length > 0) {
    console.log('\nFailed resources in preview:');
    failedRequests.slice(0, 10).forEach(r => console.log('  ' + r));
    if (failedRequests.length > 10) {
      console.log(`  ... and ${failedRequests.length - 10} more`);
    }
  } else {
    console.log('\nNo failed resources!');
  }

  // Check that both pages loaded
  expect(failedRequests.length).toBe(0);
});
