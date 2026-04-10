import { test } from '@playwright/test';

test('verify video fix', async ({ browser }) => {
  // Original site
  console.log('Capturing original...');
  const page1 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page1.goto('https://unusually.webflow.io/', { waitUntil: 'networkidle', timeout: 30000 });
  await page1.waitForTimeout(3000);
  await page1.screenshot({ path: 'temp-ing/verify-video-original.png' });
  await page1.close();

  // New downloaded preview with fixed video paths
  console.log('Capturing fixed local preview...');
  const page2 = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page2.goto('http://localhost:6260/api/downloader/preview?taskId=dl-1766634629139-7emnqmo', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });
  await page2.waitForTimeout(3000);
  await page2.screenshot({ path: 'temp-ing/verify-video-fixed.png' });
  await page2.close();

  console.log('Done!');
});
