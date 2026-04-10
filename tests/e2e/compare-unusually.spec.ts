import { test } from '@playwright/test';

test('compare original vs downloaded unusually.webflow.io', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const originalPage = await context.newPage();
  const downloadedPage = await context.newPage();

  console.log('Loading original site...');
  await originalPage.goto('https://unusually.webflow.io/', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });

  console.log('Loading downloaded preview...');
  await downloadedPage.goto(
    'http://localhost:6260/api/downloader/preview?taskId=dl-1766898080836-rrd2elf',
    { waitUntil: 'networkidle', timeout: 30000 }
  );

  await originalPage.waitForTimeout(3000);
  await downloadedPage.waitForTimeout(3000);

  console.log('Taking header screenshots...');
  await originalPage.screenshot({
    path: 'temp-ing/unusually-original-header.png',
    clip: { x: 0, y: 0, width: 1920, height: 900 },
  });
  await downloadedPage.screenshot({
    path: 'temp-ing/unusually-downloaded-header.png',
    clip: { x: 0, y: 0, width: 1920, height: 900 },
  });

  console.log('Taking middle section screenshots...');
  await originalPage.evaluate(() => window.scrollTo(0, 1500));
  await downloadedPage.evaluate(() => window.scrollTo(0, 1500));
  await originalPage.waitForTimeout(1000);
  await downloadedPage.waitForTimeout(1000);

  await originalPage.screenshot({
    path: 'temp-ing/unusually-original-middle.png',
    clip: { x: 0, y: 0, width: 1920, height: 900 },
  });
  await downloadedPage.screenshot({
    path: 'temp-ing/unusually-downloaded-middle.png',
    clip: { x: 0, y: 0, width: 1920, height: 900 },
  });

  console.log('Taking services section screenshots...');
  await originalPage.evaluate(() => window.scrollTo(0, 3000));
  await downloadedPage.evaluate(() => window.scrollTo(0, 3000));
  await originalPage.waitForTimeout(1000);
  await downloadedPage.waitForTimeout(1000);

  await originalPage.screenshot({
    path: 'temp-ing/unusually-original-services.png',
    clip: { x: 0, y: 0, width: 1920, height: 900 },
  });
  await downloadedPage.screenshot({
    path: 'temp-ing/unusually-downloaded-services.png',
    clip: { x: 0, y: 0, width: 1920, height: 900 },
  });

  console.log('All screenshots saved to temp-ing/');
  await context.close();
});
